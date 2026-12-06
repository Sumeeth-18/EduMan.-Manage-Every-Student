import { NextRequest, NextResponse } from 'next/server';
import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import { aiAssistRequestSchema } from '@/lib/validation';

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

const RATE_WINDOW_MS = 60_000;
const MAX_REQUESTS_PER_WINDOW = 20;
const requestLog = new Map<string, number[]>();

function isRateLimited(clientKey: string): boolean {
  const now = Date.now();
  const history = (requestLog.get(clientKey) || []).filter(
    (ts) => now - ts < RATE_WINDOW_MS
  );
  if (history.length >= MAX_REQUESTS_PER_WINDOW) {
    requestLog.set(clientKey, history);
    return true;
  }
  history.push(now);
  requestLog.set(clientKey, history);
  return false;
}

export async function POST(req: NextRequest) {
  try {
    if (!process.env.GEMINI_API_KEY) {
      return NextResponse.json(
        {
          error:
            'EduMan AI requires GEMINI_API_KEY configured in Settings > Secrets.',
        },
        { status: 503 }
      );
    }

    const clientIp =
      req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'local';
    if (isRateLimited(clientIp)) {
      return NextResponse.json(
        { error: 'Rate limit reached. Please wait a minute before retrying.' },
        { status: 429 }
      );
    }

    const body: unknown = await req.json();
    const parsed = aiAssistRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: 'Invalid request input.',
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 422 }
      );
    }

    const { task, role, instituteName, promptContext, messageType } =
      parsed.data;

    // Enforce role-boundary rules on AI tasks
    if (role === 'parent' && (task === 'sms_draft' || task === 'announcement_draft' || task === 'homework_prep')) {
      return NextResponse.json(
        {
          error:
            'Staff-only AI drafting tools are restricted to authorized institute staff.',
        },
        { status: 403 }
      );
    }

    const taskInstructions: Record<string, string> = {
      sms_draft:
        'Draft a concise, polite SMS reminder under 280 characters. Use dynamic placeholders {{StudentName}}, {{ParentName}}, {{InstituteName}}, {{PendingAmount}}, {{DueDate}}, {{AttendanceStatus}}, {{BatchName}} instead of real phone numbers or sensitive PII. Remind the staff member it is a draft requiring human review before approval.',
      report_summary:
        'Summarize the provided aggregate institute metrics clearly in 4-6 bullet points, highlighting attendance trends, fee collection posture, and constructive follow-ups without making automated disciplinary or grading decisions.',
      announcement_draft:
        'Draft a clear, parent-friendly institute circular/announcement with a concise subject line and 2 short paragraphs suitable for non-technical parents.',
      homework_prep:
        'Prepare a structured homework brief for the batch with clear objectives, 3-5 practice prompts, and an estimated completion time. Keep it appropriate for parent visibility.',
      product_help:
        'Explain how to perform the requested task inside EduMan (multi-institute switcher, all-present attendance review before finalisation, external fee logging, SMS draft approval, and parent-linked read-only access).',
    };

    const systemInstruction = [
      `You are EduMan AI, the permission-aware assistant for "${instituteName}".`,
      `Current user role: ${role}.`,
      taskInstructions[task] || taskInstructions.product_help,
      'Strict rules: Never pretend to send SMS messages, publish results, or alter fee balances. Never fabricate student data.',
      messageType ? `Context category: ${messageType}.` : '',
    ]
      .filter(Boolean)
      .join(' ');

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: promptContext,
      config: {
        systemInstruction,
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      },
    });

    const text = response.text?.trim();
    if (!text) {
      return NextResponse.json(
        { error: 'AI did not return a response. Please try again.' },
        { status: 502 }
      );
    }

    return NextResponse.json({
      text,
      model: 'gemini-4-hydrogen',
      advisory:
        'AI output is a draft only. Human review and approval are required before saving or sending.',
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Unable to reach Gemini AI';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
