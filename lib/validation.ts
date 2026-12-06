import { z } from 'zod';

export const instituteInputSchema = z.object({
  name: z.string().trim().min(2, 'Institute name must be at least 2 characters').max(140),
  branchName: z.string().trim().min(1, 'Branch name is required').max(120),
  sessionLabel: z.string().trim().min(1, 'Session is required').max(64),
  phone: z.string().trim().max(32).optional(),
  email: z.string().trim().max(200).optional(),
});

export const batchInputSchema = z.object({
  name: z.string().trim().min(1, 'Batch name is required').max(120),
  courseName: z.string().trim().min(1, 'Course name is required').max(120),
  subject: z.string().trim().min(1, 'Subject is required').max(120),
  teacherName: z.string().trim().min(1, 'Teacher name is required').max(120),
  room: z.string().trim().max(64).optional(),
  scheduleSummary: z.string().trim().max(160).optional(),
  academicSession: z.string().trim().min(1).max(64),
  defaultFeeAmount: z.number().min(0).max(10000000),
});

export const studentInputSchema = z.object({
  fullName: z.string().trim().min(1, 'Student name is required').max(120),
  parentName: z.string().trim().min(1, 'Parent name is required').max(120),
  parentEmail: z.string().trim().email('Valid parent email required').max(200),
  parentPhone: z.string().trim().min(5, 'Valid phone number required').max(32),
  customNotes: z.string().trim().max(500).optional(),
  batchIds: z.array(z.string().max(128)).max(20),
});

export const feeLedgerInputSchema = z.object({
  studentId: z.string().trim().min(1).max(128),
  title: z.string().trim().min(1, 'Fee title is required').max(140),
  structureType: z.enum(['course', 'batch', 'individual', 'custom']),
  totalAmount: z.number().min(0).max(10000000),
  discountAmount: z.number().min(0).max(10000000),
  fineAmount: z.number().min(0).max(10000000),
  dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD format'),
});

export const feePaymentInputSchema = z.object({
  feeId: z.string().trim().min(1).max(128),
  amount: z.number().positive('Amount must be greater than 0').max(10000000),
  method: z.enum(['cash', 'upi', 'bank_transfer', 'cheque', 'other']),
  referenceNote: z.string().trim().max(240).optional(),
  paidDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD format'),
});

export const aiAssistRequestSchema = z.object({
  task: z.enum(['sms_draft', 'report_summary', 'announcement_draft', 'homework_prep', 'product_help']),
  role: z.enum(['owner', 'admin', 'manager', 'teacher', 'parent', 'accountant', 'receptionist']),
  instituteName: z.string().trim().min(1).max(140),
  promptContext: z.string().trim().min(3).max(2500),
  messageType: z.string().trim().max(60).optional(),
});

export function formatINR(amount: number): string {
  const safe = Math.round(amount * 100) / 100;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: safe % 1 === 0 ? 0 : 2,
  }).format(safe);
}

export function sanitizeId(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
}

export function generateCode(prefix: string): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  for (let i = 0; i < 6; i++) {
    suffix += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return `${prefix}-${suffix}`;
}

export function safeExternalUrl(url?: string): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}
