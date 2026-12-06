'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Download,
  LogOut,
  Moon,
  Printer,
  ShieldCheck,
  Sparkles,
  Sun,
  Trash2,
  UserCheck,
} from 'lucide-react';
import { useEduMan } from '@/components/EduManProvider';
import { DeleteAccountModal } from '@/components/DeleteAccountModal';
import { EduSelect } from '@/components/ui/EduSelect';
import {
  listSuperAdminPlanRequests,
  requestPlanUpgrade,
  resolvePlanUpgrade,
  updateInstituteDetails,
} from '@/lib/eduman-service';
import { PlanRequest, PlanTier } from '@/lib/types';
import { formatINR } from '@/lib/validation';
import { PWAInstallButton } from '@/components/PWAControls';
import {
  BTN_DANGER,
  BTN_DANGER_SOLID,
  BTN_POSITIVE,
  BTN_PRIMARY,
  BTN_SECONDARY,
} from '@/lib/ui';

const PLANS: Array<{
  tier: PlanTier;
  name: string;
  priceInr: number;
  summary: string;
}> = [
  {
    tier: 'starter_free',
    name: 'Starter Tutor',
    priceInr: 0,
    summary: '1 branch, core attendance, external fee receipts, and parent portal.',
  },
  {
    tier: 'growth_inr',
    name: 'Growth Coaching',
    priceInr: 999,
    summary: 'Higher batch & student limits, extended AI drafting quota, and audit exports.',
  },
  {
    tier: 'multi_branch_pro',
    name: 'Multi-Branch Pro',
    priceInr: 2499,
    summary: 'Multiple branches under one owner, priority support, and full analytics.',
  },
];

export function ReportsAiSettingsView({
  mode,
}: {
  mode: 'reports' | 'ai' | 'settings';
}) {
  const {
    user,
    activeRole,
    workspace,
    theme,
    toggleTheme,
    isSuperAdmin,
    isGuest,
    signOut,
    refreshAll,
  } = useEduMan();
  const role = activeRole || 'parent';
  const institute = workspace?.institute;
  const students = useMemo(() => workspace?.students ?? [], [workspace?.students]);
  const batches = useMemo(() => workspace?.batches ?? [], [workspace?.batches]);
  const feeLedgers = useMemo(() => workspace?.feeLedgers ?? [], [workspace?.feeLedgers]);
  const attendanceSessions = useMemo(
    () => workspace?.attendanceSessions ?? [],
    [workspace?.attendanceSessions]
  );
  const auditLogs = useMemo(() => workspace?.auditLogs ?? [], [workspace?.auditLogs]);

  // AI State
  const [aiTask, setAiTask] = useState<
    'report_summary' | 'sms_draft' | 'announcement_draft' | 'homework_prep' | 'product_help'
  >(role === 'parent' ? 'product_help' : 'report_summary');
  const [aiPrompt, setAiPrompt] = useState('');
  const [aiOutput, setAiOutput] = useState<{ text: string; advisory: string } | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  // Settings & Plans State
  const [instDraft, setInstDraft] = useState<{
    id: string;
    name: string;
    branchName: string;
    sessionLabel: string;
    phone: string;
    email: string;
  } | null>(null);
  const [savingSettings, setSavingSettings] = useState(false);

  const [upgradeNotes, setUpgradeNotes] = useState('');
  const [planRequests, setPlanRequests] = useState<PlanRequest[]>([]);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; msg: string } | null>(null);
  const [showDeleteModal, setShowDeleteModal] = useState(false);

  const formValues =
    instDraft && instDraft.id === institute?.id
      ? instDraft
      : {
          id: institute?.id || '',
          name: institute?.name || '',
          branchName: institute?.branchName || '',
          sessionLabel: institute?.sessionLabel || '',
          phone: institute?.phone || '',
          email: institute?.email || '',
        };

  const patchForm = (patch: Partial<typeof formValues>) => {
    setInstDraft({ ...formValues, ...patch });
  };

  useEffect(() => {
    if (mode === 'settings' && isSuperAdmin && user?.email) {
      listSuperAdminPlanRequests(user.email)
        .then(setPlanRequests)
        .catch(() => setPlanRequests([]));
    }
  }, [isSuperAdmin, mode, user?.email]);

  const metricsSummary = useMemo(() => {
    const collected = feeLedgers.reduce((acc, f) => acc + f.paidAmount, 0);
    const pending = feeLedgers.reduce((acc, f) => acc + f.balanceAmount, 0);
    const finalizedCount = attendanceSessions.filter((s) => s.status === 'finalized').length;
    return { collected, pending, finalizedCount };
  }, [attendanceSessions, feeLedgers]);

  const exportCsvReport = (kind: 'fees' | 'attendance') => {
    if (!institute) return;
    const rows =
      kind === 'fees'
        ? [
            'StudentCode,StudentName,Title,NetAmount,PaidAmount,BalanceAmount,DueDate,Status',
            ...feeLedgers.map(
              (f) =>
                `"${f.studentCode}","${f.studentName}","${f.title}",${Math.max(
                  0,
                  f.totalAmount - f.discountAmount + f.fineAmount
                )},${f.paidAmount},${f.balanceAmount},"${f.dueDate}","${f.status}"`
            ),
          ]
        : [
            'Date,BatchName,Status,Present,Absent,Late,Total,ReviewedBy',
            ...attendanceSessions.map(
              (s) =>
                `"${s.date}","${s.batchName}","${s.status}",${s.presentCount},${s.absentCount},${s.lateCount},${s.totalStudents},"${s.reviewedByName}"`
            ),
          ];
    const blob = new Blob([rows.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${institute.orgCode}-${kind}-report.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleRunAi = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!institute) return;
    setAiLoading(true);
    setAiError(null);
    setAiOutput(null);

    const contextPayload =
      aiTask === 'report_summary'
        ? `Institute metrics (aggregated, no private PII): ${students.length} students across ${batches.length} batches, ${metricsSummary.finalizedCount} finalized attendance sessions, INR ${metricsSummary.collected} external fees collected, INR ${metricsSummary.pending} pending balance. User request: ${aiPrompt || 'Summarize current institute operations.'}`
        : aiPrompt;

    try {
      const res = await fetch('/api/ai/assist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          task: aiTask,
          role,
          instituteName: institute.name,
          promptContext: contextPayload,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'AI service returned an error.');
      }
      setAiOutput({ text: data.text, advisory: data.advisory });
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Unable to contact EduMan AI.');
    } finally {
      setAiLoading(false);
    }
  };

  const handleSaveInstitute = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isGuest) {
      setFeedback({ type: 'err', msg: 'Guest preview is read-only. Sign up to update institute profile.' });
      return;
    }
    if (!institute || !user) return;
    setSavingSettings(true);
    setFeedback(null);
    try {
      await updateInstituteDetails(
        institute.id,
        { uid: user.uid, name: user.displayName || user.email || 'Admin', role },
        {
          name: formValues.name,
          branchName: formValues.branchName,
          sessionLabel: formValues.sessionLabel,
          phone: formValues.phone,
          email: formValues.email,
        }
      );
      setInstDraft(null);
      setFeedback({ type: 'ok', msg: 'Institute settings updated.' });
      await refreshAll();
    } catch (err) {
      setFeedback({
        type: 'err',
        msg: err instanceof Error ? err.message : 'Unable to save institute details.',
      });
    } finally {
      setSavingSettings(false);
    }
  };

  const handleRequestUpgrade = async (tier: PlanTier) => {
    if (isGuest) {
      setFeedback({ type: 'err', msg: 'Sign in with an Admin or Owner account to request plan upgrades.' });
      return;
    }
    if (!institute || !user) return;
    setFeedback(null);
    try {
      await requestPlanUpgrade(institute, user.uid, tier, upgradeNotes);
      setUpgradeNotes('');
      setFeedback({
        type: 'ok',
        msg: `Upgrade request for ${tier} submitted for Super Admin manual review.`,
      });
      if (isSuperAdmin && user.email) {
        setPlanRequests(await listSuperAdminPlanRequests(user.email));
      }
    } catch (err) {
      setFeedback({
        type: 'err',
        msg: err instanceof Error ? err.message : 'Unable to request plan upgrade.',
      });
    }
  };

  const handleResolvePlan = async (req: PlanRequest, decision: 'approved' | 'rejected') => {
    if (!user?.email) return;
    try {
      await resolvePlanUpgrade(req, decision);
      setPlanRequests(await listSuperAdminPlanRequests(user.email));
      await refreshAll();
    } catch (err) {
      setFeedback({
        type: 'err',
        msg: err instanceof Error ? err.message : 'Could not update plan request.',
      });
    }
  };

  if (!institute) return null;

  if (mode === 'reports') {
    return (
      <div className="space-y-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-xl font-bold">Reports, Exports &amp; Audit Logs</h1>
            <p className="text-sm text-[#0E324D] dark:text-[#B3CCE0]">
              Downloadable CSV reports for attendance and external fee collections plus immutable security activity logs.
            </p>
          </div>
          <div className="no-print flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => exportCsvReport('attendance')}
              className={`${BTN_SECONDARY} min-h-[38px] px-3.5 py-1.5 text-xs`}
            >
              <Download className="h-3.5 w-3.5" />
              Attendance CSV
            </button>
            <button
              type="button"
              onClick={() => exportCsvReport('fees')}
              className={`${BTN_SECONDARY} min-h-[38px] px-3.5 py-1.5 text-xs`}
            >
              <Download className="h-3.5 w-3.5" />
              Fee Ledger CSV
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className={`${BTN_PRIMARY} min-h-[38px] px-4 py-1.5 text-xs`}
            >
              <Printer className="h-3.5 w-3.5" />
              Print Summary
            </button>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-4">
          <div className="rounded-xl border border-[#D9E2EA] bg-[#FFFFFF] p-5 dark:border-[#333333] dark:bg-[#1A1A1A]">
            <p className="text-xs text-[#668DAC]">Total Batches</p>
            <p className="mt-1 text-2xl font-bold tabular-nums">{batches.length}</p>
          </div>
          <div className="rounded-xl border border-[#D9E2EA] bg-[#FFFFFF] p-5 dark:border-[#333333] dark:bg-[#1A1A1A]">
            <p className="text-xs text-[#668DAC]">Total Students</p>
            <p className="mt-1 text-2xl font-bold tabular-nums">{students.length}</p>
          </div>
          <div className="rounded-xl border border-[#D9E2EA] bg-[#FFFFFF] p-5 dark:border-[#333333] dark:bg-[#1A1A1A]">
            <p className="text-xs text-[#668DAC]">External Collected</p>
            <p className="mt-1 text-2xl font-bold tabular-nums text-[#3F6038] dark:text-[#B0C9AB]">
              {formatINR(metricsSummary.collected)}
            </p>
          </div>
          <div className="rounded-xl border border-[#D9E2EA] bg-[#FFFFFF] p-5 dark:border-[#333333] dark:bg-[#1A1A1A]">
            <p className="text-xs text-[#668DAC]">Outstanding Fees</p>
            <p className="mt-1 text-2xl font-bold tabular-nums">
              {formatINR(metricsSummary.pending)}
            </p>
          </div>
        </div>

        {['owner', 'admin', 'manager'].includes(role) && (
          <section className="overflow-x-auto rounded-xl border border-[#D9E2EA] bg-[#FFFFFF] dark:border-[#333333] dark:bg-[#1A1A1A]">
            <div className="border-b border-[#D9E2EA] px-4 py-3 dark:border-[#333333]">
              <h2 className="text-sm font-bold">Institute Audit Trail</h2>
            </div>
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#D9E2EA] bg-[#F5F8FB] font-semibold text-[#0E324D] dark:border-[#333333] dark:bg-[#222222] dark:text-[#B3CCE0]">
                <tr>
                  <th className="px-4 py-2.5">Actor</th>
                  <th className="px-4 py-2.5">Action</th>
                  <th className="px-4 py-2.5">Target</th>
                  <th className="px-4 py-2.5">Summary</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#D9E2EA] dark:divide-[#333333]">
                {auditLogs.map((log) => (
                  <tr key={log.id}>
                    <td className="px-4 py-2.5 font-medium">
                      {log.actorName} ({log.actorRole})
                    </td>
                    <td className="px-4 py-2.5 font-code">{log.action}</td>
                    <td className="px-4 py-2.5 text-[#668DAC]">
                      {log.targetType}:{log.targetId}
                    </td>
                    <td className="px-4 py-2.5">{log.summary}</td>
                  </tr>
                ))}
                {auditLogs.length === 0 && (
                  <tr>
                    <td colSpan={4} className="px-4 py-6 text-center text-[#668DAC]">
                      No audit events recorded yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </section>
        )}
      </div>
    );
  }

  if (mode === 'ai') {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-xl font-bold">EduMan AI Assistant</h1>
          <p className="text-sm text-[#0E324D] dark:text-[#B3CCE0]">
            Permission-aware drafting and summarization powered server-side. AI never sends SMS messages, publishes marks, or alters fee balances autonomously.
          </p>
        </div>

        <form
          onSubmit={handleRunAi}
          className="space-y-4 rounded-xl border border-[#D9E2EA] bg-[#FFFFFF] p-5 dark:border-[#333333] dark:bg-[#1A1A1A]"
        >
          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold">Assistant Task</label>
              <EduSelect
                variant="muted"
                containerClassName="mt-1"
                value={aiTask}
                onChange={(e) => setAiTask(e.target.value as typeof aiTask)}
              >
                {role !== 'parent' && (
                  <>
                    <option value="report_summary">Summarize Attendance &amp; Fee Metrics</option>
                    <option value="sms_draft">Draft Personalised SMS Template</option>
                    <option value="announcement_draft">Draft Parent Circular / Notice</option>
                    <option value="homework_prep">Prepare Structured Homework Brief</option>
                  </>
                )}
                <option value="product_help">Explain EduMan Workflow</option>
              </EduSelect>
            </div>
            <div className="rounded-lg border border-[#D9E2EA] bg-[#F5F8FB] p-3 text-xs dark:border-[#333333] dark:bg-[#222222]">
              <p className="font-semibold">Active Role Boundary: {role}</p>
              <p className="mt-0.5 text-[#668DAC]">
                Use placeholders instead of sensitive phone numbers when drafting communications.
              </p>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold">Prompt / Context</label>
            <textarea
              required
              rows={3}
              value={aiPrompt}
              onChange={(e) => setAiPrompt(e.target.value)}
              placeholder={
                role === 'parent'
                  ? 'e.g. How do I view finalized attendance and fee receipts for my child?'
                  : 'e.g. Summarize fee overdue priorities or draft a gentle fee reminder for Class 10 parents...'
              }
              className="mt-1 w-full rounded-lg border border-[#D9E2EA] bg-[#FFFFFF] px-3 py-2 text-sm dark:border-[#333333] dark:bg-[#222222]"
            />
          </div>

          <button
            type="submit"
            disabled={aiLoading}
            className={`${BTN_PRIMARY} min-h-[42px] px-5 py-2 text-sm`}
          >
            <Sparkles className="h-4 w-4" />
            {aiLoading ? 'Generating Draft...' : 'Generate with EduMan AI'}
          </button>
        </form>

        {aiError && (
          <div
            role="alert"
            className="rounded-lg border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-800 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300"
          >
            {aiError}
          </div>
        )}

        {aiOutput && (
          <div className="rounded-xl border border-[#8DADC6] bg-[#F5F8FB] p-5 dark:border-[#333333] dark:bg-[#1A1A1A]">
            <p className="text-xs font-semibold text-[#3F6038] dark:text-[#B0C9AB]">
              {aiOutput.advisory}
            </p>
            <div className="mt-3 whitespace-pre-wrap text-sm leading-relaxed">
              {aiOutput.text}
            </div>
          </div>
        )}
      </div>
    );
  }

  // SETTINGS & PLANS
  const canEditSettings = ['owner', 'admin'].includes(role);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold">Institute Settings, Theme &amp; Subscriptions</h1>
        <p className="text-sm text-[#0E324D] dark:text-[#B3CCE0]">
          Independent user light/dark carbon-black mode, PWA installation, institute profile, and INR plan tiers.
        </p>
      </div>

      {feedback && (
        <div
          role={feedback.type === 'err' ? 'alert' : 'status'}
          className={`rounded-lg border px-4 py-3 text-sm ${
            feedback.type === 'err'
              ? 'border-red-300 bg-red-50 text-red-800 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300'
              : 'border-[#8BA685] bg-[#B0C9AB]/40 text-[#193D11] dark:border-[#36582F] dark:bg-[#193D11] dark:text-[#B0C9AB]'
          }`}
        >
          {feedback.msg}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        {/* User Preferences */}
        <section className="space-y-4 rounded-xl border border-[#D9E2EA] bg-[#FFFFFF] p-5 dark:border-[#333333] dark:bg-[#1A1A1A]">
          <h2 className="text-base font-bold">Personal Display &amp; App Preferences</h2>
          <div className="flex items-center justify-between gap-3 rounded-lg border border-[#D9E2EA] bg-[#F5F8FB] p-3.5 dark:border-[#333333] dark:bg-[#222222]">
            <div>
              <p className="text-sm font-semibold">Theme Preference</p>
              <p className="text-xs text-[#668DAC]">
                Currently {theme === 'dark' ? 'Carbon Black Dark Mode' : 'Crisp Light Mode'}
              </p>
            </div>
            <button
              type="button"
              onClick={toggleTheme}
              className={`${BTN_PRIMARY} min-h-[40px] shrink-0 px-3.5 py-2 text-xs`}
            >
              {theme === 'light' ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
              Switch to {theme === 'light' ? 'Dark' : 'Light'}
            </button>
          </div>

          <div className="flex items-center justify-between gap-3 rounded-lg border border-[#D9E2EA] bg-[#F5F8FB] p-3.5 dark:border-[#333333] dark:bg-[#222222]">
            <div>
              <p className="text-sm font-semibold">Installable Web App (PWA)</p>
              <p className="text-xs text-[#668DAC]">
                Install EduMan. on mobile or desktop for standalone launch and cached offline viewing.
              </p>
            </div>
            <PWAInstallButton />
          </div>

          <div className="rounded-lg border border-[#D9E2EA] bg-[#F5F8FB] p-3.5 dark:border-[#333333] dark:bg-[#222222]">
            <div className="flex items-center gap-2">
              <UserCheck className="h-4 w-4 text-[#204E72] dark:text-[#B3CCE0]" />
              <p className="text-sm font-semibold">Account &amp; Security</p>
            </div>
            <p className="mt-1 text-xs text-[#668DAC]">
              {isGuest
                ? 'Active Guest Preview session · Temporary sandbox'
                : `Signed in as ${user?.email || 'User'} · Role: ${role}`}
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={signOut}
                className={`${BTN_SECONDARY} min-h-[40px] px-4 py-1.5 text-xs`}
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                {isGuest ? 'Exit Guest Preview' : 'Sign Out'}
              </button>
              {!isGuest && (
                <button
                  type="button"
                  onClick={() => setShowDeleteModal(true)}
                  className={`${BTN_DANGER} min-h-[40px] px-4 py-1.5 text-xs`}
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Delete Account
                </button>
              )}
            </div>
          </div>
        </section>

        {/* Institute Profile */}
        <section className="space-y-3 rounded-xl border border-[#D9E2EA] bg-[#FFFFFF] p-5 dark:border-[#333333] dark:bg-[#1A1A1A]">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold">Institute Profile</h2>
            <span className="font-code text-xs font-bold text-[#204E72] dark:text-[#B3CCE0]">
              {institute.orgCode}
            </span>
          </div>
          <form onSubmit={handleSaveInstitute} className="space-y-3">
            <div>
              <label className="block text-xs font-medium">Institute Name</label>
              <input
                disabled={!canEditSettings}
                required
                value={formValues.name}
                onChange={(e) => patchForm({ name: e.target.value })}
                className="mt-1 w-full rounded-lg border border-[#D9E2EA] bg-[#F5F8FB] px-3 py-2 text-sm disabled:opacity-70 dark:border-[#333333] dark:bg-[#222222]"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium">Branch</label>
                <input
                  disabled={!canEditSettings}
                  required
                  value={formValues.branchName}
                  onChange={(e) => patchForm({ branchName: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-[#D9E2EA] bg-[#F5F8FB] px-3 py-2 text-sm disabled:opacity-70 dark:border-[#333333] dark:bg-[#222222]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium">Academic Session</label>
                <input
                  disabled={!canEditSettings}
                  required
                  value={formValues.sessionLabel}
                  onChange={(e) => patchForm({ sessionLabel: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-[#D9E2EA] bg-[#F5F8FB] px-3 py-2 text-sm disabled:opacity-70 dark:border-[#333333] dark:bg-[#222222]"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium">Contact Phone</label>
                <input
                  disabled={!canEditSettings}
                  value={formValues.phone}
                  onChange={(e) => patchForm({ phone: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-[#D9E2EA] bg-[#F5F8FB] px-3 py-2 text-sm disabled:opacity-70 dark:border-[#333333] dark:bg-[#222222]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium">Contact Email</label>
                <input
                  disabled={!canEditSettings}
                  type="email"
                  value={formValues.email}
                  onChange={(e) => patchForm({ email: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-[#D9E2EA] bg-[#F5F8FB] px-3 py-2 text-sm disabled:opacity-70 dark:border-[#333333] dark:bg-[#222222]"
                />
              </div>
            </div>
            {canEditSettings && (
              <button
                type="submit"
                disabled={savingSettings}
                className={`${BTN_PRIMARY} min-h-[40px] px-4 py-2 text-xs`}
              >
                {savingSettings ? 'Saving...' : 'Save Institute Details'}
              </button>
            )}
          </form>
        </section>
      </div>

      {/* INR Subscription Plans */}
      <section className="space-y-4 rounded-xl border border-[#D9E2EA] bg-[#FFFFFF] p-5 dark:border-[#333333] dark:bg-[#1A1A1A]">
        <div>
          <h2 className="text-base font-bold">Subscription Tiers (INR)</h2>
          <p className="text-xs text-[#668DAC]">
            Essential features remain free/affordable for individual tutors. SMS carrier fees, external file storage, and optional higher AI quotas carry separate usage costs. Plan upgrades require manual Super Admin approval.
          </p>
        </div>

        {canEditSettings && (
          <input
            value={upgradeNotes}
            onChange={(e) => setUpgradeNotes(e.target.value)}
            placeholder="Optional note for Super Admin review (e.g. expected student count or branches)"
            className="w-full rounded-lg border border-[#D9E2EA] bg-[#F5F8FB] px-3 py-2 text-xs dark:border-[#333333] dark:bg-[#222222]"
          />
        )}

        <div className="grid gap-4 md:grid-cols-3">
          {PLANS.map((p) => {
            const current = institute.planTier === p.tier;
            return (
              <div
                key={p.tier}
                className={`rounded-xl border p-4 ${
                  current
                    ? 'border-[#204E72] bg-[#F5F8FB] dark:border-[#B3CCE0] dark:bg-[#222222]'
                    : 'border-[#D9E2EA] dark:border-[#333333]'
                }`}
              >
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold">{p.name}</h3>
                  {current && (
                    <span className="inline-flex items-center gap-1 rounded bg-[#B0C9AB]/60 px-2 py-0.5 text-[11px] font-semibold text-[#193D11] dark:bg-[#193D11] dark:text-[#B0C9AB]">
                      <CheckCircle2 className="h-3 w-3" /> Active
                    </span>
                  )}
                </div>
                <p className="mt-2 font-code text-xl font-bold tabular-nums">
                  {formatINR(p.priceInr)}
                  <span className="text-xs font-normal text-[#668DAC]">/month</span>
                </p>
                <p className="mt-2 text-xs text-[#0E324D] dark:text-[#B3CCE0]">{p.summary}</p>
                {canEditSettings && !current && (
                  <button
                    type="button"
                    onClick={() => handleRequestUpgrade(p.tier)}
                    className={`${BTN_PRIMARY} mt-4 min-h-[38px] w-full py-2 text-xs`}
                  >
                    Request Plan Change
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Super Admin Approvals Panel */}
      {isSuperAdmin && (
        <section className="space-y-3 rounded-xl border border-[#204E72] bg-[#F5F8FB] p-5 dark:border-[#B3CCE0] dark:bg-[#1A1A1A]">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-[#204E72] dark:text-[#B3CCE0]" />
            <h2 className="text-base font-bold">Super Admin Plan Approvals</h2>
          </div>
          <div className="space-y-2.5">
            {planRequests.map((pr) => (
              <div
                key={pr.id}
                className="flex flex-col justify-between gap-2 rounded-lg border border-[#D9E2EA] bg-[#FFFFFF] p-3 text-xs dark:border-[#333333] dark:bg-[#222222] sm:flex-row sm:items-center"
              >
                <div>
                  <p className="font-bold">
                    {pr.instituteName} → <span className="font-code">{pr.requestedTier}</span>
                  </p>
                  <p className="text-[#668DAC]">
                    Status: {pr.status} {pr.notes ? `· ${pr.notes}` : ''}
                  </p>
                </div>
                {pr.status === 'pending' && (
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => handleResolvePlan(pr, 'approved')}
                      className={`${BTN_POSITIVE} px-3 py-1.5 text-xs`}
                    >
                      Approve
                    </button>
                    <button
                      type="button"
                      onClick={() => handleResolvePlan(pr, 'rejected')}
                      className={`${BTN_DANGER_SOLID} px-3 py-1.5 text-xs`}
                    >
                      Reject
                    </button>
                  </div>
                )}
              </div>
            ))}
            {planRequests.length === 0 && (
              <p className="text-xs text-[#668DAC]">No pending platform plan requests.</p>
            )}
          </div>
        </section>
      )}

      <DeleteAccountModal
        open={showDeleteModal}
        onClose={() => setShowDeleteModal(false)}
      />
    </div>
  );
}
