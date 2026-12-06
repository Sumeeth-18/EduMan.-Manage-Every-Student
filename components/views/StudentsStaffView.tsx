'use client';

import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Download,
  Edit3,
  Layers,
  Mail,
  Plus,
  Search,
  Upload,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { useEduMan } from '@/components/EduManProvider';
import { EduSelect } from '@/components/ui/EduSelect';
import {
  createBatch,
  createStudent,
  inviteMember,
  updateMemberDetails,
  updateStudent,
} from '@/lib/eduman-service';
import { Batch, InstituteMember, Student, UserRole } from '@/lib/types';
import { batchInputSchema, formatINR, studentInputSchema } from '@/lib/validation';
import {
  BTN_ICON,
  BTN_PRIMARY,
  BTN_SECONDARY,
  MODAL_OVERLAY_MOTION,
  MODAL_PANEL_MOTION,
} from '@/lib/ui';

const PAGE_SIZE = 10;

export function StudentsStaffView({ globalSearch }: { globalSearch: string }) {
  const { user, activeRole, workspace, isGuest, refreshAll } = useEduMan();
  const role = activeRole || 'parent';
  const institute = workspace?.institute;
  const students = useMemo(() => workspace?.students ?? [], [workspace?.students]);
  const batches = useMemo(() => workspace?.batches ?? [], [workspace?.batches]);
  const members = useMemo(() => workspace?.members ?? [], [workspace?.members]);
  const invites = useMemo(() => workspace?.invites ?? [], [workspace?.invites]);

  const canManageStudents = ['owner', 'admin', 'manager', 'receptionist'].includes(role);
  const canManageBatches = ['owner', 'admin', 'manager'].includes(role);
  const canManageStaff = ['owner', 'admin'].includes(role);

  const [tab, setTab] = useState<'students' | 'batches' | 'staff'>('students');
  const [search, setSearch] = useState('');
  const [batchFilter, setBatchFilter] = useState('all');
  const [sortBy, setSortBy] = useState<'name' | 'code'>('name');
  const [page, setPage] = useState(1);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; msg: string } | null>(null);

  // Student Modal
  const [showStudentModal, setShowStudentModal] = useState(false);
  const [editingStudent, setEditingStudent] = useState<Student | null>(null);
  const [stuName, setStuName] = useState('');
  const [stuParentName, setStuParentName] = useState('');
  const [stuParentEmail, setStuParentEmail] = useState('');
  const [stuParentPhone, setStuParentPhone] = useState('');
  const [stuNotes, setStuNotes] = useState('');
  const [stuBatchIds, setStuBatchIds] = useState<string[]>([]);
  const [stuStatus, setStuStatus] = useState<'active' | 'inactive'>('active');
  const [savingStudent, setSavingStudent] = useState(false);

  // Batch Modal
  const [showBatchModal, setShowBatchModal] = useState(false);
  const [bName, setBName] = useState('');
  const [bCourse, setBCourse] = useState('');
  const [bSubject, setBSubject] = useState('');
  const [bTeacher, setBTeacher] = useState(user?.displayName || '');
  const [bRoom, setBRoom] = useState('');
  const [bSchedule, setBSchedule] = useState('');
  const [bFee, setBFee] = useState('3000');
  const [savingBatch, setSavingBatch] = useState(false);

  // Invite Staff/Parent Form
  const [invEmail, setInvEmail] = useState('');
  const [invName, setInvName] = useState('');
  const [invRole, setInvRole] = useState<Exclude<UserRole, 'owner'>>('parent');
  const [inviting, setInviting] = useState(false);

  // Edit Member Modal
  const [editingMember, setEditingMember] = useState<InstituteMember | null>(null);
  const [memRole, setMemRole] = useState<UserRole>('teacher');
  const [memDept, setMemDept] = useState('');
  const [memQual, setMemQual] = useState('');
  const [memSubjects, setMemSubjects] = useState('');
  const [memPhone, setMemPhone] = useState('');
  const [memStatus, setMemStatus] = useState<'active' | 'suspended'>('active');
  const [savingMember, setSavingMember] = useState(false);

  const effectiveQuery = (search || globalSearch).trim().toLowerCase();

  const filteredStudents = useMemo(() => {
    return students
      .filter((s) => {
        if (batchFilter !== 'all' && !s.batchIds.includes(batchFilter)) return false;
        if (!effectiveQuery) return true;
        return (
          s.fullName.toLowerCase().includes(effectiveQuery) ||
          s.studentCode.toLowerCase().includes(effectiveQuery) ||
          s.parentName.toLowerCase().includes(effectiveQuery) ||
          s.parentEmail.toLowerCase().includes(effectiveQuery)
        );
      })
      .sort((a, b) =>
        sortBy === 'name'
          ? a.fullName.localeCompare(b.fullName)
          : a.studentCode.localeCompare(b.studentCode)
      );
  }, [batchFilter, effectiveQuery, sortBy, students]);

  const totalPages = Math.max(1, Math.ceil(filteredStudents.length / PAGE_SIZE));
  const pagedStudents = filteredStudents.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const openCreateStudent = () => {
    setEditingStudent(null);
    setStuName('');
    setStuParentName('');
    setStuParentEmail('');
    setStuParentPhone('');
    setStuNotes('');
    setStuBatchIds(batches[0] ? [batches[0].id] : []);
    setStuStatus('active');
    setShowStudentModal(true);
  };

  const openEditStudent = (s: Student) => {
    setEditingStudent(s);
    setStuName(s.fullName);
    setStuParentName(s.parentName);
    setStuParentEmail(s.parentEmail);
    setStuParentPhone(s.parentPhone);
    setStuNotes(s.customNotes || '');
    setStuBatchIds(s.batchIds);
    setStuStatus(s.status);
    setShowStudentModal(true);
  };

  const toggleBatchSelection = (batchId: string) => {
    setStuBatchIds((prev) =>
      prev.includes(batchId) ? prev.filter((id) => id !== batchId) : [...prev, batchId]
    );
  };

  const handleSaveStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isGuest) {
      setFeedback({ type: 'err', msg: 'Guest preview is read-only. Sign up to add or edit students.' });
      setShowStudentModal(false);
      return;
    }
    if (!institute || !user) return;
    setFeedback(null);
    const parsed = studentInputSchema.safeParse({
      fullName: stuName,
      parentName: stuParentName,
      parentEmail: stuParentEmail,
      parentPhone: stuParentPhone,
      customNotes: stuNotes || undefined,
      batchIds: stuBatchIds,
    });
    if (!parsed.success) {
      setFeedback({
        type: 'err',
        msg: parsed.error.issues[0]?.message || 'Check student fields.',
      });
      return;
    }

    const selectedBatchNames = batches
      .filter((b) => parsed.data.batchIds.includes(b.id))
      .map((b) => b.name);

    setSavingStudent(true);
    try {
      const actor = {
        uid: user.uid,
        name: user.displayName || user.email || 'Staff',
        role,
      };
      if (editingStudent) {
        await updateStudent(institute.id, editingStudent.id, actor, {
          ...parsed.data,
          batchNames: selectedBatchNames,
          status: stuStatus,
        });
        setFeedback({ type: 'ok', msg: `Updated ${parsed.data.fullName}.` });
      } else {
        await createStudent(institute.id, actor, {
          ...parsed.data,
          batchNames: selectedBatchNames,
        });
        setFeedback({ type: 'ok', msg: `Enrolled ${parsed.data.fullName}.` });
      }
      setShowStudentModal(false);
      await refreshAll();
    } catch (err) {
      setFeedback({
        type: 'err',
        msg: err instanceof Error ? err.message : 'Unable to save student.',
      });
    } finally {
      setSavingStudent(false);
    }
  };

  const handleSaveBatch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isGuest) {
      setFeedback({ type: 'err', msg: 'Guest preview is read-only. Sign up to create batches.' });
      setShowBatchModal(false);
      return;
    }
    if (!institute || !user) return;
    const parsed = batchInputSchema.safeParse({
      name: bName,
      courseName: bCourse,
      subject: bSubject,
      teacherName: bTeacher,
      room: bRoom || undefined,
      scheduleSummary: bSchedule || undefined,
      academicSession: institute.sessionLabel,
      defaultFeeAmount: Number(bFee) || 0,
    });
    if (!parsed.success) {
      setFeedback({
        type: 'err',
        msg: parsed.error.issues[0]?.message || 'Check batch details.',
      });
      return;
    }
    setSavingBatch(true);
    try {
      await createBatch(
        institute.id,
        { uid: user.uid, name: user.displayName || user.email || 'Admin', role },
        parsed.data
      );
      setShowBatchModal(false);
      setBName('');
      setBCourse('');
      setBSubject('');
      setBRoom('');
      setBSchedule('');
      setFeedback({ type: 'ok', msg: `Created batch ${parsed.data.name}.` });
      await refreshAll();
    } catch (err) {
      setFeedback({
        type: 'err',
        msg: err instanceof Error ? err.message : 'Unable to create batch.',
      });
    } finally {
      setSavingBatch(false);
    }
  };

  const handleInviteMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isGuest) {
      setFeedback({ type: 'err', msg: 'Guest preview is read-only. Sign up to invite staff or parents.' });
      return;
    }
    if (!institute || !user) return;
    setInviting(true);
    setFeedback(null);
    try {
      await inviteMember(
        institute,
        { uid: user.uid, name: user.displayName || user.email || 'Admin', role },
        { email: invEmail, displayName: invName, role: invRole }
      );
      setInvEmail('');
      setInvName('');
      setFeedback({
        type: 'ok',
        msg: `Invitation created for ${invEmail.toLowerCase()}. They can accept it after signing in with Google.`,
      });
      await refreshAll();
    } catch (err) {
      setFeedback({
        type: 'err',
        msg: err instanceof Error ? err.message : 'Unable to send invite.',
      });
    } finally {
      setInviting(false);
    }
  };

  const openEditMember = (m: InstituteMember) => {
    setEditingMember(m);
    setMemRole(m.role);
    setMemDept(m.department || '');
    setMemQual(m.qualification || '');
    setMemSubjects(m.subjects || '');
    setMemPhone(m.phone || '');
    setMemStatus(m.status);
  };

  const handleSaveMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isGuest) {
      setFeedback({ type: 'err', msg: 'Guest preview is read-only for updating staff roles.' });
      setEditingMember(null);
      return;
    }
    if (!institute || !user || !editingMember) return;
    setSavingMember(true);
    try {
      await updateMemberDetails(
        institute.id,
        editingMember.uid,
        { uid: user.uid, name: user.displayName || user.email || 'Admin', role },
        {
          role: memRole,
          department: memDept.trim() || undefined,
          qualification: memQual.trim() || undefined,
          subjects: memSubjects.trim() || undefined,
          phone: memPhone.trim() || undefined,
          status: memStatus,
        }
      );
      setEditingMember(null);
      setFeedback({ type: 'ok', msg: `Updated member ${editingMember.displayName}.` });
      await refreshAll();
    } catch (err) {
      setFeedback({
        type: 'err',
        msg: err instanceof Error ? err.message : 'Could not update member.',
      });
    } finally {
      setSavingMember(false);
    }
  };

  const downloadStudentsCsv = (templateOnly = false) => {
    const header = 'fullName,parentName,parentEmail,parentPhone,batchName,customNotes';
    const rows = templateOnly
      ? ['Aarav Verma,Sunita Verma,sunita.verma@example.com,+91 98111 22334,Class 10 — Morning Alpha,Scholarship']
      : filteredStudents.map(
          (s) =>
            `"${s.fullName.replace(/"/g, '""')}","${s.parentName.replace(/"/g, '""')}","${s.parentEmail}","${s.parentPhone}","${(s.batchNames[0] || '').replace(/"/g, '""')}","${(s.customNotes || '').replace(/"/g, '""')}"`
        );
    const blob = new Blob([[header, ...rows].join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = templateOnly
      ? 'eduman-student-import-template.csv'
      : `${institute?.orgCode || 'eduman'}-students.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportCsv = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (isGuest) {
      setFeedback({ type: 'err', msg: 'Guest preview is read-only for CSV student imports.' });
      e.target.value = '';
      return;
    }
    if (!file || !institute || !user) return;
    setFeedback(null);
    const text = await file.text();
    const lines = text
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length < 2) {
      setFeedback({ type: 'err', msg: 'CSV must include header row and at least one student row.' });
      return;
    }
    const actor = { uid: user.uid, name: user.displayName || user.email || 'Admin', role };
    let imported = 0;
    let skipped = 0;
    for (let i = 1; i < Math.min(lines.length, 51); i++) {
      const cols = lines[i].split(',').map((c) => c.replace(/^"|"$/g, '').trim());
      const [fullName, parentName, parentEmail, parentPhone, batchName, customNotes] = cols;
      const matchedBatch = batches.find(
        (b) => b.name.toLowerCase() === (batchName || '').toLowerCase()
      );
      const parsed = studentInputSchema.safeParse({
        fullName,
        parentName,
        parentEmail,
        parentPhone,
        customNotes: customNotes || undefined,
        batchIds: matchedBatch ? [matchedBatch.id] : [],
      });
      if (!parsed.success) {
        skipped++;
        continue;
      }
      await createStudent(institute.id, actor, {
        ...parsed.data,
        batchNames: matchedBatch ? [matchedBatch.name] : [],
      });
      imported++;
    }
    setFeedback({
      type: 'ok',
      msg: `CSV import finished: ${imported} enrolled, ${skipped} skipped due to validation.`,
    });
    e.target.value = '';
    await refreshAll();
  };

  if (!institute) return null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold text-[#0A283F] dark:text-[#F5F5F5]">
            {role === 'parent' ? 'Linked Students & Batches' : 'Students, Batches & Staff'}
          </h1>
          <p className="text-sm text-[#0E324D] dark:text-[#B3CCE0]">
            {role === 'parent'
              ? 'Students do not receive individual logins; parent accounts view linked profiles.'
              : 'Parent-linked student profiles, multi-batch enrollment, CSV import/export, and staff invitations.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setTab('students')}
            className={`${tab === 'students' ? BTN_PRIMARY : BTN_SECONDARY} min-h-[40px] px-3.5 py-2 text-xs`}
          >
            Students ({students.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('batches')}
            className={`${tab === 'batches' ? BTN_PRIMARY : BTN_SECONDARY} min-h-[40px] px-3.5 py-2 text-xs`}
          >
            Batches ({batches.length})
          </button>
          {role !== 'parent' && (
            <button
              type="button"
              onClick={() => setTab('staff')}
              className={`${tab === 'staff' ? BTN_PRIMARY : BTN_SECONDARY} min-h-[40px] px-3.5 py-2 text-xs`}
            >
              Staff &amp; Invites ({members.length})
            </button>
          )}
          {canManageStudents && (
            <button
              type="button"
              onClick={openCreateStudent}
              className={`${BTN_PRIMARY} min-h-[40px] px-4 py-2 text-xs`}
            >
              <UserPlus className="h-4 w-4" aria-hidden="true" />
              Add Student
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
        {/* TAB 1: STUDENTS */}
        {tab === 'students' && (
          <motion.div
            key="students"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.15 }}
            className="space-y-4"
          >
            <div className="flex flex-col gap-3 rounded-xl border border-[#D9E2EA] bg-[#F5F8FB] p-4 dark:border-[#333333] dark:bg-[#1A1A1A] md:flex-row md:items-center md:justify-between">
              <div className="flex flex-1 flex-wrap items-center gap-2.5">
                <div className="relative min-w-[200px] flex-1">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#668DAC]" />
                  <input
                    type="search"
                    value={search}
                    onChange={(e) => {
                      setSearch(e.target.value);
                      setPage(1);
                    }}
                    placeholder="Filter by student, ID, parent..."
                    className="w-full rounded-lg border border-[#D9E2EA] bg-[#FFFFFF] py-2 pl-9 pr-3 text-sm dark:border-[#333333] dark:bg-[#222222]"
                  />
                </div>
                <EduSelect
                  containerClassName="sm:w-44"
                  value={batchFilter}
                  onChange={(e) => {
                    setBatchFilter(e.target.value);
                    setPage(1);
                  }}
                  aria-label="Filter by batch"
                >
                  <option value="all">All Batches</option>
                  {batches.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </EduSelect>
                <EduSelect
                  containerClassName="sm:w-36"
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as 'name' | 'code')}
                  aria-label="Sort students"
                >
                  <option value="name">Sort: Name</option>
                  <option value="code">Sort: Student ID</option>
                </EduSelect>
              </div>

              {canManageStudents && (
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => downloadStudentsCsv(true)}
                    className={`${BTN_SECONDARY} min-h-[40px] px-3 py-2 text-xs`}
                  >
                    <Download className="h-3.5 w-3.5" />
                    Template
                  </button>
                  <label className={`${BTN_SECONDARY} min-h-[40px] cursor-pointer px-3 py-2 text-xs`}>
                    <Upload className="h-3.5 w-3.5" />
                    Import CSV
                    <input
                      type="file"
                      accept=".csv,text/csv"
                      onChange={handleImportCsv}
                      className="sr-only"
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => downloadStudentsCsv(false)}
                    className={`${BTN_SECONDARY} min-h-[40px] px-3 py-2 text-xs`}
                  >
                    <Download className="h-3.5 w-3.5" />
                    Export
                  </button>
                </div>
              )}
            </div>

            <div className="overflow-x-auto rounded-xl border border-[#D9E2EA] bg-[#FFFFFF] dark:border-[#333333] dark:bg-[#1A1A1A]">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-[#D9E2EA] bg-[#F5F8FB] text-xs font-semibold text-[#0E324D] dark:border-[#333333] dark:bg-[#222222] dark:text-[#B3CCE0]">
                  <tr>
                    <th className="px-4 py-3">Student ID</th>
                    <th className="px-4 py-3">Student Name</th>
                    <th className="px-4 py-3">Enrolled Batches</th>
                    <th className="px-4 py-3">Parent Account</th>
                    <th className="px-4 py-3">Status</th>
                    {canManageStudents && <th className="px-4 py-3 text-right">Actions</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#D9E2EA] dark:divide-[#333333]">
                  {pagedStudents.map((s) => (
                    <tr
                      key={s.id}
                      className="transition-colors hover:bg-[#F5F8FB]/80 dark:hover:bg-[#222222]/80"
                    >
                      <td className="px-4 py-3 font-code text-xs font-semibold text-[#204E72] dark:text-[#B3CCE0]">
                        {s.studentCode}
                      </td>
                      <td className="px-4 py-3 font-medium">
                        <div>{s.fullName}</div>
                        {s.customNotes && (
                          <div className="text-xs text-[#668DAC]">{s.customNotes}</div>
                        )}
                      </td>
                      <td className="px-4 py-3 text-xs">
                        {s.batchNames.length > 0 ? s.batchNames.join(', ') : 'Unassigned'}
                      </td>
                      <td className="px-4 py-3 text-xs">
                        <div className="font-medium">{s.parentName}</div>
                        <div className="text-[#668DAC]">
                          {s.parentEmail} · {s.parentPhone}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs">
                        <span
                          className={`inline-block rounded px-2 py-0.5 font-medium capitalize ${
                            s.status === 'active'
                              ? 'bg-[#B0C9AB]/60 text-[#193D11] dark:bg-[#193D11] dark:text-[#B0C9AB]'
                              : 'bg-zinc-200 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300'
                          }`}
                        >
                          {s.status}
                        </span>
                      </td>
                      {canManageStudents && (
                        <td className="px-4 py-3 text-right">
                          <button
                            type="button"
                            onClick={() => openEditStudent(s)}
                            className={`${BTN_SECONDARY} min-h-[36px] px-3 py-1 text-xs`}
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                            Edit
                          </button>
                        </td>
                      )}
                    </tr>
                  ))}
                  {pagedStudents.length === 0 && (
                    <tr>
                      <td
                        colSpan={canManageStudents ? 6 : 5}
                        className="px-4 py-10 text-center text-sm text-[#668DAC]"
                      >
                        No student records found matching your filter.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {totalPages > 1 && (
              <div className="flex items-center justify-between text-xs text-[#0E324D] dark:text-[#B3CCE0]">
                <span>
                  Page {page} of {totalPages} ({filteredStudents.length} students)
                </span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => p - 1)}
                    className={`${BTN_SECONDARY} px-3 py-1.5 text-xs`}
                  >
                    Previous
                  </button>
                  <button
                    type="button"
                    disabled={page >= totalPages}
                    onClick={() => setPage((p) => p + 1)}
                    className={`${BTN_SECONDARY} px-3 py-1.5 text-xs`}
                  >
                    Next
                  </button>
                </div>
              </div>
            )}
          </motion.div>
        )}

        {/* TAB 2: BATCHES */}
        {tab === 'batches' && (
          <motion.div
            key="batches"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.15 }}
            className="space-y-4"
          >
            {canManageBatches && (
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => setShowBatchModal(true)}
                  className={`${BTN_PRIMARY} min-h-[42px] px-4 py-2 text-xs sm:text-sm`}
                >
                  <Plus className="h-4 w-4" />
                  Create Batch / Course
                </button>
              </div>
            )}

            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {batches.map((b: Batch) => {
                const count = students.filter((s) => s.batchIds.includes(b.id)).length;
                return (
                  <div
                    key={b.id}
                    className="rounded-xl border border-[#D9E2EA] bg-[#FFFFFF] p-5 transition-colors hover:border-[#8DADC6] dark:border-[#333333] dark:bg-[#1A1A1A] dark:hover:border-[#668DAC]"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-xs font-semibold text-[#668DAC]">
                          {b.courseName} · {b.subject}
                        </p>
                        <h3 className="mt-1 text-base font-bold text-[#0A283F] dark:text-[#F5F5F5]">
                          {b.name}
                        </h3>
                      </div>
                      <Layers className="h-4 w-4 shrink-0 text-[#204E72] dark:text-[#B3CCE0]" />
                    </div>
                    <dl className="mt-3 space-y-1.5 text-xs text-[#0E324D] dark:text-[#B3CCE0]">
                      <div className="flex justify-between">
                        <dt>Teacher:</dt>
                        <dd className="font-medium">{b.teacherName}</dd>
                      </div>
                      <div className="flex justify-between">
                        <dt>Schedule:</dt>
                        <dd>{b.scheduleSummary || 'See Timetable'}</dd>
                      </div>
                      <div className="flex justify-between">
                        <dt>Enrolled:</dt>
                        <dd className="tabular-nums font-semibold">{count} students</dd>
                      </div>
                      <div className="flex justify-between">
                        <dt>Standard Fee:</dt>
                        <dd className="tabular-nums font-semibold">
                          {formatINR(b.defaultFeeAmount)}
                        </dd>
                      </div>
                    </dl>
                  </div>
                );
              })}
              {batches.length === 0 && (
                <p className="col-span-full rounded-xl border border-dashed border-[#D9E2EA] p-8 text-center text-sm text-[#668DAC] dark:border-[#333333]">
                  No batches created yet.
                </p>
              )}
            </div>
          </motion.div>
        )}

        {/* TAB 3: STAFF & INVITES */}
        {tab === 'staff' && role !== 'parent' && (
          <motion.div
            key="staff"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.15 }}
            className="grid gap-6 lg:grid-cols-3"
          >
            <div className="space-y-4 lg:col-span-2">
              <div className="overflow-x-auto rounded-xl border border-[#D9E2EA] bg-[#FFFFFF] dark:border-[#333333] dark:bg-[#1A1A1A]">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-[#D9E2EA] bg-[#F5F8FB] text-xs font-semibold text-[#0E324D] dark:border-[#333333] dark:bg-[#222222] dark:text-[#B3CCE0]">
                    <tr>
                      <th className="px-4 py-3">Member</th>
                      <th className="px-4 py-3">Role</th>
                      <th className="px-4 py-3">Subjects / Dept</th>
                      <th className="px-4 py-3">Status</th>
                      {canManageStaff && <th className="px-4 py-3 text-right">Manage</th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#D9E2EA] dark:divide-[#333333]">
                    {members.map((m) => (
                      <tr
                        key={m.uid}
                        className="transition-colors hover:bg-[#F5F8FB]/80 dark:hover:bg-[#222222]/80"
                      >
                        <td className="px-4 py-3">
                          <div className="font-medium">{m.displayName}</div>
                          <div className="text-xs text-[#668DAC]">{m.email}</div>
                        </td>
                        <td className="px-4 py-3 text-xs font-semibold capitalize">{m.role}</td>
                        <td className="px-4 py-3 text-xs text-[#0E324D] dark:text-[#B3CCE0]">
                          {m.subjects || m.department || m.qualification || '—'}
                        </td>
                        <td className="px-4 py-3 text-xs capitalize">{m.status}</td>
                        {canManageStaff && (
                          <td className="px-4 py-3 text-right">
                            <button
                              type="button"
                              onClick={() => openEditMember(m)}
                              className={`${BTN_SECONDARY} px-3 py-1 text-xs`}
                            >
                              Edit
                            </button>
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {canManageStaff && invites.length > 0 && (
                <div className="rounded-xl border border-[#D9E2EA] bg-[#FFFFFF] p-4 dark:border-[#333333] dark:bg-[#1A1A1A]">
                  <h3 className="text-sm font-bold">Sent Invitations</h3>
                  <ul className="mt-2 divide-y divide-[#D9E2EA] text-xs dark:divide-[#333333]">
                    {invites.map((inv) => (
                      <li key={inv.id} className="flex items-center justify-between py-2">
                        <div>
                          <span className="font-medium">{inv.displayName}</span> ({inv.email})
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="capitalize font-medium">{inv.role}</span>
                          <span className="rounded bg-[#F5F8FB] px-2 py-0.5 capitalize dark:bg-[#222222]">
                            {inv.status}
                          </span>
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            {canManageStaff && (
              <section className="rounded-xl border border-[#D9E2EA] bg-[#F5F8FB] p-5 dark:border-[#333333] dark:bg-[#1A1A1A]">
                <div className="flex items-center gap-2">
                  <Mail className="h-4 w-4 text-[#204E72] dark:text-[#B3CCE0]" />
                  <h2 className="text-base font-bold">Invite Staff or Parent</h2>
                </div>
                <p className="mt-1 text-xs text-[#0E324D] dark:text-[#B3CCE0]">
                  Invitations bind to the user&apos;s verified email. Teachers join via one-time request links in the Teachers section.
                </p>
                <form onSubmit={handleInviteMember} className="mt-4 space-y-3">
                  <div>
                    <label htmlFor="inv-name" className="block text-xs font-medium">
                      Full Name *
                    </label>
                    <input
                      id="inv-name"
                      required
                      value={invName}
                      onChange={(e) => setInvName(e.target.value)}
                      placeholder="e.g. Dr. Kavita Rao"
                      className="mt-1 w-full rounded-lg border border-[#D9E2EA] bg-[#FFFFFF] px-3 py-2 text-sm dark:border-[#333333] dark:bg-[#222222]"
                    />
                  </div>
                  <div>
                    <label htmlFor="inv-email" className="block text-xs font-medium">
                      Google Email *
                    </label>
                    <input
                      id="inv-email"
                      type="email"
                      required
                      value={invEmail}
                      onChange={(e) => setInvEmail(e.target.value)}
                      placeholder="teacher@institute.com"
                      className="mt-1 w-full rounded-lg border border-[#D9E2EA] bg-[#FFFFFF] px-3 py-2 text-sm dark:border-[#333333] dark:bg-[#222222]"
                    />
                  </div>
                  <div>
                    <label htmlFor="inv-role" className="block text-xs font-medium">
                      Role *
                    </label>
                    <EduSelect
                      id="inv-role"
                      containerClassName="mt-1"
                      value={invRole}
                      onChange={(e) => setInvRole(e.target.value as Exclude<UserRole, 'owner'>)}
                    >
                      <option value="parent">Parent (linked by email)</option>
                      <option value="admin">Admin</option>
                      <option value="manager">Manager</option>
                      <option value="accountant">Accountant</option>
                      <option value="receptionist">Receptionist</option>
                    </EduSelect>
                  </div>
                  <button
                    type="submit"
                    disabled={inviting}
                    className={`${BTN_PRIMARY} min-h-[42px] w-full px-4 py-2 text-sm`}
                  >
                    <Users className="h-4 w-4" />
                    {inviting ? 'Sending Invite...' : 'Send Workspace Invite'}
                  </button>
                </form>
              </section>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Student Modal */}
      <AnimatePresence>
        {showStudentModal && (
          <motion.div
            role="dialog"
            aria-modal="true"
            onClick={(e) => {
              if (e.target === e.currentTarget) setShowStudentModal(false);
            }}
            {...MODAL_OVERLAY_MOTION}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-[2px]"
          >
            <motion.div
              {...MODAL_PANEL_MOTION}
              className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-xl border border-[#D9E2EA] bg-[#FFFFFF] p-6 shadow-xl dark:border-[#333333] dark:bg-[#1A1A1A]"
            >
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold">
                  {editingStudent ? `Edit ${editingStudent.fullName}` : 'Enroll New Student'}
                </h2>
                <button
                  type="button"
                  onClick={() => setShowStudentModal(false)}
                  aria-label="Close"
                  className={BTN_ICON}
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <form onSubmit={handleSaveStudent} className="mt-4 space-y-3">
                <div>
                  <label className="block text-xs font-medium">Student Full Name *</label>
                  <input
                    required
                    value={stuName}
                    onChange={(e) => setStuName(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#D9E2EA] bg-[#FFFFFF] px-3 py-2 text-sm dark:border-[#333333] dark:bg-[#222222]"
                  />
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-medium">Parent / Guardian Name *</label>
                    <input
                      required
                      value={stuParentName}
                      onChange={(e) => setStuParentName(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-[#D9E2EA] bg-[#FFFFFF] px-3 py-2 text-sm dark:border-[#333333] dark:bg-[#222222]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium">Parent Phone *</label>
                    <input
                      required
                      value={stuParentPhone}
                      onChange={(e) => setStuParentPhone(e.target.value)}
                      placeholder="+91 98..."
                      className="mt-1 w-full rounded-lg border border-[#D9E2EA] bg-[#FFFFFF] px-3 py-2 text-sm dark:border-[#333333] dark:bg-[#222222]"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium">
                    Parent Account Email * (links parent portal access)
                  </label>
                  <input
                    type="email"
                    required
                    value={stuParentEmail}
                    onChange={(e) => setStuParentEmail(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#D9E2EA] bg-[#FFFFFF] px-3 py-2 text-sm dark:border-[#333333] dark:bg-[#222222]"
                  />
                </div>
                <div>
                  <span className="block text-xs font-medium">Assign Batches (multi-batch supported)</span>
                  <div className="mt-1.5 grid max-h-32 grid-cols-1 gap-1.5 overflow-y-auto rounded-lg border border-[#D9E2EA] p-2 dark:border-[#333333]">
                    {batches.map((b) => (
                      <label key={b.id} className="flex cursor-pointer items-center gap-2 text-xs">
                        <input
                          type="checkbox"
                          checked={stuBatchIds.includes(b.id)}
                          onChange={() => toggleBatchSelection(b.id)}
                        />
                        <span>
                          {b.name} ({b.subject})
                        </span>
                      </label>
                    ))}
                    {batches.length === 0 && (
                      <span className="text-xs text-[#668DAC]">Create a batch first.</span>
                    )}
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium">Custom Field / Notes</label>
                  <input
                    value={stuNotes}
                    onChange={(e) => setStuNotes(e.target.value)}
                    placeholder="Optional roll number, scholarship, or board note"
                    className="mt-1 w-full rounded-lg border border-[#D9E2EA] bg-[#FFFFFF] px-3 py-2 text-sm dark:border-[#333333] dark:bg-[#222222]"
                  />
                </div>
                {editingStudent && (
                  <div>
                    <label className="block text-xs font-medium">Enrollment Status</label>
                    <EduSelect
                      containerClassName="mt-1"
                      value={stuStatus}
                      onChange={(e) => setStuStatus(e.target.value as 'active' | 'inactive')}
                    >
                      <option value="active">Active</option>
                      <option value="inactive">Inactive</option>
                    </EduSelect>
                  </div>
                )}
                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowStudentModal(false)}
                    className={`${BTN_SECONDARY} px-4 py-2 text-xs`}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={savingStudent}
                    className={`${BTN_PRIMARY} px-4 py-2 text-xs`}
                  >
                    {savingStudent ? 'Saving...' : 'Save Student'}
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Batch Modal */}
      <AnimatePresence>
        {showBatchModal && (
          <motion.div
            role="dialog"
            aria-modal="true"
            onClick={(e) => {
              if (e.target === e.currentTarget) setShowBatchModal(false);
            }}
            {...MODAL_OVERLAY_MOTION}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-[2px]"
          >
            <motion.div
              {...MODAL_PANEL_MOTION}
              className="w-full max-w-md rounded-xl border border-[#D9E2EA] bg-[#FFFFFF] p-6 shadow-xl dark:border-[#333333] dark:bg-[#1A1A1A]"
            >
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold">Create Batch / Course</h2>
                <button
                  type="button"
                  onClick={() => setShowBatchModal(false)}
                  aria-label="Close"
                  className={BTN_ICON}
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <form onSubmit={handleSaveBatch} className="mt-4 space-y-3">
                <div>
                  <label className="block text-xs font-medium">Batch Name *</label>
                  <input
                    required
                    value={bName}
                    onChange={(e) => setBName(e.target.value)}
                    placeholder="e.g. Class 10 — Evening Beta"
                    className="mt-1 w-full rounded-lg border border-[#D9E2EA] bg-[#FFFFFF] px-3 py-2 text-sm dark:border-[#333333] dark:bg-[#222222]"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium">Course *</label>
                    <input
                      required
                      value={bCourse}
                      onChange={(e) => setBCourse(e.target.value)}
                      placeholder="CBSE / JEE"
                      className="mt-1 w-full rounded-lg border border-[#D9E2EA] bg-[#FFFFFF] px-3 py-2 text-sm dark:border-[#333333] dark:bg-[#222222]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium">Subject *</label>
                    <input
                      required
                      value={bSubject}
                      onChange={(e) => setBSubject(e.target.value)}
                      placeholder="Mathematics"
                      className="mt-1 w-full rounded-lg border border-[#D9E2EA] bg-[#FFFFFF] px-3 py-2 text-sm dark:border-[#333333] dark:bg-[#222222]"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium">Lead Teacher *</label>
                    <input
                      required
                      value={bTeacher}
                      onChange={(e) => setBTeacher(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-[#D9E2EA] bg-[#FFFFFF] px-3 py-2 text-sm dark:border-[#333333] dark:bg-[#222222]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium">Default Fee (INR)</label>
                    <input
                      type="number"
                      min={0}
                      value={bFee}
                      onChange={(e) => setBFee(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-[#D9E2EA] bg-[#FFFFFF] px-3 py-2 text-sm dark:border-[#333333] dark:bg-[#222222]"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium">Room</label>
                    <input
                      value={bRoom}
                      onChange={(e) => setBRoom(e.target.value)}
                      placeholder="Room 102"
                      className="mt-1 w-full rounded-lg border border-[#D9E2EA] bg-[#FFFFFF] px-3 py-2 text-sm dark:border-[#333333] dark:bg-[#222222]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium">Schedule Summary</label>
                    <input
                      value={bSchedule}
                      onChange={(e) => setBSchedule(e.target.value)}
                      placeholder="Mon/Wed 5 PM"
                      className="mt-1 w-full rounded-lg border border-[#D9E2EA] bg-[#FFFFFF] px-3 py-2 text-sm dark:border-[#333333] dark:bg-[#222222]"
                    />
                  </div>
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowBatchModal(false)}
                    className={`${BTN_SECONDARY} px-4 py-2 text-xs`}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={savingBatch}
                    className={`${BTN_PRIMARY} px-4 py-2 text-xs`}
                  >
                    {savingBatch ? 'Creating...' : 'Create Batch'}
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Edit Member Modal */}
      <AnimatePresence>
        {editingMember && (
          <motion.div
            role="dialog"
            aria-modal="true"
            onClick={(e) => {
              if (e.target === e.currentTarget) setEditingMember(null);
            }}
            {...MODAL_OVERLAY_MOTION}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-[2px]"
          >
            <motion.div
              {...MODAL_PANEL_MOTION}
              className="w-full max-w-md rounded-xl border border-[#D9E2EA] bg-[#FFFFFF] p-6 shadow-xl dark:border-[#333333] dark:bg-[#1A1A1A]"
            >
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold">Edit Member: {editingMember.displayName}</h2>
                <button
                  type="button"
                  onClick={() => setEditingMember(null)}
                  aria-label="Close"
                  className={BTN_ICON}
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <form onSubmit={handleSaveMember} className="mt-4 space-y-3">
                <div>
                  <label className="block text-xs font-medium">Role</label>
                  <EduSelect
                    containerClassName="mt-1"
                    value={memRole}
                    onChange={(e) => setMemRole(e.target.value as UserRole)}
                  >
                    <option value="owner">Owner</option>
                    <option value="admin">Admin</option>
                    <option value="manager">Manager</option>
                    <option value="teacher">Teacher</option>
                    <option value="accountant">Accountant</option>
                    <option value="receptionist">Receptionist</option>
                    <option value="parent">Parent</option>
                  </EduSelect>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium">Department</label>
                    <input
                      value={memDept}
                      onChange={(e) => setMemDept(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-[#D9E2EA] bg-[#FFFFFF] px-3 py-2 text-sm dark:border-[#333333] dark:bg-[#222222]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium">Qualification</label>
                    <input
                      value={memQual}
                      onChange={(e) => setMemQual(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-[#D9E2EA] bg-[#FFFFFF] px-3 py-2 text-sm dark:border-[#333333] dark:bg-[#222222]"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium">Subjects Taught</label>
                  <input
                    value={memSubjects}
                    onChange={(e) => setMemSubjects(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#D9E2EA] bg-[#FFFFFF] px-3 py-2 text-sm dark:border-[#333333] dark:bg-[#222222]"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium">Phone</label>
                    <input
                      value={memPhone}
                      onChange={(e) => setMemPhone(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-[#D9E2EA] bg-[#FFFFFF] px-3 py-2 text-sm dark:border-[#333333] dark:bg-[#222222]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium">Status</label>
                    <EduSelect
                      containerClassName="mt-1"
                      value={memStatus}
                      onChange={(e) => setMemStatus(e.target.value as 'active' | 'suspended')}
                    >
                      <option value="active">Active</option>
                      <option value="suspended">Suspended</option>
                    </EduSelect>
                  </div>
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setEditingMember(null)}
                    className={`${BTN_SECONDARY} px-4 py-2 text-xs`}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={savingMember}
                    className={`${BTN_PRIMARY} px-4 py-2 text-xs`}
                  >
                    {savingMember ? 'Saving...' : 'Save Changes'}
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
