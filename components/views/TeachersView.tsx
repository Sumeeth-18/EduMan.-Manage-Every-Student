'use client';

import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Check,
  CheckCircle2,
  Copy,
  Edit3,
  GraduationCap,
  Link2,
  Plus,
  Search,
  UserCheck,
  X,
  XCircle,
} from 'lucide-react';
import { useEduMan } from '@/components/EduManProvider';
import { EduSelect } from '@/components/ui/EduSelect';
import {
  createTeacherInviteLink,
  reviewLeaveRequestItem,
  revokeTeacherInviteLink,
  updateMemberDetails,
} from '@/lib/eduman-service';
import { InstituteMember, TeacherInviteLink } from '@/lib/types';
import {
  BTN_DANGER,
  BTN_DANGER_SOLID,
  BTN_ICON,
  BTN_POSITIVE,
  BTN_PRIMARY,
  BTN_SECONDARY,
  MODAL_OVERLAY_MOTION,
  MODAL_PANEL_MOTION,
} from '@/lib/ui';

export function TeachersView({ globalSearch }: { globalSearch: string }) {
  const { user, activeRole, isGuest, workspace, refreshAll } = useEduMan();
  const role = activeRole || 'parent';
  const institute = workspace?.institute;
  const members = useMemo(() => workspace?.members ?? [], [workspace?.members]);
  const batches = useMemo(() => workspace?.batches ?? [], [workspace?.batches]);
  const teacherInvites = useMemo(
    () => workspace?.teacherInvites ?? [],
    [workspace?.teacherInvites]
  );
  const leaveRequests = useMemo(
    () => workspace?.leaveRequests ?? [],
    [workspace?.leaveRequests]
  );

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'suspended'>('all');
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; msg: string } | null>(null);

  // Generate Teacher Invite Link
  const [invName, setInvName] = useState('');
  const [invDept, setInvDept] = useState('');
  const [invSubjects, setInvSubjects] = useState('');
  const [creatingLink, setCreatingLink] = useState(false);
  const [latestLink, setLatestLink] = useState<TeacherInviteLink | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Edit Teacher Modal
  const [editingTeacher, setEditingTeacher] = useState<InstituteMember | null>(null);
  const [tDept, setTDept] = useState('');
  const [tQual, setTQual] = useState('');
  const [tSubjects, setTSubjects] = useState('');
  const [tPhone, setTPhone] = useState('');
  const [tStatus, setTStatus] = useState<'active' | 'suspended'>('active');
  const [savingTeacher, setSavingTeacher] = useState(false);

  const teachers = useMemo(() => {
    const q = (search || globalSearch).trim().toLowerCase();
    return members
      .filter((m) => m.role === 'teacher')
      .filter((m) => {
        if (statusFilter !== 'all' && m.status !== statusFilter) return false;
        if (!q) return true;
        return (
          m.displayName.toLowerCase().includes(q) ||
          m.email.toLowerCase().includes(q) ||
          (m.subjects || '').toLowerCase().includes(q) ||
          (m.department || '').toLowerCase().includes(q)
        );
      });
  }, [globalSearch, members, search, statusFilter]);

  const staffLeaves = useMemo(
    () => leaveRequests.filter((l) => l.requesterType === 'staff'),
    [leaveRequests]
  );

  if (role !== 'owner' && role !== 'admin') {
    return null;
  }
  if (!institute) return null;

  const focusInviteForm = () => {
    const input = document.getElementById('t-inv-name') as HTMLInputElement | null;
    if (input) {
      input.scrollIntoView({ behavior: 'smooth', block: 'center' });
      setTimeout(() => input.focus(), 220);
    }
  };

  const buildShareUrl = (tokenId: string) => {
    if (typeof window === 'undefined') return `?teacherInvite=${tokenId}`;
    return `${window.location.origin}/?teacherInvite=${encodeURIComponent(tokenId)}`;
  };

  const copyText = async (tokenId: string) => {
    try {
      await navigator.clipboard.writeText(buildShareUrl(tokenId));
      setCopiedId(tokenId);
      setTimeout(() => setCopiedId((prev) => (prev === tokenId ? null : prev)), 2200);
    } catch {
      setFeedback({ type: 'err', msg: 'Copy failed. Select and copy the link manually.' });
    }
  };

  const handleGenerateInviteLink = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isGuest) {
      setFeedback({
        type: 'err',
        msg: 'Guest preview cannot write live invite links. Sign in as an Admin/Owner to generate active teacher links.',
      });
      return;
    }
    if (!user) return;
    setCreatingLink(true);
    setFeedback(null);
    try {
      const created = await createTeacherInviteLink(
        institute,
        { uid: user.uid, name: user.displayName || user.email || 'Admin', role },
        {
          intendedName: invName,
          department: invDept || undefined,
          subjects: invSubjects || undefined,
        }
      );
      setLatestLink(created);
      setInvName('');
      setInvDept('');
      setInvSubjects('');
      setFeedback({
        type: 'ok',
        msg: `Teacher request link created for ${created.intendedName}. Share it securely with them.`,
      });
      await refreshAll();
    } catch (err) {
      setFeedback({
        type: 'err',
        msg: err instanceof Error ? err.message : 'Unable to generate teacher link.',
      });
    } finally {
      setCreatingLink(false);
    }
  };

  const handleRevokeLink = async (tokenId: string) => {
    if (isGuest || !user) return;
    setFeedback(null);
    try {
      await revokeTeacherInviteLink(institute.id, tokenId, {
        uid: user.uid,
        name: user.displayName || user.email || 'Admin',
        role,
      });
      setFeedback({ type: 'ok', msg: `Revoked invite link ${tokenId}.` });
      await refreshAll();
    } catch (err) {
      setFeedback({
        type: 'err',
        msg: err instanceof Error ? err.message : 'Unable to revoke invite link.',
      });
    }
  };

  const openEditTeacher = (m: InstituteMember) => {
    setEditingTeacher(m);
    setTDept(m.department || '');
    setTQual(m.qualification || '');
    setTSubjects(m.subjects || '');
    setTPhone(m.phone || '');
    setTStatus(m.status);
  };

  const handleSaveTeacher = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTeacher || !user) return;
    if (isGuest) {
      setEditingTeacher(null);
      setFeedback({ type: 'ok', msg: 'Preview updated (changes are not saved in Guest mode).' });
      return;
    }
    setSavingTeacher(true);
    try {
      await updateMemberDetails(
        institute.id,
        editingTeacher.uid,
        { uid: user.uid, name: user.displayName || user.email || 'Admin', role },
        {
          role: 'teacher',
          department: tDept.trim() || undefined,
          qualification: tQual.trim() || undefined,
          subjects: tSubjects.trim() || undefined,
          phone: tPhone.trim() || undefined,
          status: tStatus,
        }
      );
      setEditingTeacher(null);
      setFeedback({ type: 'ok', msg: `Updated profile for ${editingTeacher.displayName}.` });
      await refreshAll();
    } catch (err) {
      setFeedback({
        type: 'err',
        msg: err instanceof Error ? err.message : 'Could not update teacher.',
      });
    } finally {
      setSavingTeacher(false);
    }
  };

  const handleLeaveDecision = async (leaveId: string, decision: 'approved' | 'rejected') => {
    if (isGuest || !user) return;
    try {
      await reviewLeaveRequestItem(
        institute.id,
        leaveId,
        user.displayName || user.email || 'Admin',
        decision
      );
      setFeedback({ type: 'ok', msg: `Teacher leave request ${decision}.` });
      await refreshAll();
    } catch (err) {
      setFeedback({
        type: 'err',
        msg: err instanceof Error ? err.message : 'Unable to review leave request.',
      });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold text-[#0A283F] dark:text-[#F5F5F5]">
            Teachers Management
          </h1>
          <p className="text-sm text-[#0E324D] dark:text-[#B3CCE0]">
            Manage teacher profiles, batch assignments, invite request links, and leave approvals.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-3 text-xs text-[#668DAC]">
            <span className="tabular-nums">
              <strong className="text-[#0A283F] dark:text-[#F5F5F5]">{teachers.length}</strong>{' '}
              teachers
            </span>
            <span>·</span>
            <span className="tabular-nums">
              <strong className="text-[#0A283F] dark:text-[#F5F5F5]">
                {teacherInvites.filter((i) => i.status === 'active').length}
              </strong>{' '}
              active links
            </span>
          </div>

          <button
            type="button"
            onClick={focusInviteForm}
            className={`${BTN_PRIMARY} min-h-[42px] px-4 py-2 text-xs sm:text-sm`}
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add Teacher
          </button>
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

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Left 2 cols: Teacher Directory + Staff Leave */}
        <div className="space-y-6 lg:col-span-2">
          <div className="flex flex-col gap-2.5 rounded-xl border border-[#D9E2EA] bg-[#F5F8FB] p-3.5 dark:border-[#333333] dark:bg-[#1A1A1A] sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#668DAC]" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search teacher by name, subject, department..."
                className="min-h-[40px] w-full rounded-lg border border-[#D9E2EA] bg-[#FFFFFF] py-2 pl-9 pr-3 text-sm dark:border-[#333333] dark:bg-[#222222]"
              />
            </div>
            <div className="sm:w-44">
              <EduSelect
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
                aria-label="Filter teachers by status"
              >
                <option value="all">All Statuses</option>
                <option value="active">Active Only</option>
                <option value="suspended">Suspended Only</option>
              </EduSelect>
            </div>
          </div>

          <div className="overflow-x-auto rounded-xl border border-[#D9E2EA] bg-[#FFFFFF] dark:border-[#333333] dark:bg-[#1A1A1A]">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#D9E2EA] bg-[#F5F8FB] text-xs font-semibold text-[#0E324D] dark:border-[#333333] dark:bg-[#222222] dark:text-[#B3CCE0]">
                <tr>
                  <th className="px-4 py-3">Teacher</th>
                  <th className="px-4 py-3">Department &amp; Subjects</th>
                  <th className="px-4 py-3">Batches</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Manage</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#D9E2EA] dark:divide-[#333333]">
                {teachers.map((t) => {
                  const batchCount = batches.filter(
                    (b) =>
                      b.teacherUid === t.uid ||
                      b.teacherName.toLowerCase() === t.displayName.toLowerCase()
                  ).length;
                  return (
                    <tr
                      key={t.uid}
                      className="transition-colors hover:bg-[#F5F8FB]/80 dark:hover:bg-[#222222]/80"
                    >
                      <td className="px-4 py-3.5">
                        <div className="font-semibold">{t.displayName}</div>
                        <div className="text-xs text-[#668DAC]">
                          {t.email}
                          {t.phone ? ` · ${t.phone}` : ''}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-xs text-[#0E324D] dark:text-[#B3CCE0]">
                        <div className="font-medium">{t.subjects || 'Subjects unassigned'}</div>
                        <div className="text-[#668DAC]">
                          {[t.department, t.qualification].filter(Boolean).join(' · ') || 'General'}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-xs tabular-nums font-medium">
                        {batchCount} batch{batchCount === 1 ? '' : 'es'}
                      </td>
                      <td className="px-4 py-3.5 text-xs capitalize">
                        <span
                          className={
                            t.status === 'active'
                              ? 'font-semibold text-[#3F6038] dark:text-[#B0C9AB]'
                              : 'font-semibold text-red-700 dark:text-red-400'
                          }
                        >
                          {t.status}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        <button
                          type="button"
                          onClick={() => openEditTeacher(t)}
                          className={`${BTN_SECONDARY} min-h-[36px] px-3 py-1 text-xs`}
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                          Edit
                        </button>
                      </td>
                    </tr>
                  );
                })}
                {teachers.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-4 py-10 text-center text-sm text-[#668DAC]">
                      No teachers added yet. Generate an invite request link to onboard your first teacher.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {/* Teacher Leave Requests */}
          <section className="rounded-xl border border-[#D9E2EA] bg-[#FFFFFF] p-5 dark:border-[#333333] dark:bg-[#1A1A1A]">
            <div className="flex items-center gap-2">
              <UserCheck className="h-4 w-4 text-[#204E72] dark:text-[#B3CCE0]" />
              <h2 className="text-sm font-bold">Teacher &amp; Staff Leave Requests</h2>
            </div>
            <div className="mt-3 space-y-2.5">
              {staffLeaves.map((lv) => (
                <div
                  key={lv.id}
                  className="flex flex-col justify-between gap-2 rounded-lg border border-[#D9E2EA] p-3.5 text-xs dark:border-[#333333] sm:flex-row sm:items-center"
                >
                  <div>
                    <p className="font-semibold">{lv.subjectName}</p>
                    <p className="text-[#668DAC]">
                      {lv.startDate} → {lv.endDate} · {lv.reason}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-medium capitalize text-[#0E324D] dark:text-[#B3CCE0]">
                      {lv.status}
                    </span>
                    {lv.status === 'pending' && (
                      <>
                        <button
                          type="button"
                          onClick={() => handleLeaveDecision(lv.id, 'approved')}
                          className={`${BTN_POSITIVE} px-2.5 py-1 text-xs`}
                        >
                          <CheckCircle2 className="h-3 w-3" />
                          Approve
                        </button>
                        <button
                          type="button"
                          onClick={() => handleLeaveDecision(lv.id, 'rejected')}
                          className={`${BTN_DANGER_SOLID} px-2.5 py-1 text-xs`}
                        >
                          <XCircle className="h-3 w-3" />
                          Reject
                        </button>
                      </>
                    )}
                  </div>
                </div>
              ))}
              {staffLeaves.length === 0 && (
                <p className="text-xs text-[#668DAC]">No teacher leave requests pending.</p>
              )}
            </div>
          </section>
        </div>

        {/* Right Col: Teacher Invite Request Link Generator */}
        <div className="space-y-4">
          <section className="rounded-xl border border-[#D9E2EA] bg-[#F5F8FB] p-5 dark:border-[#333333] dark:bg-[#1A1A1A]">
            <div className="flex items-center gap-2">
              <GraduationCap className="h-4 w-4 text-[#204E72] dark:text-[#B3CCE0]" />
              <h2 className="text-base font-bold">Teacher Invite Request Link</h2>
            </div>
            <p className="mt-1 text-xs text-[#0E324D] dark:text-[#B3CCE0]">
              Teachers can only sign up or join via an Admin-generated request link. Links are single-use and revocable.
            </p>

            <form onSubmit={handleGenerateInviteLink} className="mt-4 space-y-3">
              <div>
                <label htmlFor="t-inv-name" className="block text-xs font-medium">
                  Teacher Full Name *
                </label>
                <input
                  id="t-inv-name"
                  required
                  value={invName}
                  onChange={(e) => setInvName(e.target.value)}
                  placeholder="e.g. Neha Verma"
                  className="mt-1 w-full rounded-lg border border-[#D9E2EA] bg-[#FFFFFF] px-3 py-2 text-sm dark:border-[#333333] dark:bg-[#222222]"
                />
              </div>
              <div>
                <label htmlFor="t-inv-dept" className="block text-xs font-medium">
                  Department (Optional)
                </label>
                <input
                  id="t-inv-dept"
                  value={invDept}
                  onChange={(e) => setInvDept(e.target.value)}
                  placeholder="Science / Mathematics"
                  className="mt-1 w-full rounded-lg border border-[#D9E2EA] bg-[#FFFFFF] px-3 py-2 text-sm dark:border-[#333333] dark:bg-[#222222]"
                />
              </div>
              <div>
                <label htmlFor="t-inv-subj" className="block text-xs font-medium">
                  Assigned Subjects (Optional)
                </label>
                <input
                  id="t-inv-subj"
                  value={invSubjects}
                  onChange={(e) => setInvSubjects(e.target.value)}
                  placeholder="Organic Chemistry, Biology"
                  className="mt-1 w-full rounded-lg border border-[#D9E2EA] bg-[#FFFFFF] px-3 py-2 text-sm dark:border-[#333333] dark:bg-[#222222]"
                />
              </div>
              <button
                type="submit"
                disabled={creatingLink}
                className={`${BTN_PRIMARY} min-h-[42px] w-full px-4 py-2 text-xs`}
              >
                <Link2 className="h-4 w-4" />
                {creatingLink ? 'Generating Link...' : 'Generate Request Link'}
              </button>
            </form>

            {latestLink && (
              <div className="mt-4 rounded-lg border border-[#8BA685] bg-[#FFFFFF] p-3 text-xs dark:border-[#36582F] dark:bg-[#222222]">
                <p className="font-semibold text-[#3F6038] dark:text-[#B0C9AB]">
                  Link ready for {latestLink.intendedName}
                </p>
                <p className="mt-1 break-all font-code text-[11px] text-[#0E324D] dark:text-[#B3CCE0]">
                  {buildShareUrl(latestLink.id)}
                </p>
                <button
                  type="button"
                  onClick={() => copyText(latestLink.id)}
                  className={`${BTN_SECONDARY} mt-2.5 px-3 py-1.5 text-[11px]`}
                >
                  {copiedId === latestLink.id ? (
                    <>
                      <Check className="h-3 w-3 text-[#3F6038] dark:text-[#B0C9AB]" /> Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-3 w-3" /> Copy Invite URL
                    </>
                  )}
                </button>
              </div>
            )}
          </section>

          <section className="rounded-xl border border-[#D9E2EA] bg-[#FFFFFF] p-4 dark:border-[#333333] dark:bg-[#1A1A1A]">
            <h3 className="text-sm font-bold">Issued Teacher Links ({teacherInvites.length})</h3>
            <div className="mt-3 space-y-2.5">
              {teacherInvites.map((inv) => (
                <div
                  key={inv.id}
                  className="rounded-lg border border-[#D9E2EA] p-3 text-xs dark:border-[#333333]"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold">{inv.intendedName}</span>
                    <span
                      className={`font-code text-[11px] font-semibold uppercase ${
                        inv.status === 'active'
                          ? 'text-[#3F6038] dark:text-[#B0C9AB]'
                          : inv.status === 'claimed'
                          ? 'text-[#204E72] dark:text-[#B3CCE0]'
                          : 'text-[#668DAC]'
                      }`}
                    >
                      {inv.status}
                    </span>
                  </div>
                  <p className="mt-0.5 font-code text-[11px] text-[#668DAC]">{inv.id}</p>
                  {inv.status === 'active' && (
                    <div className="mt-2.5 flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => copyText(inv.id)}
                        className={`${BTN_SECONDARY} px-2.5 py-1 text-[11px]`}
                      >
                        {copiedId === inv.id ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                        {copiedId === inv.id ? 'Copied' : 'Copy Link'}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRevokeLink(inv.id)}
                        className={`${BTN_DANGER} px-2.5 py-1 text-[11px]`}
                      >
                        Revoke
                      </button>
                    </div>
                  )}
                </div>
              ))}
              {teacherInvites.length === 0 && (
                <p className="text-xs text-[#668DAC]">No teacher invite links generated yet.</p>
              )}
            </div>
          </section>
        </div>
      </div>

      {/* Edit Teacher Modal */}
      <AnimatePresence>
        {editingTeacher && (
          <motion.div
            role="dialog"
            aria-modal="true"
            onClick={(e) => {
              if (e.target === e.currentTarget) setEditingTeacher(null);
            }}
            {...MODAL_OVERLAY_MOTION}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-[2px]"
          >
            <motion.div
              {...MODAL_PANEL_MOTION}
              className="w-full max-w-md rounded-xl border border-[#D9E2EA] bg-[#FFFFFF] p-6 shadow-xl dark:border-[#333333] dark:bg-[#1A1A1A]"
            >
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold">Edit Teacher: {editingTeacher.displayName}</h2>
                <button
                  type="button"
                  onClick={() => setEditingTeacher(null)}
                  aria-label="Close"
                  className={BTN_ICON}
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <form onSubmit={handleSaveTeacher} className="mt-4 space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium">Department</label>
                    <input
                      value={tDept}
                      onChange={(e) => setTDept(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-[#D9E2EA] bg-[#FFFFFF] px-3 py-2 text-sm dark:border-[#333333] dark:bg-[#222222]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium">Qualification</label>
                    <input
                      value={tQual}
                      onChange={(e) => setTQual(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-[#D9E2EA] bg-[#FFFFFF] px-3 py-2 text-sm dark:border-[#333333] dark:bg-[#222222]"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium">Subjects Taught</label>
                  <input
                    value={tSubjects}
                    onChange={(e) => setTSubjects(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#D9E2EA] bg-[#FFFFFF] px-3 py-2 text-sm dark:border-[#333333] dark:bg-[#222222]"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium">Phone</label>
                    <input
                      value={tPhone}
                      onChange={(e) => setTPhone(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-[#D9E2EA] bg-[#FFFFFF] px-3 py-2 text-sm dark:border-[#333333] dark:bg-[#222222]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium">Status</label>
                    <EduSelect
                      containerClassName="mt-1"
                      value={tStatus}
                      onChange={(e) => setTStatus(e.target.value as 'active' | 'suspended')}
                    >
                      <option value="active">Active</option>
                      <option value="suspended">Suspended</option>
                    </EduSelect>
                  </div>
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setEditingTeacher(null)}
                    className={`${BTN_SECONDARY} px-4 py-2 text-xs`}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={savingTeacher}
                    className={`${BTN_PRIMARY} px-4 py-2 text-xs`}
                  >
                    {savingTeacher ? 'Saving...' : 'Save Teacher'}
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
