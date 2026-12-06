'use client';

import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowRight,
  BookOpen,
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  Database,
  GraduationCap,
  IndianRupee,
  Megaphone,
  UserPlus,
  Users,
} from 'lucide-react';
import { useEduMan } from '@/components/EduManProvider';
import { seedSampleInstituteData } from '@/lib/eduman-service';
import { formatINR } from '@/lib/validation';
import { NavSection } from '@/lib/types';
import { BTN_PRIMARY, BTN_SECONDARY } from '@/lib/ui';

export function OverviewView({
  onNavigate,
  globalSearch,
}: {
  onNavigate: (s: NavSection) => void;
  globalSearch: string;
}) {
  const { user, activeRole, workspace, isGuest, refreshAll } = useEduMan();
  const [seeding, setSeeding] = useState(false);
  const [seedError, setSeedError] = useState<string | null>(null);
  const [seedDone, setSeedDone] = useState(false);

  const institute = workspace?.institute;
  const students = useMemo(() => workspace?.students ?? [], [workspace?.students]);
  const batches = useMemo(() => workspace?.batches ?? [], [workspace?.batches]);
  const feeLedgers = useMemo(() => workspace?.feeLedgers ?? [], [workspace?.feeLedgers]);
  const feePayments = useMemo(() => workspace?.feePayments ?? [], [workspace?.feePayments]);
  const attendanceSessions = useMemo(
    () => workspace?.attendanceSessions ?? [],
    [workspace?.attendanceSessions]
  );
  const attendanceEntries = useMemo(
    () => workspace?.attendanceEntries ?? [],
    [workspace?.attendanceEntries]
  );
  const announcements = useMemo(() => workspace?.announcements ?? [], [workspace?.announcements]);
  const enquiries = useMemo(() => workspace?.enquiries ?? [], [workspace?.enquiries]);
  const leaveRequests = useMemo(() => workspace?.leaveRequests ?? [], [workspace?.leaveRequests]);
  const parentQueries = useMemo(() => workspace?.parentQueries ?? [], [workspace?.parentQueries]);

  const role = activeRole || 'parent';
  const today = new Date().toISOString().slice(0, 10);

  const metrics = useMemo(() => {
    const activeStudents = students.filter((s) => s.status === 'active').length;
    const totalCollected = feeLedgers.reduce((acc, f) => acc + (f.paidAmount || 0), 0);
    const totalOutstanding = feeLedgers.reduce((acc, f) => acc + (f.balanceAmount || 0), 0);

    const todayFinalized = attendanceSessions.filter(
      (s) => s.date === today && s.status === 'finalized'
    );
    const presentToday = todayFinalized.reduce((acc, s) => acc + s.presentCount, 0);
    const totalMarkedToday = todayFinalized.reduce((acc, s) => acc + s.totalStudents, 0);
    const attendanceRate =
      totalMarkedToday > 0 ? Math.round((presentToday / totalMarkedToday) * 100) : null;

    const pendingLeaves = leaveRequests.filter((l) => l.status === 'pending').length;
    const openQueries = parentQueries.filter((q) => q.status === 'open').length;
    const newEnquiries = enquiries.filter((e) => e.status === 'new').length;

    return {
      activeStudents,
      totalCollected,
      totalOutstanding,
      attendanceRate,
      presentToday,
      totalMarkedToday,
      pendingLeaves,
      openQueries,
      newEnquiries,
    };
  }, [
    attendanceSessions,
    enquiries,
    feeLedgers,
    leaveRequests,
    parentQueries,
    students,
    today,
  ]);

  const searchMatches = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    if (!q) return null;
    return {
      students: students.filter(
        (s) =>
          s.fullName.toLowerCase().includes(q) ||
          s.studentCode.toLowerCase().includes(q) ||
          s.parentName.toLowerCase().includes(q)
      ),
      batches: batches.filter(
        (b) =>
          b.name.toLowerCase().includes(q) ||
          b.subject.toLowerCase().includes(q) ||
          b.courseName.toLowerCase().includes(q)
      ),
      announcements: announcements.filter(
        (a) => a.title.toLowerCase().includes(q) || a.body.toLowerCase().includes(q)
      ),
    };
  }, [announcements, batches, globalSearch, students]);

  const canSeed =
    !isGuest &&
    (role === 'owner' || role === 'admin') &&
    institute &&
    students.length === 0 &&
    batches.length === 0;

  const handleSeed = async () => {
    if (!institute || !user || !user.email) return;
    setSeeding(true);
    setSeedError(null);
    try {
      await seedSampleInstituteData(institute, {
        uid: user.uid,
        name: user.displayName || user.email.split('@')[0] || 'Owner',
        role,
        email: user.email,
      });
      setSeedDone(true);
      await refreshAll();
    } catch (err) {
      setSeedError(err instanceof Error ? err.message : 'Could not load sample data.');
    } finally {
      setSeeding(false);
    }
  };

  if (!institute) {
    return null;
  }

  return (
    <div className="space-y-8">
      {/* Minimal Header with 1-2 Bold CTAs */}
      <div className="flex flex-col gap-5 border-b border-[#D9E2EA] pb-6 dark:border-[#333333] md:flex-row md:items-end md:justify-between">
        <div>
          <p className="text-xs font-medium text-[#668DAC] dark:text-[#8DADC6]">
            <span className="font-code font-semibold text-[#204E72] dark:text-[#B3CCE0]">
              {institute.orgCode}
            </span>{' '}
            · {institute.branchName} · Session {institute.sessionLabel} ·{' '}
            <span className="capitalize">{role}</span>
          </p>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-[#0A283F] dark:text-[#F5F5F5] sm:text-3xl">
            {institute.name}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {canSeed && (
            <button
              type="button"
              onClick={handleSeed}
              disabled={seeding}
              className={`${BTN_PRIMARY} min-h-[42px] px-5 py-2 text-xs sm:text-sm`}
            >
              <Database className="h-4 w-4" aria-hidden="true" />
              {seeding ? 'Loading Sample Data...' : 'Load Sample Data'}
            </button>
          )}

          {!canSeed && ['owner', 'admin', 'manager', 'receptionist'].includes(role) && (
            <button
              type="button"
              onClick={() => onNavigate('students')}
              className={`${BTN_PRIMARY} min-h-[42px] px-5 py-2 text-xs sm:text-sm`}
            >
              <UserPlus className="h-4 w-4" aria-hidden="true" />
              Add Student
            </button>
          )}

          {!canSeed && ['owner', 'admin'].includes(role) && (
            <button
              type="button"
              onClick={() => onNavigate('teachers')}
              className={`${BTN_SECONDARY} min-h-[42px] px-4 py-2 text-xs sm:text-sm`}
            >
              <GraduationCap className="h-4 w-4" aria-hidden="true" />
              Add Teacher
            </button>
          )}

          {role === 'teacher' && (
            <button
              type="button"
              onClick={() => onNavigate('attendance')}
              className={`${BTN_PRIMARY} min-h-[42px] px-5 py-2 text-xs sm:text-sm`}
            >
              <ClipboardCheck className="h-4 w-4" aria-hidden="true" />
              Take Attendance
            </button>
          )}

          {role === 'accountant' && (
            <button
              type="button"
              onClick={() => onNavigate('fees')}
              className={`${BTN_PRIMARY} min-h-[42px] px-5 py-2 text-xs sm:text-sm`}
            >
              <IndianRupee className="h-4 w-4" aria-hidden="true" />
              Record Payment
            </button>
          )}

          {role === 'parent' && (
            <button
              type="button"
              onClick={() => onNavigate('attendance')}
              className={`${BTN_PRIMARY} min-h-[42px] px-5 py-2 text-xs sm:text-sm`}
            >
              <ClipboardCheck className="h-4 w-4" aria-hidden="true" />
              View Attendance
            </button>
          )}
        </div>
      </div>

      {seedError && (
        <div
          role="alert"
          className="rounded-lg border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-800 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300"
        >
          {seedError}
        </div>
      )}
      {seedDone && (
        <div className="flex items-center gap-2 rounded-lg border border-[#8BA685] bg-[#B0C9AB]/40 px-4 py-3 text-sm text-[#193D11] dark:border-[#36582F] dark:bg-[#193D11] dark:text-[#B0C9AB]">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          Sample batches, students, external fee ledgers, homework, and announcements loaded.
        </div>
      )}

      {/* Global Search Quick Results */}
      {searchMatches && (
        <section
          aria-label="Search results"
          className="rounded-xl border border-[#8DADC6] bg-[#FFFFFF] p-5 dark:border-[#333333] dark:bg-[#1A1A1A]"
        >
          <h2 className="text-sm font-bold text-[#0A283F] dark:text-[#F5F5F5]">
            Search results for &ldquo;{globalSearch.trim()}&rdquo;
          </h2>
          <div className="mt-4 grid gap-4 md:grid-cols-3">
            <div className="border-t border-[#D9E2EA] pt-3 dark:border-[#333333] md:border-t-0 md:pt-0">
              <p className="text-xs font-semibold text-[#0E324D] dark:text-[#B3CCE0]">
                Students ({searchMatches.students.length})
              </p>
              <ul className="mt-2 space-y-1.5 text-xs">
                {searchMatches.students.slice(0, 4).map((s) => (
                  <li key={s.id} className="flex items-center justify-between gap-2">
                    <span className="truncate font-medium">{s.fullName}</span>
                    <span className="font-code text-[11px] text-[#668DAC]">{s.studentCode}</span>
                  </li>
                ))}
                {searchMatches.students.length === 0 && (
                  <li className="text-[#668DAC]">No matching students</li>
                )}
              </ul>
            </div>
            <div className="border-t border-[#D9E2EA] pt-3 dark:border-[#333333] md:border-l md:border-t-0 md:pl-4 md:pt-0">
              <p className="text-xs font-semibold text-[#0E324D] dark:text-[#B3CCE0]">
                Batches ({searchMatches.batches.length})
              </p>
              <ul className="mt-2 space-y-1.5 text-xs">
                {searchMatches.batches.slice(0, 4).map((b) => (
                  <li key={b.id} className="truncate font-medium">
                    {b.name} · {b.subject}
                  </li>
                ))}
                {searchMatches.batches.length === 0 && (
                  <li className="text-[#668DAC]">No matching batches</li>
                )}
              </ul>
            </div>
            <div className="border-t border-[#D9E2EA] pt-3 dark:border-[#333333] md:border-l md:border-t-0 md:pl-4 md:pt-0">
              <p className="text-xs font-semibold text-[#0E324D] dark:text-[#B3CCE0]">
                Announcements ({searchMatches.announcements.length})
              </p>
              <ul className="mt-2 space-y-1.5 text-xs">
                {searchMatches.announcements.slice(0, 4).map((a) => (
                  <li key={a.id} className="truncate font-medium">
                    {a.title}
                  </li>
                ))}
                {searchMatches.announcements.length === 0 && (
                  <li className="text-[#668DAC]">No matching announcements</li>
                )}
              </ul>
            </div>
          </div>
        </section>
      )}

      {/* Calm, Spacious Key Metrics (Max 3–4 Clean Cards) */}
      {role === 'parent' ? (
        <section aria-label="Parent summary" className="grid gap-5 sm:grid-cols-3">
          <motion.button
            type="button"
            onClick={() => onNavigate('students')}
            whileHover={{ y: -2 }}
            transition={{ duration: 0.15 }}
            className="rounded-xl border border-[#D9E2EA] bg-[#FFFFFF] p-6 text-left transition-colors hover:border-[#8DADC6] dark:border-[#333333] dark:bg-[#1A1A1A] dark:hover:border-[#668DAC]"
          >
            <p className="text-xs font-medium text-[#668DAC]">Linked Students</p>
            <p className="mt-2.5 text-3xl font-bold tabular-nums text-[#0A283F] dark:text-[#F5F5F5]">
              {students.length}
            </p>
            <p className="mt-1.5 truncate text-xs text-[#0E324D] dark:text-[#B3CCE0]">
              {students.map((s) => s.fullName).join(', ') || 'No linked student'}
            </p>
          </motion.button>

          <motion.button
            type="button"
            onClick={() => onNavigate('attendance')}
            whileHover={{ y: -2 }}
            transition={{ duration: 0.15 }}
            className="rounded-xl border border-[#D9E2EA] bg-[#FFFFFF] p-6 text-left transition-colors hover:border-[#8DADC6] dark:border-[#333333] dark:bg-[#1A1A1A] dark:hover:border-[#668DAC]"
          >
            <p className="text-xs font-medium text-[#668DAC]">Finalized Attendance</p>
            <p className="mt-2.5 text-3xl font-bold tabular-nums text-[#0A283F] dark:text-[#F5F5F5]">
              {attendanceEntries.filter((e) => e.status === 'present').length}
              <span className="text-base font-medium text-[#668DAC]">
                {' '}
                / {attendanceEntries.length}
              </span>
            </p>
            <p className="mt-1.5 text-xs text-[#3F6038] dark:text-[#B0C9AB]">Days marked present</p>
          </motion.button>

          <motion.button
            type="button"
            onClick={() => onNavigate('fees')}
            whileHover={{ y: -2 }}
            transition={{ duration: 0.15 }}
            className="rounded-xl border border-[#D9E2EA] bg-[#FFFFFF] p-6 text-left transition-colors hover:border-[#8DADC6] dark:border-[#333333] dark:bg-[#1A1A1A] dark:hover:border-[#668DAC]"
          >
            <p className="text-xs font-medium text-[#668DAC]">Fee Balance</p>
            <p className="mt-2.5 text-3xl font-bold tabular-nums text-[#0A283F] dark:text-[#F5F5F5]">
              {formatINR(metrics.totalOutstanding)}
            </p>
            <p className="mt-1.5 text-xs text-[#0E324D] dark:text-[#B3CCE0]">
              {feePayments.length} receipt{feePayments.length === 1 ? '' : 's'} issued
            </p>
          </motion.button>
        </section>
      ) : (
        <section
          aria-label="Institute KPIs"
          className={`grid gap-5 sm:grid-cols-2 ${
            ['owner', 'admin', 'manager'].includes(role) ? 'lg:grid-cols-4' : 'lg:grid-cols-3'
          }`}
        >
          <motion.button
            type="button"
            onClick={() => onNavigate('students')}
            whileHover={{ y: -2 }}
            transition={{ duration: 0.15 }}
            className="rounded-xl border border-[#D9E2EA] bg-[#FFFFFF] p-6 text-left transition-colors hover:border-[#8DADC6] dark:border-[#333333] dark:bg-[#1A1A1A] dark:hover:border-[#668DAC]"
          >
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium text-[#668DAC]">Active Students</p>
              <Users className="h-4 w-4 text-[#668DAC]" aria-hidden="true" />
            </div>
            <p className="mt-2.5 text-3xl font-bold tabular-nums text-[#0A283F] dark:text-[#F5F5F5]">
              {metrics.activeStudents}
            </p>
            <p className="mt-1.5 text-xs text-[#0E324D] dark:text-[#B3CCE0]">
              Across {batches.length} batch{batches.length === 1 ? '' : 'es'}
            </p>
          </motion.button>

          {role !== 'receptionist' && role !== 'accountant' && (
            <motion.button
              type="button"
              onClick={() => onNavigate('attendance')}
              whileHover={{ y: -2 }}
              transition={{ duration: 0.15 }}
              className="rounded-xl border border-[#D9E2EA] bg-[#FFFFFF] p-6 text-left transition-colors hover:border-[#8DADC6] dark:border-[#333333] dark:bg-[#1A1A1A] dark:hover:border-[#668DAC]"
            >
              <div className="flex items-center justify-between">
                <p className="text-xs font-medium text-[#668DAC]">Today&apos;s Attendance</p>
                <ClipboardCheck className="h-4 w-4 text-[#3F6038] dark:text-[#B0C9AB]" aria-hidden="true" />
              </div>
              <p className="mt-2.5 text-3xl font-bold tabular-nums text-[#0A283F] dark:text-[#F5F5F5]">
                {metrics.attendanceRate !== null ? `${metrics.attendanceRate}%` : 'Pending'}
              </p>
              <p className="mt-1.5 text-xs text-[#0E324D] dark:text-[#B3CCE0]">
                {metrics.totalMarkedToday > 0
                  ? `${metrics.presentToday} of ${metrics.totalMarkedToday} present`
                  : 'Ready for review'}
              </p>
            </motion.button>
          )}

          {['owner', 'admin', 'manager', 'accountant'].includes(role) && (
            <motion.button
              type="button"
              onClick={() => onNavigate('fees')}
              whileHover={{ y: -2 }}
              transition={{ duration: 0.15 }}
              className="rounded-xl border border-[#D9E2EA] bg-[#FFFFFF] p-6 text-left transition-colors hover:border-[#8DADC6] dark:border-[#333333] dark:bg-[#1A1A1A] dark:hover:border-[#668DAC]"
            >
              <div className="flex items-center justify-between">
                <p className="text-xs font-medium text-[#668DAC]">Fees Collected</p>
                <IndianRupee className="h-4 w-4 text-[#3F6038] dark:text-[#B0C9AB]" aria-hidden="true" />
              </div>
              <p className="mt-2.5 text-3xl font-bold tabular-nums text-[#0A283F] dark:text-[#F5F5F5]">
                {formatINR(metrics.totalCollected)}
              </p>
              <p className="mt-1.5 text-xs text-[#0E324D] dark:text-[#B3CCE0]">
                {formatINR(metrics.totalOutstanding)} pending
              </p>
            </motion.button>
          )}

          <motion.button
            type="button"
            onClick={() => onNavigate('communication')}
            whileHover={{ y: -2 }}
            transition={{ duration: 0.15 }}
            className="rounded-xl border border-[#D9E2EA] bg-[#FFFFFF] p-6 text-left transition-colors hover:border-[#8DADC6] dark:border-[#333333] dark:bg-[#1A1A1A] dark:hover:border-[#668DAC]"
          >
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium text-[#668DAC]">Open Requests</p>
              <Megaphone className="h-4 w-4 text-[#204E72] dark:text-[#B3CCE0]" aria-hidden="true" />
            </div>
            <p className="mt-2.5 text-3xl font-bold tabular-nums text-[#0A283F] dark:text-[#F5F5F5]">
              {metrics.pendingLeaves + metrics.openQueries + metrics.newEnquiries}
            </p>
            <p className="mt-1.5 text-xs text-[#0E324D] dark:text-[#B3CCE0]">
              Leaves, queries &amp; enquiries
            </p>
          </motion.button>
        </section>
      )}

      {/* Calm Lower Split: Notices (Hairline Divided) + Essential Quick Links */}
      <div className="grid gap-8 lg:grid-cols-5">
        <section className="rounded-xl border border-[#D9E2EA] bg-[#FFFFFF] p-6 dark:border-[#333333] dark:bg-[#1A1A1A] lg:col-span-3">
          <div className="flex items-center justify-between border-b border-[#D9E2EA] pb-4 dark:border-[#333333]">
            <h2 className="text-base font-bold text-[#0A283F] dark:text-[#F5F5F5]">
              Recent Notices
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('communication')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#204E72] transition-colors hover:text-[#113B5B] hover:underline dark:text-[#B3CCE0] dark:hover:text-[#FFFFFF]"
            >
              View all <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="divide-y divide-[#D9E2EA] dark:divide-[#333333]">
            {announcements.slice(0, 3).map((ann) => (
              <div key={ann.id} className="py-4 first:pt-4 last:pb-0">
                <div className="flex items-center justify-between gap-3">
                  <p className="text-sm font-semibold text-[#0A283F] dark:text-[#F5F5F5]">
                    {ann.title}
                  </p>
                  {ann.priority === 'emergency' && (
                    <span className="shrink-0 text-[11px] font-bold tracking-wide text-red-700 uppercase dark:text-red-400">
                      Emergency
                    </span>
                  )}
                </div>
                <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-[#0E324D] dark:text-[#B3CCE0]">
                  {ann.body}
                </p>
                <p className="mt-2 text-[11px] text-[#668DAC]">
                  {ann.authorName} · Audience: {ann.targetAudience}
                </p>
              </div>
            ))}
            {announcements.length === 0 && (
              <p className="py-10 text-center text-sm text-[#668DAC]">
                No notices published yet.
              </p>
            )}
          </div>
        </section>

        <section className="rounded-xl border border-[#D9E2EA] bg-[#FFFFFF] p-6 dark:border-[#333333] dark:bg-[#1A1A1A] lg:col-span-2">
          <h2 className="border-b border-[#D9E2EA] pb-4 text-base font-bold text-[#0A283F] dark:border-[#333333] dark:text-[#F5F5F5]">
            Quick Actions
          </h2>
          <div className="mt-4 space-y-2.5">
            {role !== 'parent' && role !== 'accountant' && (
              <button
                type="button"
                onClick={() => onNavigate('attendance')}
                className="group flex min-h-[48px] w-full items-center justify-between rounded-lg border border-[#D9E2EA] bg-[#F5F8FB] px-4 py-3 text-left text-sm font-medium text-[#0A283F] transition-all duration-150 hover:border-[#8DADC6] hover:bg-[#EDF3F8] active:scale-[0.99] dark:border-[#333333] dark:bg-[#222222] dark:text-[#F5F5F5] dark:hover:border-[#668DAC] dark:hover:bg-[#2C2C2C]"
              >
                <span className="flex items-center gap-3">
                  <ClipboardCheck className="h-4 w-4 text-[#204E72] dark:text-[#B3CCE0]" />
                  Take Daily Attendance
                </span>
                <ArrowRight className="h-4 w-4 text-[#668DAC] transition-transform duration-150 group-hover:translate-x-0.5" />
              </button>
            )}

            {['owner', 'admin', 'manager', 'accountant', 'parent'].includes(role) && (
              <button
                type="button"
                onClick={() => onNavigate('fees')}
                className="group flex min-h-[48px] w-full items-center justify-between rounded-lg border border-[#D9E2EA] bg-[#F5F8FB] px-4 py-3 text-left text-sm font-medium text-[#0A283F] transition-all duration-150 hover:border-[#8DADC6] hover:bg-[#EDF3F8] active:scale-[0.99] dark:border-[#333333] dark:bg-[#222222] dark:text-[#F5F5F5] dark:hover:border-[#668DAC] dark:hover:bg-[#2C2C2C]"
              >
                <span className="flex items-center gap-3">
                  <IndianRupee className="h-4 w-4 text-[#3F6038] dark:text-[#B0C9AB]" />
                  {role === 'parent' ? 'Fee Balance & Receipts' : 'Record External Payment'}
                </span>
                <ArrowRight className="h-4 w-4 text-[#668DAC] transition-transform duration-150 group-hover:translate-x-0.5" />
              </button>
            )}

            {['owner', 'admin', 'manager', 'teacher', 'parent'].includes(role) && (
              <button
                type="button"
                onClick={() => onNavigate('academics')}
                className="group flex min-h-[48px] w-full items-center justify-between rounded-lg border border-[#D9E2EA] bg-[#F5F8FB] px-4 py-3 text-left text-sm font-medium text-[#0A283F] transition-all duration-150 hover:border-[#8DADC6] hover:bg-[#EDF3F8] active:scale-[0.99] dark:border-[#333333] dark:bg-[#222222] dark:text-[#F5F5F5] dark:hover:border-[#668DAC] dark:hover:bg-[#2C2C2C]"
              >
                <span className="flex items-center gap-3">
                  <BookOpen className="h-4 w-4 text-[#204E72] dark:text-[#B3CCE0]" />
                  Homework &amp; Exams
                </span>
                <ArrowRight className="h-4 w-4 text-[#668DAC] transition-transform duration-150 group-hover:translate-x-0.5" />
              </button>
            )}

            <button
              type="button"
              onClick={() => onNavigate('schedule')}
              className="group flex min-h-[48px] w-full items-center justify-between rounded-lg border border-[#D9E2EA] bg-[#F5F8FB] px-4 py-3 text-left text-sm font-medium text-[#0A283F] transition-all duration-150 hover:border-[#8DADC6] hover:bg-[#EDF3F8] active:scale-[0.99] dark:border-[#333333] dark:bg-[#222222] dark:text-[#F5F5F5] dark:hover:border-[#668DAC] dark:hover:bg-[#2C2C2C]"
            >
              <span className="flex items-center gap-3">
                <Calendar className="h-4 w-4 text-[#204E72] dark:text-[#B3CCE0]" />
                Timetable &amp; Calendar
              </span>
              <ArrowRight className="h-4 w-4 text-[#668DAC] transition-transform duration-150 group-hover:translate-x-0.5" />
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
