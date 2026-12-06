'use client';

import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Calendar,
  CheckCircle2,
  Clock,
  Megaphone,
  MessageSquare,
  Plus,
  Send,
  Sparkles,
  Trash2,
  UserPlus,
} from 'lucide-react';
import { useEduMan } from '@/components/EduManProvider';
import { EduSelect } from '@/components/ui/EduSelect';
import {
  approveSmsItem,
  createCalendarEventItem,
  createEnquiryItem,
  createParentQueryItem,
  createSmsDraftItem,
  createTimetableSlotItem,
  deleteTimetableSlotItem,
  publishAnnouncementItem,
  replyParentQueryItem,
  updateEnquiryStatus,
} from '@/lib/eduman-service';
import { CalendarEvent, Enquiry, SmsMessage, TimetableSlot } from '@/lib/types';
import { BTN_DANGER, BTN_POSITIVE, BTN_PRIMARY, BTN_SECONDARY } from '@/lib/ui';

const DAYS: TimetableSlot['dayOfWeek'][] = [
  'Mon',
  'Tue',
  'Wed',
  'Thu',
  'Fri',
  'Sat',
  'Sun',
];

const SMS_DYNAMIC_FIELDS = [
  '{{StudentName}}',
  '{{ParentName}}',
  '{{InstituteName}}',
  '{{PendingAmount}}',
  '{{DueDate}}',
  '{{AttendanceStatus}}',
  '{{BatchName}}',
];

export function ScheduleCommsView({
  mode,
}: {
  mode: 'schedule' | 'communication';
}) {
  const { user, activeRole, workspace, isGuest, refreshAll } = useEduMan();
  const role = activeRole || 'parent';
  const institute = workspace?.institute;
  const batches = useMemo(() => workspace?.batches ?? [], [workspace?.batches]);
  const students = useMemo(() => workspace?.students ?? [], [workspace?.students]);
  const feeLedgers = useMemo(() => workspace?.feeLedgers ?? [], [workspace?.feeLedgers]);
  const slots = useMemo(() => workspace?.timetableSlots ?? [], [workspace?.timetableSlots]);
  const events = useMemo(() => workspace?.calendarEvents ?? [], [workspace?.calendarEvents]);
  const announcements = useMemo(() => workspace?.announcements ?? [], [workspace?.announcements]);
  const parentQueries = useMemo(() => workspace?.parentQueries ?? [], [workspace?.parentQueries]);
  const enquiries = useMemo(() => workspace?.enquiries ?? [], [workspace?.enquiries]);
  const smsQueue = useMemo(() => workspace?.smsQueue ?? [], [workspace?.smsQueue]);

  const canManageSchedule = ['owner', 'admin', 'manager'].includes(role);
  const canPublishAnnouncement = ['owner', 'admin', 'manager', 'teacher'].includes(role);
  const canReplyQuery = ['owner', 'admin', 'manager', 'teacher'].includes(role);
  const canManageEnquiries = ['owner', 'admin', 'manager', 'receptionist'].includes(role);
  const canDraftSms = role !== 'parent';
  const canApproveSms = ['owner', 'admin', 'manager'].includes(role);

  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; msg: string } | null>(null);

  // Timetable Form
  const [ttBatchId, setTtBatchId] = useState('');
  const [ttDay, setTtDay] = useState<TimetableSlot['dayOfWeek']>('Mon');
  const [ttStart, setTtStart] = useState('08:00');
  const [ttEnd, setTtEnd] = useState('09:30');
  const [ttSubject, setTtSubject] = useState('');
  const [ttTeacher, setTtTeacher] = useState('');
  const [ttRoom, setTtRoom] = useState('Room 101');
  const [ttType, setTtType] = useState<'class' | 'break'>('class');

  // Calendar Form
  const [calTitle, setCalTitle] = useState('');
  const [calType, setCalType] = useState<CalendarEvent['eventType']>('event');
  const [calDate, setCalDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [calDesc, setCalDesc] = useState('');

  // Announcements
  const [annTitle, setAnnTitle] = useState('');
  const [annBody, setAnnBody] = useState('');
  const [annPriority, setAnnPriority] = useState<'normal' | 'emergency'>('normal');
  const [annAudience, setAnnAudience] = useState<'all' | 'parents' | 'staff'>('all');

  // Parent Queries
  const [qStudentId, setQStudentId] = useState('');
  const [qSubject, setQSubject] = useState('');
  const [qMsg, setQMsg] = useState('');
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});

  // Enquiries
  const [enqStudent, setEnqStudent] = useState('');
  const [enqParent, setEnqParent] = useState('');
  const [enqPhone, setEnqPhone] = useState('');
  const [enqCourse, setEnqCourse] = useState('');
  const [enqNotes, setEnqNotes] = useState('');

  // SMS Editor & Approval Queue
  const [smsType, setSmsType] = useState<SmsMessage['messageType']>('fee_reminder');
  const [smsTemplate, setSmsTemplate] = useState(
    'Dear {{ParentName}}, reminder from {{InstituteName}} for {{StudentName}} ({{BatchName}}): pending fee {{PendingAmount}} due by {{DueDate}}.'
  );
  const [selectedStudentIds, setSelectedStudentIds] = useState<string[]>([]);
  const [aiDrafting, setAiDrafting] = useState(false);
  const [smsEdits, setSmsEdits] = useState<Record<string, string>>({});
  const [commsTab, setCommsTab] = useState<'announcements' | 'sms' | 'queries' | 'enquiries'>(
    'announcements'
  );

  const effectiveTtBatchId = ttBatchId || batches[0]?.id || '';
  const effectiveQStudentId = qStudentId || students[0]?.id || '';

  const resolveTemplateForStudent = (template: string, stId: string) => {
    const st = students.find((s) => s.id === stId);
    if (!st || !institute) return template;
    const ledger = feeLedgers.find((f) => f.studentId === st.id && f.balanceAmount > 0);
    return template
      .replaceAll('{{StudentName}}', st.fullName)
      .replaceAll('{{ParentName}}', st.parentName)
      .replaceAll('{{InstituteName}}', institute.name)
      .replaceAll(
        '{{PendingAmount}}',
        ledger ? `INR ${ledger.balanceAmount}` : 'INR 0'
      )
      .replaceAll('{{DueDate}}', ledger ? ledger.dueDate : 'N/A')
      .replaceAll('{{AttendanceStatus}}', 'Finalized')
      .replaceAll('{{BatchName}}', st.batchNames[0] || 'Batch');
  };

  const handleAddSlot = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isGuest) {
      setFeedback({ type: 'err', msg: 'Guest preview is read-only. Sign up to edit timetables.' });
      return;
    }
    if (!institute) return;
    const batch = batches.find((b) => b.id === effectiveTtBatchId);
    if (!batch) return;
    try {
      await createTimetableSlotItem(institute.id, {
        batchId: batch.id,
        batchName: batch.name,
        dayOfWeek: ttDay,
        startTime: ttStart,
        endTime: ttEnd,
        subject: ttSubject || batch.subject,
        teacherName: ttTeacher || batch.teacherName,
        room: ttRoom,
        slotType: ttType,
      });
      setFeedback({ type: 'ok', msg: 'Timetable slot added.' });
      await refreshAll();
    } catch (err) {
      setFeedback({
        type: 'err',
        msg: err instanceof Error ? err.message : 'Unable to add slot.',
      });
    }
  };

  const handleAddCalendarEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isGuest) {
      setFeedback({ type: 'err', msg: 'Guest preview is read-only. Sign up to add calendar events.' });
      return;
    }
    if (!institute || !user) return;
    try {
      await createCalendarEventItem(institute.id, user.uid, {
        title: calTitle,
        eventType: calType,
        eventDate: calDate,
        description: calDesc || undefined,
      });
      setCalTitle('');
      setCalDesc('');
      setFeedback({ type: 'ok', msg: 'Calendar event added.' });
      await refreshAll();
    } catch (err) {
      setFeedback({
        type: 'err',
        msg: err instanceof Error ? err.message : 'Unable to create calendar event.',
      });
    }
  };

  const handlePublishAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isGuest) {
      setFeedback({ type: 'err', msg: 'Guest preview is read-only for publishing circulars.' });
      return;
    }
    if (!institute || !user) return;
    try {
      await publishAnnouncementItem(
        institute.id,
        { uid: user.uid, name: user.displayName || user.email || 'Staff', role },
        {
          title: annTitle,
          body: annBody,
          priority: annPriority,
          targetAudience: annAudience,
        }
      );
      setAnnTitle('');
      setAnnBody('');
      setFeedback({ type: 'ok', msg: 'Announcement published.' });
      await refreshAll();
    } catch (err) {
      setFeedback({
        type: 'err',
        msg: err instanceof Error ? err.message : 'Unable to publish announcement.',
      });
    }
  };

  const handleCreateQuery = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isGuest) {
      setFeedback({ type: 'err', msg: 'Guest preview is read-only. Sign up to submit queries.' });
      return;
    }
    if (!institute || !user || !user.email) return;
    const st = students.find((s) => s.id === effectiveQStudentId);
    if (!st) return;
    try {
      await createParentQueryItem(
        institute.id,
        {
          uid: user.uid,
          email: user.email,
          name: user.displayName || user.email.split('@')[0] || 'Parent',
        },
        st,
        { subject: qSubject, message: qMsg }
      );
      setQSubject('');
      setQMsg('');
      setFeedback({ type: 'ok', msg: 'Query sent to institute staff.' });
      await refreshAll();
    } catch (err) {
      setFeedback({
        type: 'err',
        msg: err instanceof Error ? err.message : 'Unable to submit query.',
      });
    }
  };

  const handleReplyQuery = async (queryId: string) => {
    if (isGuest) {
      setFeedback({ type: 'err', msg: 'Guest preview is read-only for query replies.' });
      return;
    }
    if (!institute || !user) return;
    const reply = (replyDrafts[queryId] || '').trim();
    if (!reply) return;
    try {
      await replyParentQueryItem(
        institute.id,
        queryId,
        user.displayName || user.email || 'Teacher',
        reply
      );
      setFeedback({ type: 'ok', msg: 'Reply saved.' });
      await refreshAll();
    } catch (err) {
      setFeedback({
        type: 'err',
        msg: err instanceof Error ? err.message : 'Unable to send reply.',
      });
    }
  };

  const handleCreateEnquiry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isGuest) {
      setFeedback({ type: 'err', msg: 'Guest preview is read-only. Sign up to log enquiries.' });
      return;
    }
    if (!institute || !user) return;
    try {
      await createEnquiryItem(institute.id, user.uid, {
        prospectiveName: enqStudent,
        parentName: enqParent,
        phone: enqPhone,
        interestedCourse: enqCourse,
        notes: enqNotes || undefined,
      });
      setEnqStudent('');
      setEnqParent('');
      setEnqPhone('');
      setEnqCourse('');
      setEnqNotes('');
      setFeedback({ type: 'ok', msg: 'Prospective enquiry logged.' });
      await refreshAll();
    } catch (err) {
      setFeedback({
        type: 'err',
        msg: err instanceof Error ? err.message : 'Unable to save enquiry.',
      });
    }
  };

  const handleAiSmsDraft = async () => {
    if (!institute) return;
    setAiDrafting(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/ai/assist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          task: 'sms_draft',
          role,
          instituteName: institute.name,
          messageType: smsType,
          promptContext: `Draft a polite ${smsType.replace('_', ' ')} SMS template using dynamic placeholders like {{StudentName}}, {{ParentName}}, {{InstituteName}}, {{PendingAmount}}, {{DueDate}}, {{BatchName}}.`,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'AI draft failed');
      }
      setSmsTemplate(data.text);
      setFeedback({
        type: 'ok',
        msg: 'AI draft loaded into editor. Review placeholders and preview recipients before queueing.',
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        msg: err instanceof Error ? err.message : 'AI assistant unavailable.',
      });
    } finally {
      setAiDrafting(false);
    }
  };

  const handleQueueSmsDrafts = async () => {
    if (isGuest) {
      setFeedback({ type: 'err', msg: 'Guest preview is read-only for saving SMS approval queues.' });
      return;
    }
    if (!institute || !user || selectedStudentIds.length === 0) return;
    setFeedback(null);
    try {
      for (const stId of selectedStudentIds) {
        const st = students.find((s) => s.id === stId);
        if (!st) continue;
        const body = resolveTemplateForStudent(smsTemplate, stId);
        await createSmsDraftItem(institute.id, user.uid, {
          student: st,
          messageType: smsType,
          body,
        });
      }
      setSelectedStudentIds([]);
      setFeedback({
        type: 'ok',
        msg: `Queued ${selectedStudentIds.length} personalised SMS draft(s) for manager/admin approval.`,
      });
      await refreshAll();
    } catch (err) {
      setFeedback({
        type: 'err',
        msg: err instanceof Error ? err.message : 'Unable to queue SMS drafts.',
      });
    }
  };

  const handleApproveSms = async (sms: SmsMessage) => {
    if (isGuest) {
      setFeedback({ type: 'err', msg: 'Guest preview is read-only for SMS approvals.' });
      return;
    }
    if (!institute || !user) return;
    const edited = smsEdits[sms.id] ?? sms.body;
    try {
      await approveSmsItem(
        institute.id,
        sms.id,
        { uid: user.uid, name: user.displayName || user.email || 'Admin', role },
        edited
      );
      setFeedback({
        type: 'ok',
        msg: `Approved SMS for ${sms.parentName} (${sms.parentPhone}) and recorded in simulated delivery log.`,
      });
      await refreshAll();
    } catch (err) {
      setFeedback({
        type: 'err',
        msg: err instanceof Error ? err.message : 'Unable to approve SMS.',
      });
    }
  };

  if (!institute) return null;

  if (mode === 'schedule') {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-xl font-bold text-[#0A283F] dark:text-[#F5F5F5]">
            Timetable &amp; Academic Calendar
          </h1>
          <p className="text-sm text-[#0E324D] dark:text-[#B3CCE0]">
            Weekly batch schedules, room allocations, breaks, holidays, and academic events.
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

        <div className="grid gap-6 lg:grid-cols-3">
          <div className={`space-y-3 ${canManageSchedule ? 'lg:col-span-2' : 'lg:col-span-3'}`}>
            <div className="grid gap-3 md:grid-cols-2">
              {DAYS.map((day) => {
                const daySlots = slots
                  .filter((s) => s.dayOfWeek === day)
                  .sort((a, b) => a.startTime.localeCompare(b.startTime));
                return (
                  <div
                    key={day}
                    className="rounded-xl border border-[#D9E2EA] bg-[#FFFFFF] p-4 dark:border-[#333333] dark:bg-[#1A1A1A]"
                  >
                    <h2 className="text-sm font-bold text-[#204E72] dark:text-[#B3CCE0]">
                      {day}
                    </h2>
                    <div className="mt-2 space-y-2">
                      {daySlots.map((sl) => (
                        <div
                          key={sl.id}
                          className="flex items-start justify-between gap-2 rounded-lg border border-[#D9E2EA] bg-[#F5F8FB] p-2.5 text-xs dark:border-[#333333] dark:bg-[#222222]"
                        >
                          <div>
                            <p className="font-semibold">
                              {sl.subject} ({sl.batchName})
                            </p>
                            <p className="font-code text-[11px] text-[#668DAC]">
                              {sl.startTime}–{sl.endTime} · {sl.room} · {sl.teacherName}
                            </p>
                          </div>
                          {canManageSchedule && (
                            <button
                              type="button"
                              aria-label="Remove slot"
                              onClick={async () => {
                                if (isGuest) {
                                  setFeedback({
                                    type: 'err',
                                    msg: 'Guest preview is read-only for removing timetable slots.',
                                  });
                                  return;
                                }
                                await deleteTimetableSlotItem(institute.id, sl.id);
                                await refreshAll();
                              }}
                              className={`${BTN_DANGER} border-transparent bg-transparent p-1.5 hover:border-red-300`}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      ))}
                      {daySlots.length === 0 && (
                        <p className="text-xs text-[#668DAC]">No slots scheduled.</p>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="space-y-6">
            {canManageSchedule && (
              <form
                onSubmit={handleAddSlot}
                className="space-y-3 rounded-xl border border-[#D9E2EA] bg-[#F5F8FB] p-4 dark:border-[#333333] dark:bg-[#1A1A1A]"
              >
                <div className="flex items-center gap-2">
                  <Clock className="h-4 w-4 text-[#204E72] dark:text-[#B3CCE0]" />
                  <h2 className="text-sm font-bold">Add Timetable Slot</h2>
                </div>
                <EduSelect
                  size="sm"
                  value={effectiveTtBatchId}
                  onChange={(e) => setTtBatchId(e.target.value)}
                >
                  {batches.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </EduSelect>
                <div className="grid grid-cols-3 gap-2">
                  <EduSelect
                    size="sm"
                    value={ttDay}
                    onChange={(e) => setTtDay(e.target.value as TimetableSlot['dayOfWeek'])}
                  >
                    {DAYS.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </EduSelect>
                  <input
                    type="time"
                    value={ttStart}
                    onChange={(e) => setTtStart(e.target.value)}
                    className="rounded-lg border border-[#D9E2EA] bg-[#FFFFFF] px-2 py-2 text-xs dark:border-[#333333] dark:bg-[#222222]"
                  />
                  <input
                    type="time"
                    value={ttEnd}
                    onChange={(e) => setTtEnd(e.target.value)}
                    className="rounded-lg border border-[#D9E2EA] bg-[#FFFFFF] px-2 py-2 text-xs dark:border-[#333333] dark:bg-[#222222]"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    value={ttSubject}
                    onChange={(e) => setTtSubject(e.target.value)}
                    placeholder="Subject"
                    className="rounded-lg border border-[#D9E2EA] bg-[#FFFFFF] px-2.5 py-2 text-xs dark:border-[#333333] dark:bg-[#222222]"
                  />
                  <input
                    value={ttRoom}
                    onChange={(e) => setTtRoom(e.target.value)}
                    placeholder="Room"
                    className="rounded-lg border border-[#D9E2EA] bg-[#FFFFFF] px-2.5 py-2 text-xs dark:border-[#333333] dark:bg-[#222222]"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    value={ttTeacher}
                    onChange={(e) => setTtTeacher(e.target.value)}
                    placeholder="Teacher name"
                    className="rounded-lg border border-[#D9E2EA] bg-[#FFFFFF] px-2.5 py-2 text-xs dark:border-[#333333] dark:bg-[#222222]"
                  />
                  <EduSelect
                    size="sm"
                    value={ttType}
                    onChange={(e) => setTtType(e.target.value as 'class' | 'break')}
                  >
                    <option value="class">Class</option>
                    <option value="break">Break</option>
                  </EduSelect>
                </div>
                <button
                  type="submit"
                  disabled={batches.length === 0}
                  className={`${BTN_PRIMARY} min-h-[40px] w-full py-2 text-xs`}
                >
                  Save Slot
                </button>
              </form>
            )}

            <section className="space-y-3 rounded-xl border border-[#D9E2EA] bg-[#FFFFFF] p-4 dark:border-[#333333] dark:bg-[#1A1A1A]">
              <div className="flex items-center gap-2">
                <Calendar className="h-4 w-4 text-[#204E72] dark:text-[#B3CCE0]" />
                <h2 className="text-sm font-bold">Academic Calendar</h2>
              </div>
              {canManageSchedule && (
                <form onSubmit={handleAddCalendarEvent} className="space-y-2">
                  <input
                    required
                    value={calTitle}
                    onChange={(e) => setCalTitle(e.target.value)}
                    placeholder="Holiday / PTM / Exam Event"
                    className="w-full rounded-lg border border-[#D9E2EA] bg-[#F5F8FB] px-3 py-2 text-xs dark:border-[#333333] dark:bg-[#222222]"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <EduSelect
                      size="sm"
                      variant="muted"
                      value={calType}
                      onChange={(e) =>
                        setCalType(e.target.value as CalendarEvent['eventType'])
                      }
                    >
                      <option value="event">Event</option>
                      <option value="holiday">Holiday</option>
                      <option value="exam">Exam</option>
                      <option value="meeting">Meeting</option>
                      <option value="assignment">Assignment</option>
                    </EduSelect>
                    <input
                      type="date"
                      required
                      value={calDate}
                      onChange={(e) => setCalDate(e.target.value)}
                      className="rounded-lg border border-[#D9E2EA] bg-[#F5F8FB] px-2 py-2 text-xs dark:border-[#333333] dark:bg-[#222222]"
                    />
                  </div>
                  <input
                    value={calDesc}
                    onChange={(e) => setCalDesc(e.target.value)}
                    placeholder="Notes (optional)"
                    className="w-full rounded-lg border border-[#D9E2EA] bg-[#F5F8FB] px-3 py-2 text-xs dark:border-[#333333] dark:bg-[#222222]"
                  />
                  <button
                    type="submit"
                    className={`${BTN_PRIMARY} min-h-[40px] w-full py-2 text-xs`}
                  >
                    Add Calendar Event
                  </button>
                </form>
              )}

              <div className="space-y-2">
                {events.map((ev) => (
                  <div
                    key={ev.id}
                    className="rounded-lg border border-[#D9E2EA] p-2.5 text-xs dark:border-[#333333]"
                  >
                    <div className="flex justify-between font-semibold">
                      <span>{ev.title}</span>
                      <span className="font-code text-[#204E72] dark:text-[#B3CCE0]">
                        {ev.eventDate}
                      </span>
                    </div>
                    <p className="capitalize text-[#668DAC]">
                      {ev.eventType} {ev.description ? `· ${ev.description}` : ''}
                    </p>
                  </div>
                ))}
                {events.length === 0 && (
                  <p className="text-xs text-[#668DAC]">No calendar events yet.</p>
                )}
              </div>
            </section>
          </div>
        </div>
      </div>
    );
  }

  // COMMUNICATION, SMS APPROVAL QUEUE, PARENT QUERIES, ENQUIRIES
  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold text-[#0A283F] dark:text-[#F5F5F5]">
            Communication, Queries &amp; SMS Queue
          </h1>
          <p className="text-sm text-[#0E324D] dark:text-[#B3CCE0]">
            In-app circulars, parent queries, walk-in enquiries, and human-approved SMS messaging (no WhatsApp automation).
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setCommsTab('announcements')}
            className={`${commsTab === 'announcements' ? BTN_PRIMARY : BTN_SECONDARY} min-h-[38px] px-3.5 py-1.5 text-xs`}
          >
            Announcements ({announcements.length})
          </button>
          <button
            type="button"
            onClick={() => setCommsTab('queries')}
            className={`${commsTab === 'queries' ? BTN_PRIMARY : BTN_SECONDARY} min-h-[38px] px-3.5 py-1.5 text-xs`}
          >
            Parent Queries ({parentQueries.length})
          </button>
          {canDraftSms && (
            <button
              type="button"
              onClick={() => setCommsTab('sms')}
              className={`${commsTab === 'sms' ? BTN_PRIMARY : BTN_SECONDARY} min-h-[38px] px-3.5 py-1.5 text-xs`}
            >
              SMS Reminders ({smsQueue.length})
            </button>
          )}
          {canManageEnquiries && (
            <button
              type="button"
              onClick={() => setCommsTab('enquiries')}
              className={`${commsTab === 'enquiries' ? BTN_PRIMARY : BTN_SECONDARY} min-h-[38px] px-3.5 py-1.5 text-xs`}
            >
              Enquiries ({enquiries.length})
            </button>
          )}
        </div>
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

      <AnimatePresence mode="wait">
        {/* ANNOUNCEMENTS */}
        {commsTab === 'announcements' && (
          <motion.div
            key="announcements"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.15 }}
            className="grid gap-6 lg:grid-cols-3"
          >
            <div className={`space-y-3 ${canPublishAnnouncement ? 'lg:col-span-2' : 'lg:col-span-3'}`}>
              {announcements.map((a) => (
                <div
                  key={a.id}
                  className={`rounded-xl border p-4 ${
                    a.priority === 'emergency'
                      ? 'border-red-300 bg-red-50/70 dark:border-red-900 dark:bg-red-950/30'
                      : 'border-[#D9E2EA] bg-[#FFFFFF] dark:border-[#333333] dark:bg-[#1A1A1A]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-base font-bold">{a.title}</h3>
                    <span className="rounded bg-[#F5F8FB] px-2 py-0.5 text-[11px] font-semibold uppercase dark:bg-[#222222]">
                      {a.priority} · {a.targetAudience}
                    </span>
                  </div>
                  <p className="mt-2 text-sm text-[#0E324D] dark:text-[#B3CCE0]">{a.body}</p>
                  <p className="mt-2 text-xs text-[#668DAC]">Published by {a.authorName}</p>
                </div>
              ))}
              {announcements.length === 0 && (
                <p className="rounded-xl border border-dashed border-[#D9E2EA] p-8 text-center text-sm text-[#668DAC] dark:border-[#333333]">
                  No circulars published yet.
                </p>
              )}
            </div>

            {canPublishAnnouncement && (
              <form
                onSubmit={handlePublishAnnouncement}
                className="space-y-3 rounded-xl border border-[#D9E2EA] bg-[#F5F8FB] p-5 dark:border-[#333333] dark:bg-[#1A1A1A]"
              >
                <div className="flex items-center gap-2">
                  <Megaphone className="h-4 w-4 text-[#204E72] dark:text-[#B3CCE0]" />
                  <h2 className="text-base font-bold">Publish Circular</h2>
                </div>
                <input
                  required
                  value={annTitle}
                  onChange={(e) => setAnnTitle(e.target.value)}
                  placeholder="Circular title"
                  className="w-full rounded-lg border border-[#D9E2EA] bg-[#FFFFFF] px-3 py-2 text-sm dark:border-[#333333] dark:bg-[#222222]"
                />
                <div className="grid grid-cols-2 gap-2">
                  <EduSelect
                    size="sm"
                    value={annPriority}
                    onChange={(e) => setAnnPriority(e.target.value as 'normal' | 'emergency')}
                  >
                    <option value="normal">Normal</option>
                    <option value="emergency">Emergency</option>
                  </EduSelect>
                  <EduSelect
                    size="sm"
                    value={annAudience}
                    onChange={(e) =>
                      setAnnAudience(e.target.value as 'all' | 'parents' | 'staff')
                    }
                  >
                    <option value="all">All</option>
                    <option value="parents">Parents</option>
                    <option value="staff">Staff</option>
                  </EduSelect>
                </div>
                <textarea
                  required
                  rows={4}
                  value={annBody}
                  onChange={(e) => setAnnBody(e.target.value)}
                  placeholder="Write clear announcement details..."
                  className="w-full rounded-lg border border-[#D9E2EA] bg-[#FFFFFF] px-3 py-2 text-sm dark:border-[#333333] dark:bg-[#222222]"
                />
                <button
                  type="submit"
                  className={`${BTN_PRIMARY} min-h-[42px] w-full px-4 py-2 text-xs`}
                >
                  <Send className="h-3.5 w-3.5" />
                  Publish Announcement
                </button>
              </form>
            )}
          </motion.div>
        )}

        {/* PARENT QUERIES */}
        {commsTab === 'queries' && (
          <motion.div
            key="queries"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.15 }}
            className="grid gap-6 lg:grid-cols-3"
          >
            <div className="space-y-3 lg:col-span-2">
              {parentQueries.map((pq) => (
                <div
                  key={pq.id}
                  className="rounded-xl border border-[#D9E2EA] bg-[#FFFFFF] p-4 dark:border-[#333333] dark:bg-[#1A1A1A]"
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-bold">{pq.subject}</p>
                    <span className="rounded bg-[#F5F8FB] px-2 py-0.5 text-[11px] font-semibold capitalize dark:bg-[#222222]">
                      {pq.status}
                    </span>
                  </div>
                  <p className="text-xs text-[#668DAC]">
                    Student: {pq.studentName} · From {pq.parentName}
                  </p>
                  <p className="mt-2 text-sm">{pq.message}</p>
                  {pq.reply && (
                    <div className="mt-3 rounded-lg border border-[#8BA685] bg-[#B0C9AB]/30 p-3 text-xs dark:border-[#36582F] dark:bg-[#193D11]/50">
                      <p className="font-semibold">Reply from {pq.repliedByName}:</p>
                      <p className="mt-1">{pq.reply}</p>
                    </div>
                  )}
                  {canReplyQuery && pq.status === 'open' && (
                    <div className="mt-3 flex gap-2">
                      <input
                        value={replyDrafts[pq.id] || ''}
                        onChange={(e) =>
                          setReplyDrafts((prev) => ({ ...prev, [pq.id]: e.target.value }))
                        }
                        placeholder="Write staff response..."
                        className="flex-1 rounded-lg border border-[#D9E2EA] bg-[#F5F8FB] px-3 py-1.5 text-xs dark:border-[#333333] dark:bg-[#222222]"
                      />
                      <button
                        type="button"
                        onClick={() => handleReplyQuery(pq.id)}
                        className={`${BTN_PRIMARY} px-3.5 py-1.5 text-xs`}
                      >
                        Reply
                      </button>
                    </div>
                  )}
                </div>
              ))}
              {parentQueries.length === 0 && (
                <p className="rounded-xl border border-dashed border-[#D9E2EA] p-8 text-center text-sm text-[#668DAC] dark:border-[#333333]">
                  No parent queries yet.
                </p>
              )}
            </div>

            <form
              onSubmit={handleCreateQuery}
              className="space-y-3 rounded-xl border border-[#D9E2EA] bg-[#F5F8FB] p-5 dark:border-[#333333] dark:bg-[#1A1A1A]"
            >
              <div className="flex items-center gap-2">
                <MessageSquare className="h-4 w-4 text-[#204E72] dark:text-[#B3CCE0]" />
                <h2 className="text-base font-bold">Submit Parent Query / Feedback</h2>
              </div>
              <EduSelect
                value={effectiveQStudentId}
                onChange={(e) => setQStudentId(e.target.value)}
              >
                {students.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.fullName} ({s.studentCode})
                  </option>
                ))}
              </EduSelect>
              <input
                required
                value={qSubject}
                onChange={(e) => setQSubject(e.target.value)}
                placeholder="Subject"
                className="w-full rounded-lg border border-[#D9E2EA] bg-[#FFFFFF] px-3 py-2 text-sm dark:border-[#333333] dark:bg-[#222222]"
              />
              <textarea
                required
                rows={3}
                value={qMsg}
                onChange={(e) => setQMsg(e.target.value)}
                placeholder="Describe your question or feedback..."
                className="w-full rounded-lg border border-[#D9E2EA] bg-[#FFFFFF] px-3 py-2 text-sm dark:border-[#333333] dark:bg-[#222222]"
              />
              <button
                type="submit"
                disabled={students.length === 0}
                className={`${BTN_PRIMARY} min-h-[42px] w-full py-2 text-xs`}
              >
                Send Query
              </button>
            </form>
          </motion.div>
        )}

        {/* SMS REMINDERS & APPROVAL QUEUE */}
        {commsTab === 'sms' && canDraftSms && (
          <motion.div
            key="sms"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.15 }}
            className="grid gap-6 lg:grid-cols-2"
          >
            <section className="space-y-3 rounded-xl border border-[#D9E2EA] bg-[#FFFFFF] p-5 dark:border-[#333333] dark:bg-[#1A1A1A]">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-bold">SMS Draft &amp; Personalisation</h2>
                <button
                  type="button"
                  disabled={aiDrafting}
                  onClick={handleAiSmsDraft}
                  className={`${BTN_SECONDARY} px-3 py-1.5 text-xs`}
                >
                  <Sparkles className="h-3.5 w-3.5 text-[#204E72] dark:text-[#B3CCE0]" />
                  {aiDrafting ? 'Drafting...' : 'Draft with AI'}
                </button>
              </div>
              <p className="text-xs text-[#668DAC]">
                SMS channel only (WhatsApp automated sending excluded). Messages require explicit staff review &amp; approval; without live carrier credentials, approved messages record as simulated delivery logs.
              </p>

              <div>
                <label className="block text-xs font-medium">Message Category</label>
                <EduSelect
                  size="sm"
                  variant="muted"
                  containerClassName="mt-1"
                  value={smsType}
                  onChange={(e) => setSmsType(e.target.value as SmsMessage['messageType'])}
                >
                  <option value="fee_reminder">Fee Reminder</option>
                  <option value="attendance">Attendance Notification</option>
                  <option value="exam_result">Exam Result Notification</option>
                  <option value="announcement">Announcement</option>
                  <option value="timetable">Timetable Change</option>
                  <option value="account_setup">Parent Account Setup</option>
                </EduSelect>
              </div>

              <div>
                <span className="block text-xs font-medium">Insert Dynamic Field</span>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {SMS_DYNAMIC_FIELDS.map((field) => (
                    <button
                      key={field}
                      type="button"
                      onClick={() => setSmsTemplate((prev) => `${prev} ${field}`.trim())}
                      className={`${BTN_SECONDARY} px-2.5 py-1 font-code text-[11px]`}
                    >
                      {field}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium">Editable SMS Template</label>
                <textarea
                  rows={3}
                  value={smsTemplate}
                  onChange={(e) => setSmsTemplate(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#D9E2EA] bg-[#FFFFFF] px-3 py-2 text-xs dark:border-[#333333] dark:bg-[#222222]"
                />
              </div>

              <div>
                <span className="block text-xs font-medium">
                  Select Recipients ({selectedStudentIds.length} selected)
                </span>
                <div className="mt-1.5 max-h-40 space-y-1.5 overflow-y-auto rounded-lg border border-[#D9E2EA] p-2.5 dark:border-[#333333]">
                  {students.map((st) => {
                    const checked = selectedStudentIds.includes(st.id);
                    return (
                      <label key={st.id} className="flex cursor-pointer items-center justify-between text-xs">
                        <span className="flex items-center gap-2">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() =>
                              setSelectedStudentIds((prev) =>
                                checked ? prev.filter((id) => id !== st.id) : [...prev, st.id]
                              )
                            }
                          />
                          <span>
                            {st.fullName} ({st.parentName})
                          </span>
                        </span>
                        <span className="font-code text-[11px] text-[#668DAC]">
                          {st.parentPhone}
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>

              {selectedStudentIds[0] && (
                <div className="rounded-lg border border-[#8DADC6] bg-[#F5F8FB] p-3 text-xs dark:border-[#333333] dark:bg-[#222222]">
                  <p className="font-semibold text-[#204E72] dark:text-[#B3CCE0]">
                    Recipient Preview (first selected):
                  </p>
                  <p className="mt-1">{resolveTemplateForStudent(smsTemplate, selectedStudentIds[0])}</p>
                </div>
              )}

              <button
                type="button"
                disabled={selectedStudentIds.length === 0}
                onClick={handleQueueSmsDrafts}
                className={`${BTN_PRIMARY} min-h-[42px] w-full px-4 py-2 text-xs`}
              >
                <Plus className="h-4 w-4" />
                Queue Drafts for Human Approval
              </button>
            </section>

            <section className="space-y-3 rounded-xl border border-[#D9E2EA] bg-[#FFFFFF] p-5 dark:border-[#333333] dark:bg-[#1A1A1A]">
              <h2 className="text-base font-bold">SMS Approval &amp; Delivery Log</h2>
              <div className="space-y-3">
                {smsQueue.map((sms) => (
                  <div
                    key={sms.id}
                    className="rounded-lg border border-[#D9E2EA] p-3 text-xs dark:border-[#333333]"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold">
                        {sms.parentName} ({sms.parentPhone}) · {sms.studentName}
                      </span>
                      <span className="rounded bg-[#F5F8FB] px-2 py-0.5 font-code text-[11px] capitalize dark:bg-[#222222]">
                        {sms.status}
                      </span>
                    </div>
                    {sms.status === 'draft' && canApproveSms ? (
                      <div className="mt-2 space-y-2">
                        <textarea
                          rows={2}
                          value={smsEdits[sms.id] ?? sms.body}
                          onChange={(e) =>
                            setSmsEdits((prev) => ({ ...prev, [sms.id]: e.target.value }))
                          }
                          className="w-full rounded border border-[#D9E2EA] bg-[#F5F8FB] p-2 text-xs dark:border-[#333333] dark:bg-[#222222]"
                        />
                        <button
                          type="button"
                          onClick={() => handleApproveSms(sms)}
                          className={`${BTN_POSITIVE} px-3 py-1.5 text-xs`}
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Approve &amp; Log SMS
                        </button>
                      </div>
                    ) : (
                      <p className="mt-1.5 text-[#0E324D] dark:text-[#B3CCE0]">{sms.body}</p>
                    )}
                  </div>
                ))}
                {smsQueue.length === 0 && (
                  <p className="text-center text-xs text-[#668DAC]">No SMS drafts queued yet.</p>
                )}
              </div>
            </section>
          </motion.div>
        )}

        {/* ENQUIRIES */}
        {commsTab === 'enquiries' && canManageEnquiries && (
          <motion.div
            key="enquiries"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.15 }}
            className="grid gap-6 lg:grid-cols-3"
          >
            <div className="space-y-3 lg:col-span-2">
              {enquiries.map((enq) => (
                <div
                  key={enq.id}
                  className="flex flex-col justify-between gap-3 rounded-xl border border-[#D9E2EA] bg-[#FFFFFF] p-4 dark:border-[#333333] dark:bg-[#1A1A1A] sm:flex-row sm:items-center"
                >
                  <div>
                    <h3 className="text-sm font-bold">
                      {enq.prospectiveName} · {enq.interestedCourse}
                    </h3>
                    <p className="text-xs text-[#668DAC]">
                      Parent: {enq.parentName} · {enq.phone}
                      {enq.notes ? ` · ${enq.notes}` : ''}
                    </p>
                  </div>
                  <EduSelect
                    size="sm"
                    variant="muted"
                    containerClassName="w-36 shrink-0"
                    value={enq.status}
                    onChange={async (e) => {
                      if (isGuest) {
                        setFeedback({
                          type: 'err',
                          msg: 'Guest preview is read-only for enquiry updates.',
                        });
                        return;
                      }
                      await updateEnquiryStatus(
                        institute.id,
                        enq.id,
                        e.target.value as Enquiry['status']
                      );
                      await refreshAll();
                    }}
                    aria-label={`Status for ${enq.prospectiveName}`}
                  >
                    <option value="new">New</option>
                    <option value="contacted">Contacted</option>
                    <option value="enrolled">Enrolled</option>
                    <option value="closed">Closed</option>
                  </EduSelect>
                </div>
              ))}
              {enquiries.length === 0 && (
                <p className="rounded-xl border border-dashed border-[#D9E2EA] p-8 text-center text-sm text-[#668DAC] dark:border-[#333333]">
                  No prospective walk-in enquiries recorded.
                </p>
              )}
            </div>

            <form
              onSubmit={handleCreateEnquiry}
              className="space-y-3 rounded-xl border border-[#D9E2EA] bg-[#F5F8FB] p-5 dark:border-[#333333] dark:bg-[#1A1A1A]"
            >
              <div className="flex items-center gap-2">
                <UserPlus className="h-4 w-4 text-[#204E72] dark:text-[#B3CCE0]" />
                <h2 className="text-base font-bold">Log Walk-In Enquiry</h2>
              </div>
              <input
                required
                value={enqStudent}
                onChange={(e) => setEnqStudent(e.target.value)}
                placeholder="Prospective Student Name *"
                className="w-full rounded-lg border border-[#D9E2EA] bg-[#FFFFFF] px-3 py-2 text-sm dark:border-[#333333] dark:bg-[#222222]"
              />
              <input
                required
                value={enqParent}
                onChange={(e) => setEnqParent(e.target.value)}
                placeholder="Parent Name *"
                className="w-full rounded-lg border border-[#D9E2EA] bg-[#FFFFFF] px-3 py-2 text-sm dark:border-[#333333] dark:bg-[#222222]"
              />
              <input
                required
                value={enqPhone}
                onChange={(e) => setEnqPhone(e.target.value)}
                placeholder="Phone *"
                className="w-full rounded-lg border border-[#D9E2EA] bg-[#FFFFFF] px-3 py-2 text-sm dark:border-[#333333] dark:bg-[#222222]"
              />
              <input
                required
                value={enqCourse}
                onChange={(e) => setEnqCourse(e.target.value)}
                placeholder="Interested Course / Batch *"
                className="w-full rounded-lg border border-[#D9E2EA] bg-[#FFFFFF] px-3 py-2 text-sm dark:border-[#333333] dark:bg-[#222222]"
              />
              <input
                value={enqNotes}
                onChange={(e) => setEnqNotes(e.target.value)}
                placeholder="Follow-up notes"
                className="w-full rounded-lg border border-[#D9E2EA] bg-[#FFFFFF] px-3 py-2 text-sm dark:border-[#333333] dark:bg-[#222222]"
              />
              <button
                type="submit"
                className={`${BTN_PRIMARY} min-h-[42px] w-full py-2 text-xs`}
              >
                Save Enquiry
              </button>
            </form>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
