'use client';

import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Lock,
  Save,
  ShieldCheck,
} from 'lucide-react';
import { useEduMan } from '@/components/EduManProvider';
import { EduSelect } from '@/components/ui/EduSelect';
import {
  createLeaveRequestItem,
  reviewLeaveRequestItem,
  saveAttendanceRegister,
} from '@/lib/eduman-service';
import { AttendanceMarkStatus } from '@/lib/types';
import { sanitizeId } from '@/lib/validation';
import { BTN_DANGER_SOLID, BTN_POSITIVE, BTN_PRIMARY, BTN_SECONDARY } from '@/lib/ui';

const MARK_OPTIONS: Array<{
  value: AttendanceMarkStatus;
  label: string;
  activeClass: string;
}> = [
  {
    value: 'present',
    label: 'Present',
    activeClass: 'bg-[#3F6038] text-white border-[#3F6038] hover:bg-[#2C4F25]',
  },
  {
    value: 'absent',
    label: 'Absent',
    activeClass: 'bg-red-700 text-white border-red-700 hover:bg-red-800',
  },
  {
    value: 'late',
    label: 'Late',
    activeClass: 'bg-amber-600 text-white border-amber-600 hover:bg-amber-700',
  },
  {
    value: 'leave',
    label: 'Leave',
    activeClass:
      'bg-[#204E72] text-white border-[#204E72] hover:bg-[#113B5B] dark:bg-[#B3CCE0] dark:text-[#111111] dark:border-[#B3CCE0] dark:hover:bg-[#D7E8F5]',
  },
];

export function AttendanceView() {
  const { user, activeRole, workspace, isGuest, refreshAll } = useEduMan();
  const role = activeRole || 'parent';
  const institute = workspace?.institute;
  const batches = useMemo(() => workspace?.batches ?? [], [workspace?.batches]);
  const students = useMemo(() => workspace?.students ?? [], [workspace?.students]);
  const sessions = useMemo(
    () => workspace?.attendanceSessions ?? [],
    [workspace?.attendanceSessions]
  );
  const entries = useMemo(
    () => workspace?.attendanceEntries ?? [],
    [workspace?.attendanceEntries]
  );
  const leaveRequests = useMemo(
    () => workspace?.leaveRequests ?? [],
    [workspace?.leaveRequests]
  );

  const canMark = ['owner', 'admin', 'manager', 'teacher'].includes(role);
  const canApproveLeave = ['owner', 'admin', 'manager'].includes(role);

  const [selectedBatchId, setSelectedBatchId] = useState<string>('');
  const [selectedDate, setSelectedDate] = useState<string>(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [markOverrides, setMarkOverrides] = useState<
    Record<string, Record<string, { status: AttendanceMarkStatus; remarks: string }>>
  >({});
  const [confirmFinalize, setConfirmFinalize] = useState(false);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; msg: string } | null>(null);

  // Leave request form
  const [leaveSubjectId, setLeaveSubjectId] = useState('');
  const [leaveStart, setLeaveStart] = useState(() => new Date().toISOString().slice(0, 10));
  const [leaveEnd, setLeaveEnd] = useState(() => new Date().toISOString().slice(0, 10));
  const [leaveReason, setLeaveReason] = useState('');
  const [submittingLeave, setSubmittingLeave] = useState(false);

  const effectiveBatchId = selectedBatchId || batches[0]?.id || '';
  const effectiveLeaveSubjectId = leaveSubjectId || students[0]?.id || '';

  const activeBatch = batches.find((b) => b.id === effectiveBatchId) || null;
  const batchStudents = useMemo(
    () =>
      students.filter(
        (s) => s.status === 'active' && effectiveBatchId && s.batchIds.includes(effectiveBatchId)
      ),
    [effectiveBatchId, students]
  );

  const sessionId = effectiveBatchId ? sanitizeId(`${selectedDate}_${effectiveBatchId}`) : '';
  const existingSession = sessions.find((s) => s.id === sessionId);

  // Blueprint Invariant: Open register with all students initialized to Present in Draft state
  const marks = useMemo(() => {
    const resolved: Record<string, { status: AttendanceMarkStatus; remarks: string }> = {};
    const sessionEdits = markOverrides[sessionId] || {};
    for (const st of batchStudents) {
      if (sessionEdits[st.id]) {
        resolved[st.id] = sessionEdits[st.id];
      } else {
        const existing = entries.find(
          (e) => e.sessionId === sessionId && e.studentId === st.id
        );
        resolved[st.id] = {
          status: existing ? existing.status : 'present',
          remarks: existing?.remarks || '',
        };
      }
    }
    return resolved;
  }, [batchStudents, entries, markOverrides, sessionId]);

  const isLocked =
    existingSession?.status === 'finalized' && !['owner', 'admin'].includes(role);

  const counts = useMemo(() => {
    let present = 0;
    let absent = 0;
    let late = 0;
    let leave = 0;
    for (const st of batchStudents) {
      const status = marks[st.id]?.status || 'present';
      if (status === 'present') present++;
      else if (status === 'absent') absent++;
      else if (status === 'late') late++;
      else leave++;
    }
    return { present, absent, late, leave };
  }, [batchStudents, marks]);

  const updateStudentMark = (
    studentId: string,
    next: { status: AttendanceMarkStatus; remarks: string }
  ) => {
    setMarkOverrides((prev) => ({
      ...prev,
      [sessionId]: {
        ...(prev[sessionId] || {}),
        [studentId]: next,
      },
    }));
  };

  const handleSave = async (finalize: boolean) => {
    if (isGuest) {
      setFeedback({
        type: 'err',
        msg: 'Guest preview is read-only for saved registers. Sign up or sign in to finalize attendance.',
      });
      setConfirmFinalize(false);
      return;
    }
    if (!institute || !user || !activeBatch || batchStudents.length === 0) return;
    setSaving(true);
    setFeedback(null);
    try {
      await saveAttendanceRegister(
        institute.id,
        { uid: user.uid, name: user.displayName || user.email || 'Teacher', role },
        {
          batch: activeBatch,
          date: selectedDate,
          finalize,
          existingSessionId: existingSession?.id,
          entries: batchStudents.map((student) => ({
            student,
            status: marks[student.id]?.status || 'present',
            remarks: marks[student.id]?.remarks || undefined,
          })),
        }
      );
      setConfirmFinalize(false);
      setFeedback({
        type: 'ok',
        msg: finalize
          ? `Register finalized for ${activeBatch.name} (${selectedDate}). Parents can now view finalized status.`
          : `Draft register saved for ${activeBatch.name} (${selectedDate}). Parents cannot see draft registers yet.`,
      });
      await refreshAll();
    } catch (err) {
      setFeedback({
        type: 'err',
        msg: err instanceof Error ? err.message : 'Unable to save attendance register.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleSubmitLeave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isGuest) {
      setFeedback({
        type: 'err',
        msg: 'Guest preview is read-only for leave submissions. Sign up to submit live requests.',
      });
      return;
    }
    if (!institute || !user || !user.email) return;
    const isStaffMember = role !== 'parent';
    const targetStudent = students.find((s) => s.id === effectiveLeaveSubjectId);
    if (!isStaffMember && !targetStudent) return;

    setSubmittingLeave(true);
    setFeedback(null);
    try {
      await createLeaveRequestItem(
        institute.id,
        { uid: user.uid, email: user.email },
        {
          requesterType: targetStudent ? 'student' : 'staff',
          subjectId: targetStudent ? targetStudent.id : user.uid,
          subjectName: targetStudent
            ? targetStudent.fullName
            : user.displayName || user.email,
          parentEmail: targetStudent ? targetStudent.parentEmail : user.email,
          startDate: leaveStart,
          endDate: leaveEnd,
          reason: leaveReason,
        }
      );
      setLeaveReason('');
      setFeedback({ type: 'ok', msg: 'Leave request submitted.' });
      await refreshAll();
    } catch (err) {
      setFeedback({
        type: 'err',
        msg: err instanceof Error ? err.message : 'Unable to submit leave request.',
      });
    } finally {
      setSubmittingLeave(false);
    }
  };

  const handleReviewLeave = async (id: string, decision: 'approved' | 'rejected') => {
    if (isGuest) {
      setFeedback({
        type: 'err',
        msg: 'Guest preview is read-only for leave approvals.',
      });
      return;
    }
    if (!institute || !user) return;
    try {
      await reviewLeaveRequestItem(
        institute.id,
        id,
        user.displayName || user.email || 'Admin',
        decision
      );
      await refreshAll();
    } catch (err) {
      setFeedback({
        type: 'err',
        msg: err instanceof Error ? err.message : 'Failed to update leave request.',
      });
    }
  };

  if (!institute) return null;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-[#0A283F] dark:text-[#F5F5F5]">
          Attendance &amp; Leave Workflow
        </h1>
        <p className="text-sm text-[#0E324D] dark:text-[#B3CCE0]">
          {role === 'parent'
            ? 'Finalized attendance records for your linked children (draft registers stay hidden until teacher review).'
            : 'Registers open pre-selected as Present in Draft state. Teachers review absentees/late arrivals and explicitly finalize.'}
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

      {/* TEACHER / STAFF REGISTER */}
      {canMark && (
        <section className="space-y-4 rounded-xl border border-[#D9E2EA] bg-[#FFFFFF] p-5 dark:border-[#333333] dark:bg-[#1A1A1A]">
          <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="att-batch" className="block text-xs font-semibold">
                  Select Batch
                </label>
                <EduSelect
                  id="att-batch"
                  variant="muted"
                  containerClassName="mt-1"
                  value={effectiveBatchId}
                  onChange={(e) => {
                    setSelectedBatchId(e.target.value);
                    setConfirmFinalize(false);
                  }}
                >
                  {batches.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name} ({b.subject})
                    </option>
                  ))}
                </EduSelect>
              </div>
              <div>
                <label htmlFor="att-date" className="block text-xs font-semibold">
                  Register Date
                </label>
                <input
                  id="att-date"
                  type="date"
                  value={selectedDate}
                  onChange={(e) => {
                    setSelectedDate(e.target.value);
                    setConfirmFinalize(false);
                  }}
                  className="mt-1 w-full rounded-lg border border-[#D9E2EA] bg-[#F5F8FB] px-3 py-2 text-sm dark:border-[#333333] dark:bg-[#222222]"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs font-medium">
              <span
                className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 ${
                  existingSession?.status === 'finalized'
                    ? 'bg-[#B0C9AB]/60 text-[#193D11] dark:bg-[#193D11] dark:text-[#B0C9AB]'
                    : 'bg-amber-100 text-amber-900 dark:bg-amber-950/50 dark:text-amber-200'
                }`}
              >
                {existingSession?.status === 'finalized' ? (
                  <>
                    <ShieldCheck className="h-3.5 w-3.5" /> Finalized
                  </>
                ) : (
                  <>
                    <Clock className="h-3.5 w-3.5" /> Draft (Not Finalized)
                  </>
                )}
              </span>
              <span className="tabular-nums text-[#0E324D] dark:text-[#B3CCE0]">
                {counts.present} Present · {counts.absent} Absent · {counts.late} Late ·{' '}
                {counts.leave} Leave
              </span>
            </div>
          </div>

          {isLocked && (
            <div className="flex items-center gap-2 rounded-lg border border-[#D9E2EA] bg-[#F5F8FB] px-3.5 py-2.5 text-xs text-[#0E324D] dark:border-[#333333] dark:bg-[#222222] dark:text-[#B3CCE0]">
              <Lock className="h-4 w-4 shrink-0" />
              This register has been finalized. Only Owners or Admins can unlock edits.
            </div>
          )}

          <div className="overflow-x-auto rounded-lg border border-[#D9E2EA] dark:border-[#333333]">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#D9E2EA] bg-[#F5F8FB] text-xs font-semibold text-[#0E324D] dark:border-[#333333] dark:bg-[#222222] dark:text-[#B3CCE0]">
                <tr>
                  <th className="px-4 py-2.5">Student</th>
                  <th className="px-4 py-2.5">Mark Status (All-Present Default)</th>
                  <th className="px-4 py-2.5">Late / Departure Note</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#D9E2EA] dark:divide-[#333333]">
                {batchStudents.map((st) => {
                  const row = marks[st.id] || { status: 'present', remarks: '' };
                  return (
                    <tr key={st.id}>
                      <td className="px-4 py-3">
                        <div className="font-medium">{st.fullName}</div>
                        <div className="font-code text-xs text-[#668DAC]">
                          {st.studentCode}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap gap-1.5">
                          {MARK_OPTIONS.map((opt) => {
                            const selected = row.status === opt.value;
                            return (
                              <button
                                key={opt.value}
                                type="button"
                                disabled={isLocked}
                                onClick={() =>
                                  updateStudentMark(st.id, { ...row, status: opt.value })
                                }
                                className={`min-h-[36px] rounded-md border px-2.5 py-1 text-xs font-semibold transition-all duration-150 active:scale-[0.97] disabled:opacity-60 ${
                                  selected
                                    ? opt.activeClass
                                    : 'border-[#D9E2EA] bg-[#FFFFFF] text-[#0E324D] hover:bg-[#EDF3F8] dark:border-[#3A3A3A] dark:bg-[#222222] dark:text-[#B3CCE0] dark:hover:bg-[#2E2E2E] dark:hover:text-[#FFFFFF]'
                                }`}
                              >
                                {opt.label}
                              </button>
                            );
                          })}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <input
                          type="text"
                          disabled={isLocked}
                          value={row.remarks}
                          onChange={(e) =>
                            updateStudentMark(st.id, { ...row, remarks: e.target.value })
                          }
                          placeholder="Optional: 10m late / early pick-up"
                          className="w-full rounded-lg border border-[#D9E2EA] bg-[#FFFFFF] px-2.5 py-1.5 text-xs dark:border-[#333333] dark:bg-[#222222]"
                        />
                      </td>
                    </tr>
                  );
                })}
                {batchStudents.length === 0 && (
                  <tr>
                    <td colSpan={3} className="px-4 py-8 text-center text-sm text-[#668DAC]">
                      No active students enrolled in this batch yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {batchStudents.length > 0 && !isLocked && (
            <div className="flex flex-col gap-3 border-t border-[#D9E2EA] pt-4 dark:border-[#333333] sm:flex-row sm:items-center sm:justify-between">
              <button
                type="button"
                disabled={saving}
                onClick={() => handleSave(false)}
                className={`${BTN_SECONDARY} min-h-[42px] px-4 py-2 text-xs`}
              >
                <Save className="h-4 w-4" />
                Save Draft Register
              </button>

              {!confirmFinalize ? (
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => setConfirmFinalize(true)}
                  className={`${BTN_PRIMARY} min-h-[42px] px-5 py-2 text-xs sm:text-sm`}
                >
                  <ClipboardCheck className="h-4 w-4" />
                  Review &amp; Finalize Attendance
                </button>
              ) : (
                <div className="flex flex-wrap items-center gap-2 rounded-lg border border-[#8BA685] bg-[#B0C9AB]/30 px-3 py-2 dark:border-[#36582F] dark:bg-[#193D11]/60">
                  <span className="text-xs font-medium">
                    Confirm {counts.present}P / {counts.absent}A / {counts.late}L?
                  </span>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => handleSave(true)}
                    className={`${BTN_POSITIVE} px-3.5 py-1.5 text-xs`}
                  >
                    {saving ? 'Finalizing...' : 'Confirm Finalize'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmFinalize(false)}
                    className={`${BTN_SECONDARY} px-3 py-1.5 text-xs`}
                  >
                    Cancel
                  </button>
                </div>
              )}
            </div>
          )}
        </section>
      )}

      {/* PARENT / HISTORY VIEW + LEAVE REQUESTS */}
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-xl border border-[#D9E2EA] bg-[#FFFFFF] p-5 dark:border-[#333333] dark:bg-[#1A1A1A]">
          <h2 className="text-base font-bold">
            {role === 'parent' ? 'Finalized Attendance History' : 'Recent Register Sessions'}
          </h2>
          <div className="mt-3 space-y-2.5">
            {role === 'parent'
              ? entries.slice(0, 20).map((entry) => (
                  <div
                    key={entry.id}
                    className="flex items-center justify-between rounded-lg border border-[#D9E2EA] p-3 text-xs dark:border-[#333333]"
                  >
                    <div>
                      <p className="font-semibold">
                        {entry.studentName} · {entry.batchName}
                      </p>
                      <p className="text-[#668DAC]">
                        {entry.date} {entry.remarks ? `· ${entry.remarks}` : ''}
                      </p>
                    </div>
                    <span
                      className={`rounded px-2 py-0.5 font-semibold uppercase ${
                        entry.status === 'present'
                          ? 'bg-[#B0C9AB]/60 text-[#193D11] dark:bg-[#193D11] dark:text-[#B0C9AB]'
                          : entry.status === 'absent'
                          ? 'bg-red-100 text-red-800 dark:bg-red-950/60 dark:text-red-300'
                          : 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-200'
                      }`}
                    >
                      {entry.status}
                    </span>
                  </div>
                ))
              : sessions.slice(0, 12).map((s) => (
                  <div
                    key={s.id}
                    className="flex items-center justify-between rounded-lg border border-[#D9E2EA] p-3 text-xs dark:border-[#333333]"
                  >
                    <div>
                      <p className="font-semibold">{s.batchName}</p>
                      <p className="text-[#668DAC]">
                        {s.date} · Reviewed by {s.reviewedByName}
                      </p>
                    </div>
                    <div className="text-right">
                      <span
                        className={`inline-block rounded px-2 py-0.5 font-semibold capitalize ${
                          s.status === 'finalized'
                            ? 'bg-[#B0C9AB]/60 text-[#193D11] dark:bg-[#193D11] dark:text-[#B0C9AB]'
                            : 'bg-amber-100 text-amber-900 dark:bg-amber-950/50 dark:text-amber-200'
                        }`}
                      >
                        {s.status}
                      </span>
                      <p className="mt-1 tabular-nums text-[#0E324D] dark:text-[#B3CCE0]">
                        {s.presentCount}/{s.totalStudents} present
                      </p>
                    </div>
                  </div>
                ))}
            {((role === 'parent' && entries.length === 0) ||
              (role !== 'parent' && sessions.length === 0)) && (
              <p className="rounded-lg border border-dashed border-[#D9E2EA] p-6 text-center text-sm text-[#668DAC] dark:border-[#333333]">
                No finalized attendance records yet.
              </p>
            )}
          </div>
        </section>

        <section className="space-y-4 rounded-xl border border-[#D9E2EA] bg-[#FFFFFF] p-5 dark:border-[#333333] dark:bg-[#1A1A1A]">
          <h2 className="text-base font-bold">Leave Requests &amp; Approvals</h2>
          <form onSubmit={handleSubmitLeave} className="space-y-2.5 rounded-lg bg-[#F5F8FB] p-3.5 dark:bg-[#222222]">
            {students.length > 0 && (
              <div>
                <label className="block text-xs font-medium">Student</label>
                <EduSelect
                  size="sm"
                  containerClassName="mt-1"
                  value={effectiveLeaveSubjectId}
                  onChange={(e) => setLeaveSubjectId(e.target.value)}
                >
                  {students.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.fullName} ({s.studentCode})
                    </option>
                  ))}
                </EduSelect>
              </div>
            )}
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-medium">From</label>
                <input
                  type="date"
                  required
                  value={leaveStart}
                  onChange={(e) => setLeaveStart(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#D9E2EA] bg-[#FFFFFF] px-2.5 py-1.5 text-xs dark:border-[#333333] dark:bg-[#1A1A1A]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium">To</label>
                <input
                  type="date"
                  required
                  value={leaveEnd}
                  onChange={(e) => setLeaveEnd(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#D9E2EA] bg-[#FFFFFF] px-2.5 py-1.5 text-xs dark:border-[#333333] dark:bg-[#1A1A1A]"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium">Reason *</label>
              <input
                required
                value={leaveReason}
                onChange={(e) => setLeaveReason(e.target.value)}
                placeholder="Family travel / medical rest"
                className="mt-1 w-full rounded-lg border border-[#D9E2EA] bg-[#FFFFFF] px-2.5 py-1.5 text-xs dark:border-[#333333] dark:bg-[#1A1A1A]"
              />
            </div>
            <button
              type="submit"
              disabled={submittingLeave}
              className={`${BTN_PRIMARY} min-h-[40px] px-4 py-1.5 text-xs`}
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              {submittingLeave ? 'Submitting...' : 'Submit Leave Request'}
            </button>
          </form>

          <div className="space-y-2">
            {leaveRequests.map((lv) => (
              <div
                key={lv.id}
                className="flex flex-col gap-2 rounded-lg border border-[#D9E2EA] p-3 text-xs dark:border-[#333333] sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <p className="font-semibold">
                    {lv.subjectName} ({lv.requesterType})
                  </p>
                  <p className="text-[#668DAC]">
                    {lv.startDate} → {lv.endDate} · {lv.reason}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="rounded bg-[#F5F8FB] px-2 py-0.5 font-medium capitalize dark:bg-[#222222]">
                    {lv.status}
                  </span>
                  {canApproveLeave && lv.status === 'pending' && (
                    <>
                      <button
                        type="button"
                        onClick={() => handleReviewLeave(lv.id, 'approved')}
                        className={`${BTN_POSITIVE} px-2.5 py-1 text-xs`}
                      >
                        Approve
                      </button>
                      <button
                        type="button"
                        onClick={() => handleReviewLeave(lv.id, 'rejected')}
                        className={`${BTN_DANGER_SOLID} px-2.5 py-1 text-xs`}
                      >
                        Reject
                      </button>
                    </>
                  )}
                </div>
              </div>
            ))}
            {leaveRequests.length === 0 && (
              <p className="text-center text-xs text-[#668DAC]">No leave requests recorded.</p>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
