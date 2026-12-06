'use client';

import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Award,
  BookOpen,
  ExternalLink,
  FileText,
  Plus,
  Send,
  X,
} from 'lucide-react';
import { useEduMan } from '@/components/EduManProvider';
import { EduSelect } from '@/components/ui/EduSelect';
import {
  createExamItem,
  createHomeworkItem,
  createStudyMaterialItem,
  saveExamMarksAndPublish,
} from '@/lib/eduman-service';
import { Examination, StudyMaterial } from '@/lib/types';
import { safeExternalUrl } from '@/lib/validation';
import {
  BTN_ICON,
  BTN_POSITIVE,
  BTN_PRIMARY,
  BTN_SECONDARY,
  MODAL_OVERLAY_MOTION,
  MODAL_PANEL_MOTION,
} from '@/lib/ui';

export function AcademicsView() {
  const { user, activeRole, workspace, isGuest, refreshAll } = useEduMan();
  const role = activeRole || 'parent';
  const institute = workspace?.institute;
  const batches = useMemo(() => workspace?.batches ?? [], [workspace?.batches]);
  const students = useMemo(() => workspace?.students ?? [], [workspace?.students]);
  const homework = useMemo(() => workspace?.homework ?? [], [workspace?.homework]);
  const materials = useMemo(() => workspace?.studyMaterials ?? [], [workspace?.studyMaterials]);
  const exams = useMemo(() => workspace?.exams ?? [], [workspace?.exams]);
  const examMarks = useMemo(() => workspace?.examMarks ?? [], [workspace?.examMarks]);

  const canTeach = ['owner', 'admin', 'manager', 'teacher'].includes(role);
  const [tab, setTab] = useState<'homework' | 'materials' | 'exams'>('homework');
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; msg: string } | null>(null);

  // Homework Form
  const [hwBatchId, setHwBatchId] = useState('');
  const [hwSubject, setHwSubject] = useState('');
  const [hwTitle, setHwTitle] = useState('');
  const [hwDesc, setHwDesc] = useState('');
  const [hwDue, setHwDue] = useState(() => new Date().toISOString().slice(0, 10));
  const [savingHw, setSavingHw] = useState(false);

  // Study Material Form
  const [matBatchId, setMatBatchId] = useState('');
  const [matSubject, setMatSubject] = useState('');
  const [matTitle, setMatTitle] = useState('');
  const [matSummary, setMatSummary] = useState('');
  const [matUrl, setMatUrl] = useState('');
  const [matType, setMatType] = useState<StudyMaterial['fileType']>('pdf');
  const [savingMat, setSavingMat] = useState(false);

  // Exam Form
  const [exBatchId, setExBatchId] = useState('');
  const [exTitle, setExTitle] = useState('');
  const [exSubject, setExSubject] = useState('');
  const [exDate, setExDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [exMax, setExMax] = useState('100');
  const [exPass, setExPass] = useState('35');
  const [savingEx, setSavingEx] = useState(false);

  // Marks Modal
  const [gradingExam, setGradingExam] = useState<Examination | null>(null);
  const [markInputs, setMarkInputs] = useState<Record<string, { score: string; remarks: string }>>({});
  const [savingMarks, setSavingMarks] = useState(false);

  const effectiveHwBatchId = hwBatchId || batches[0]?.id || '';
  const effectiveMatBatchId = matBatchId || batches[0]?.id || '';
  const effectiveExBatchId = exBatchId || batches[0]?.id || '';

  const handleCreateHomework = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isGuest) {
      setFeedback({ type: 'err', msg: 'Guest preview is read-only. Sign up to publish homework.' });
      return;
    }
    if (!institute || !user) return;
    const batch = batches.find((b) => b.id === effectiveHwBatchId);
    if (!batch) return;
    setSavingHw(true);
    setFeedback(null);
    try {
      await createHomeworkItem(
        institute.id,
        { uid: user.uid, name: user.displayName || user.email || 'Teacher', role },
        {
          batch,
          subject: hwSubject || batch.subject,
          title: hwTitle,
          description: hwDesc,
          dueDate: hwDue,
        }
      );
      setHwTitle('');
      setHwDesc('');
      setFeedback({ type: 'ok', msg: 'Homework published for parent visibility.' });
      await refreshAll();
    } catch (err) {
      setFeedback({
        type: 'err',
        msg: err instanceof Error ? err.message : 'Unable to publish homework.',
      });
    } finally {
      setSavingHw(false);
    }
  };

  const handleCreateMaterial = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isGuest) {
      setFeedback({ type: 'err', msg: 'Guest preview is read-only. Sign up to add study materials.' });
      return;
    }
    if (!institute || !user) return;
    const batch = batches.find((b) => b.id === effectiveMatBatchId);
    if (!batch) return;
    if (matUrl.trim() && !safeExternalUrl(matUrl)) {
      setFeedback({ type: 'err', msg: 'Material URL must start with http:// or https://.' });
      return;
    }
    setSavingMat(true);
    setFeedback(null);
    try {
      await createStudyMaterialItem(
        institute.id,
        { uid: user.uid, name: user.displayName || user.email || 'Teacher', role },
        {
          batch,
          subject: matSubject || batch.subject,
          title: matTitle,
          summary: matSummary,
          resourceUrl: matUrl.trim() || undefined,
          fileType: matType,
        }
      );
      setMatTitle('');
      setMatSummary('');
      setMatUrl('');
      setFeedback({ type: 'ok', msg: 'Study material added.' });
      await refreshAll();
    } catch (err) {
      setFeedback({
        type: 'err',
        msg: err instanceof Error ? err.message : 'Unable to add study material.',
      });
    } finally {
      setSavingMat(false);
    }
  };

  const handleCreateExam = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isGuest) {
      setFeedback({ type: 'err', msg: 'Guest preview is read-only. Sign up to schedule exams.' });
      return;
    }
    if (!institute || !user) return;
    const batch = batches.find((b) => b.id === effectiveExBatchId);
    if (!batch) return;
    setSavingEx(true);
    setFeedback(null);
    try {
      await createExamItem(
        institute.id,
        { uid: user.uid, name: user.displayName || user.email || 'Teacher', role },
        {
          batch,
          title: exTitle,
          subject: exSubject || batch.subject,
          examDate: exDate,
          maxMarks: Number(exMax) || 100,
          passingMarks: Number(exPass) || 35,
        }
      );
      setExTitle('');
      setFeedback({ type: 'ok', msg: 'Examination created in draft mode.' });
      await refreshAll();
    } catch (err) {
      setFeedback({
        type: 'err',
        msg: err instanceof Error ? err.message : 'Unable to create exam.',
      });
    } finally {
      setSavingEx(false);
    }
  };

  const openGradingModal = (exam: Examination) => {
    setGradingExam(exam);
    const enrolled = students.filter((s) => s.batchIds.includes(exam.batchId));
    const initial: Record<string, { score: string; remarks: string }> = {};
    for (const st of enrolled) {
      const existing = examMarks.find((m) => m.examId === exam.id && m.studentId === st.id);
      initial[st.id] = {
        score: existing ? String(existing.marksObtained) : '0',
        remarks: existing?.remarks || '',
      };
    }
    setMarkInputs(initial);
  };

  const handleSaveMarks = async (publish: boolean) => {
    if (isGuest) {
      setFeedback({ type: 'err', msg: 'Guest preview is read-only for saving or publishing marks.' });
      setGradingExam(null);
      return;
    }
    if (!institute || !user || !gradingExam) return;
    const enrolled = students.filter((s) => s.batchIds.includes(gradingExam.batchId));
    setSavingMarks(true);
    setFeedback(null);
    try {
      await saveExamMarksAndPublish(
        institute.id,
        { uid: user.uid, name: user.displayName || user.email || 'Teacher', role },
        gradingExam,
        publish,
        enrolled.map((student) => ({
          student,
          marksObtained: Math.min(
            gradingExam.maxMarks,
            Math.max(0, Number(markInputs[student.id]?.score || 0))
          ),
          remarks: markInputs[student.id]?.remarks || undefined,
        }))
      );
      setGradingExam(null);
      setFeedback({
        type: 'ok',
        msg: publish
          ? `Results published for ${gradingExam.title}. Parents can now view linked marks.`
          : `Draft marks saved for ${gradingExam.title}.`,
      });
      await refreshAll();
    } catch (err) {
      setFeedback({
        type: 'err',
        msg: err instanceof Error ? err.message : 'Unable to save exam marks.',
      });
    } finally {
      setSavingMarks(false);
    }
  };

  if (!institute) return null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold text-[#0A283F] dark:text-[#F5F5F5]">
            Homework, Study Materials &amp; Examinations
          </h1>
          <p className="text-sm text-[#0E324D] dark:text-[#B3CCE0]">
            {role === 'parent'
              ? 'View assigned homework, study notes, and published examination results. Online homework submission is intentionally excluded.'
              : 'Publish batch homework and materials, enter examination marks, and explicitly publish results to parents.'}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setTab('homework')}
            className={`${tab === 'homework' ? BTN_PRIMARY : BTN_SECONDARY} min-h-[40px] px-3.5 py-2 text-xs`}
          >
            Homework ({homework.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('materials')}
            className={`${tab === 'materials' ? BTN_PRIMARY : BTN_SECONDARY} min-h-[40px] px-3.5 py-2 text-xs`}
          >
            Study Materials ({materials.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('exams')}
            className={`${tab === 'exams' ? BTN_PRIMARY : BTN_SECONDARY} min-h-[40px] px-3.5 py-2 text-xs`}
          >
            Exams &amp; Marks ({exams.length})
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

      <AnimatePresence mode="wait">
        {/* HOMEWORK */}
        {tab === 'homework' && (
          <motion.div
            key="homework"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.15 }}
            className="grid gap-6 lg:grid-cols-3"
          >
            <div className={`space-y-3 ${canTeach ? 'lg:col-span-2' : 'lg:col-span-3'}`}>
              {homework.map((hw) => (
                <div
                  key={hw.id}
                  className="rounded-xl border border-[#D9E2EA] bg-[#FFFFFF] p-4 dark:border-[#333333] dark:bg-[#1A1A1A]"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-xs font-semibold text-[#668DAC]">
                        {hw.batchName} · {hw.subject}
                      </p>
                      <h3 className="mt-0.5 text-base font-bold">{hw.title}</h3>
                    </div>
                    <span className="font-code text-xs font-medium text-[#204E72] dark:text-[#B3CCE0]">
                      Due {hw.dueDate}
                    </span>
                  </div>
                  <p className="mt-2 text-sm text-[#0E324D] dark:text-[#B3CCE0]">
                    {hw.description}
                  </p>
                  <p className="mt-2 text-xs text-[#668DAC]">Assigned by {hw.teacherName}</p>
                </div>
              ))}
              {homework.length === 0 && (
                <p className="rounded-xl border border-dashed border-[#D9E2EA] p-8 text-center text-sm text-[#668DAC] dark:border-[#333333]">
                  No homework items posted yet.
                </p>
              )}
            </div>

            {canTeach && (
              <form
                onSubmit={handleCreateHomework}
                className="space-y-3 rounded-xl border border-[#D9E2EA] bg-[#F5F8FB] p-5 dark:border-[#333333] dark:bg-[#1A1A1A]"
              >
                <div className="flex items-center gap-2">
                  <BookOpen className="h-4 w-4 text-[#204E72] dark:text-[#B3CCE0]" />
                  <h2 className="text-base font-bold">Publish Homework</h2>
                </div>
                <div>
                  <label className="block text-xs font-medium">Batch *</label>
                  <EduSelect
                    containerClassName="mt-1"
                    value={effectiveHwBatchId}
                    onChange={(e) => setHwBatchId(e.target.value)}
                  >
                    {batches.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </EduSelect>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-xs font-medium">Subject</label>
                    <input
                      value={hwSubject}
                      onChange={(e) => setHwSubject(e.target.value)}
                      placeholder="Mathematics"
                      className="mt-1 w-full rounded-lg border border-[#D9E2EA] bg-[#FFFFFF] px-3 py-2 text-sm dark:border-[#333333] dark:bg-[#222222]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium">Due Date *</label>
                    <input
                      type="date"
                      required
                      value={hwDue}
                      onChange={(e) => setHwDue(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-[#D9E2EA] bg-[#FFFFFF] px-3 py-2 text-sm dark:border-[#333333] dark:bg-[#222222]"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium">Title *</label>
                  <input
                    required
                    value={hwTitle}
                    onChange={(e) => setHwTitle(e.target.value)}
                    placeholder="Chapter 4 Worksheet"
                    className="mt-1 w-full rounded-lg border border-[#D9E2EA] bg-[#FFFFFF] px-3 py-2 text-sm dark:border-[#333333] dark:bg-[#222222]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium">Instructions *</label>
                  <textarea
                    required
                    rows={3}
                    value={hwDesc}
                    onChange={(e) => setHwDesc(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#D9E2EA] bg-[#FFFFFF] px-3 py-2 text-sm dark:border-[#333333] dark:bg-[#222222]"
                  />
                </div>
                <button
                  type="submit"
                  disabled={savingHw || batches.length === 0}
                  className={`${BTN_PRIMARY} min-h-[42px] w-full px-4 py-2 text-xs`}
                >
                  <Plus className="h-4 w-4" />
                  {savingHw ? 'Publishing...' : 'Publish Homework'}
                </button>
              </form>
            )}
          </motion.div>
        )}

        {/* STUDY MATERIALS */}
        {tab === 'materials' && (
          <motion.div
            key="materials"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.15 }}
            className="grid gap-6 lg:grid-cols-3"
          >
            <div className={`space-y-3 ${canTeach ? 'lg:col-span-2' : 'lg:col-span-3'}`}>
              {materials.map((m) => {
                const safeUrl = safeExternalUrl(m.resourceUrl);
                return (
                  <div
                    key={m.id}
                    className="flex flex-col justify-between gap-3 rounded-xl border border-[#D9E2EA] bg-[#FFFFFF] p-4 dark:border-[#333333] dark:bg-[#1A1A1A] sm:flex-row sm:items-center"
                  >
                    <div>
                      <p className="text-xs font-semibold text-[#668DAC]">
                        {m.batchName} · {m.subject} · {m.fileType.toUpperCase()}
                      </p>
                      <h3 className="mt-0.5 text-base font-bold">{m.title}</h3>
                      <p className="mt-1 text-xs text-[#0E324D] dark:text-[#B3CCE0]">
                        {m.summary}
                      </p>
                    </div>
                    {safeUrl && (
                      <a
                        href={safeUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={`${BTN_SECONDARY} shrink-0 px-3.5 py-2 text-xs`}
                      >
                        Open Resource <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    )}
                  </div>
                );
              })}
              {materials.length === 0 && (
                <p className="rounded-xl border border-dashed border-[#D9E2EA] p-8 text-center text-sm text-[#668DAC] dark:border-[#333333]">
                  No study materials uploaded yet.
                </p>
              )}
            </div>

            {canTeach && (
              <form
                onSubmit={handleCreateMaterial}
                className="space-y-3 rounded-xl border border-[#D9E2EA] bg-[#F5F8FB] p-5 dark:border-[#333333] dark:bg-[#1A1A1A]"
              >
                <div className="flex items-center gap-2">
                  <FileText className="h-4 w-4 text-[#204E72] dark:text-[#B3CCE0]" />
                  <h2 className="text-base font-bold">Add Study Material</h2>
                </div>
                <div>
                  <label className="block text-xs font-medium">Batch *</label>
                  <EduSelect
                    containerClassName="mt-1"
                    value={effectiveMatBatchId}
                    onChange={(e) => setMatBatchId(e.target.value)}
                  >
                    {batches.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </EduSelect>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-xs font-medium">Subject</label>
                    <input
                      value={matSubject}
                      onChange={(e) => setMatSubject(e.target.value)}
                      placeholder="Physics"
                      className="mt-1 w-full rounded-lg border border-[#D9E2EA] bg-[#FFFFFF] px-3 py-2 text-sm dark:border-[#333333] dark:bg-[#222222]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium">Type</label>
                    <EduSelect
                      containerClassName="mt-1"
                      value={matType}
                      onChange={(e) => setMatType(e.target.value as StudyMaterial['fileType'])}
                    >
                      <option value="pdf">PDF</option>
                      <option value="document">Document</option>
                      <option value="notes">Notes</option>
                      <option value="link">Link</option>
                    </EduSelect>
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium">Title *</label>
                  <input
                    required
                    value={matTitle}
                    onChange={(e) => setMatTitle(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#D9E2EA] bg-[#FFFFFF] px-3 py-2 text-sm dark:border-[#333333] dark:bg-[#222222]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium">Summary / Notes *</label>
                  <textarea
                    required
                    rows={2}
                    value={matSummary}
                    onChange={(e) => setMatSummary(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#D9E2EA] bg-[#FFFFFF] px-3 py-2 text-sm dark:border-[#333333] dark:bg-[#222222]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium">Document URL (https://...)</label>
                  <input
                    type="url"
                    value={matUrl}
                    onChange={(e) => setMatUrl(e.target.value)}
                    placeholder="https://drive.google.com/..."
                    className="mt-1 w-full rounded-lg border border-[#D9E2EA] bg-[#FFFFFF] px-3 py-2 text-sm dark:border-[#333333] dark:bg-[#222222]"
                  />
                </div>
                <button
                  type="submit"
                  disabled={savingMat || batches.length === 0}
                  className={`${BTN_PRIMARY} min-h-[42px] w-full px-4 py-2 text-xs`}
                >
                  <Plus className="h-4 w-4" />
                  {savingMat ? 'Saving...' : 'Save Material'}
                </button>
              </form>
            )}
          </motion.div>
        )}

        {/* EXAMS & RESULTS */}
        {tab === 'exams' && (
          <motion.div
            key="exams"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.15 }}
            className="space-y-6"
          >
            <div className="grid gap-6 lg:grid-cols-3">
              <div className={`space-y-3 ${canTeach ? 'lg:col-span-2' : 'lg:col-span-3'}`}>
                {exams.map((ex) => (
                  <div
                    key={ex.id}
                    className="flex flex-col justify-between gap-3 rounded-xl border border-[#D9E2EA] bg-[#FFFFFF] p-4 dark:border-[#333333] dark:bg-[#1A1A1A] sm:flex-row sm:items-center"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-semibold text-[#668DAC]">
                          {ex.batchName} · {ex.subject}
                        </span>
                        <span
                          className={`rounded px-2 py-0.5 text-[11px] font-semibold uppercase ${
                            ex.status === 'published'
                              ? 'bg-[#B0C9AB]/60 text-[#193D11] dark:bg-[#193D11] dark:text-[#B0C9AB]'
                              : 'bg-amber-100 text-amber-900 dark:bg-amber-950/50 dark:text-amber-200'
                          }`}
                        >
                          {ex.status}
                        </span>
                      </div>
                      <h3 className="mt-1 text-base font-bold">{ex.title}</h3>
                      <p className="text-xs text-[#668DAC]">
                        Date: {ex.examDate} · Max Marks: {ex.maxMarks} · Passing: {ex.passingMarks}
                      </p>
                    </div>
                    {canTeach && (
                      <button
                        type="button"
                        onClick={() => openGradingModal(ex)}
                        className={`${BTN_PRIMARY} min-h-[38px] shrink-0 px-3.5 py-1.5 text-xs`}
                      >
                        <Award className="h-4 w-4" />
                        Enter / Publish Marks
                      </button>
                    )}
                  </div>
                ))}
                {exams.length === 0 && (
                  <p className="rounded-xl border border-dashed border-[#D9E2EA] p-8 text-center text-sm text-[#668DAC] dark:border-[#333333]">
                    No examinations scheduled yet.
                  </p>
                )}
              </div>

              {canTeach && (
                <form
                  onSubmit={handleCreateExam}
                  className="space-y-3 rounded-xl border border-[#D9E2EA] bg-[#F5F8FB] p-5 dark:border-[#333333] dark:bg-[#1A1A1A]"
                >
                  <h2 className="text-base font-bold">Schedule Examination</h2>
                  <div>
                    <label className="block text-xs font-medium">Batch *</label>
                    <EduSelect
                      containerClassName="mt-1"
                      value={effectiveExBatchId}
                      onChange={(e) => setExBatchId(e.target.value)}
                    >
                      {batches.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.name}
                        </option>
                      ))}
                    </EduSelect>
                  </div>
                  <div>
                    <label className="block text-xs font-medium">Exam Title *</label>
                    <input
                      required
                      value={exTitle}
                      onChange={(e) => setExTitle(e.target.value)}
                      placeholder="Unit Test 1"
                      className="mt-1 w-full rounded-lg border border-[#D9E2EA] bg-[#FFFFFF] px-3 py-2 text-sm dark:border-[#333333] dark:bg-[#222222]"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-xs font-medium">Subject</label>
                      <input
                        value={exSubject}
                        onChange={(e) => setExSubject(e.target.value)}
                        placeholder="Mathematics"
                        className="mt-1 w-full rounded-lg border border-[#D9E2EA] bg-[#FFFFFF] px-3 py-2 text-sm dark:border-[#333333] dark:bg-[#222222]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium">Exam Date *</label>
                      <input
                        type="date"
                        required
                        value={exDate}
                        onChange={(e) => setExDate(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-[#D9E2EA] bg-[#FFFFFF] px-3 py-2 text-sm dark:border-[#333333] dark:bg-[#222222]"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-xs font-medium">Max Marks</label>
                      <input
                        type="number"
                        min={1}
                        value={exMax}
                        onChange={(e) => setExMax(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-[#D9E2EA] bg-[#FFFFFF] px-3 py-2 text-sm dark:border-[#333333] dark:bg-[#222222]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium">Passing Marks</label>
                      <input
                        type="number"
                        min={0}
                        value={exPass}
                        onChange={(e) => setExPass(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-[#D9E2EA] bg-[#FFFFFF] px-3 py-2 text-sm dark:border-[#333333] dark:bg-[#222222]"
                      />
                    </div>
                  </div>
                  <button
                    type="submit"
                    disabled={savingEx || batches.length === 0}
                    className={`${BTN_PRIMARY} min-h-[42px] w-full px-4 py-2 text-xs`}
                  >
                    Create Exam
                  </button>
                </form>
              )}
            </div>

            {/* Published Marks Table */}
            <section className="overflow-x-auto rounded-xl border border-[#D9E2EA] bg-[#FFFFFF] dark:border-[#333333] dark:bg-[#1A1A1A]">
              <div className="border-b border-[#D9E2EA] px-4 py-3 dark:border-[#333333]">
                <h2 className="text-sm font-bold">
                  {role === 'parent' ? 'Published Results for Your Children' : 'Recorded Exam Marks'}
                </h2>
              </div>
              <table className="w-full text-left text-sm">
                <thead className="border-b border-[#D9E2EA] bg-[#F5F8FB] text-xs font-semibold text-[#0E324D] dark:border-[#333333] dark:bg-[#222222] dark:text-[#B3CCE0]">
                  <tr>
                    <th className="px-4 py-2.5">Exam</th>
                    <th className="px-4 py-2.5">Student</th>
                    <th className="px-4 py-2.5">Score</th>
                    <th className="px-4 py-2.5">Grade</th>
                    <th className="px-4 py-2.5">Visibility</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#D9E2EA] dark:divide-[#333333]">
                  {examMarks.map((m) => (
                    <tr key={m.id}>
                      <td className="px-4 py-2.5 text-xs font-semibold">{m.examTitle}</td>
                      <td className="px-4 py-2.5 text-xs">
                        {m.studentName} ({m.studentCode})
                      </td>
                      <td className="px-4 py-2.5 font-code text-xs font-bold tabular-nums">
                        {m.marksObtained} / {m.maxMarks}
                      </td>
                      <td className="px-4 py-2.5 text-xs font-semibold">{m.grade}</td>
                      <td className="px-4 py-2.5 text-xs">
                        {m.published ? 'Published to Parent' : 'Draft Only'}
                      </td>
                    </tr>
                  ))}
                  {examMarks.length === 0 && (
                    <tr>
                      <td colSpan={5} className="px-4 py-6 text-center text-xs text-[#668DAC]">
                        No published examination marks available.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </section>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Grading Modal */}
      <AnimatePresence>
        {gradingExam && (
          <motion.div
            role="dialog"
            aria-modal="true"
            onClick={(e) => {
              if (e.target === e.currentTarget) setGradingExam(null);
            }}
            {...MODAL_OVERLAY_MOTION}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-[2px]"
          >
            <motion.div
              {...MODAL_PANEL_MOTION}
              className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-[#D9E2EA] bg-[#FFFFFF] p-6 shadow-xl dark:border-[#333333] dark:bg-[#1A1A1A]"
            >
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-base font-bold">
                    Enter Marks: {gradingExam.title} ({gradingExam.batchName})
                  </h2>
                  <p className="text-xs text-[#668DAC]">
                    Max Marks: {gradingExam.maxMarks} · Passing: {gradingExam.passingMarks}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setGradingExam(null)}
                  aria-label="Close"
                  className={BTN_ICON}
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="mt-4 space-y-2.5">
                {students
                  .filter((s) => s.batchIds.includes(gradingExam.batchId))
                  .map((st) => {
                    const row = markInputs[st.id] || { score: '0', remarks: '' };
                    return (
                      <div
                        key={st.id}
                        className="grid grid-cols-1 items-center gap-2 rounded-lg border border-[#D9E2EA] p-3 dark:border-[#333333] sm:grid-cols-12"
                      >
                        <div className="sm:col-span-5">
                          <p className="text-sm font-medium">{st.fullName}</p>
                          <p className="font-code text-xs text-[#668DAC]">{st.studentCode}</p>
                        </div>
                        <div className="sm:col-span-3">
                          <input
                            type="number"
                            min={0}
                            max={gradingExam.maxMarks}
                            value={row.score}
                            onChange={(e) =>
                              setMarkInputs((prev) => ({
                                ...prev,
                                [st.id]: { ...row, score: e.target.value },
                              }))
                            }
                            aria-label={`Marks for ${st.fullName}`}
                            className="w-full rounded-lg border border-[#D9E2EA] bg-[#FFFFFF] px-2.5 py-1.5 text-sm tabular-nums dark:border-[#333333] dark:bg-[#222222]"
                          />
                        </div>
                        <div className="sm:col-span-4">
                          <input
                            type="text"
                            value={row.remarks}
                            onChange={(e) =>
                              setMarkInputs((prev) => ({
                                ...prev,
                                [st.id]: { ...row, remarks: e.target.value },
                              }))
                            }
                            placeholder="Teacher remark"
                            className="w-full rounded-lg border border-[#D9E2EA] bg-[#FFFFFF] px-2.5 py-1.5 text-xs dark:border-[#333333] dark:bg-[#222222]"
                          />
                        </div>
                      </div>
                    );
                  })}
              </div>

              <div className="mt-5 flex flex-wrap justify-end gap-2">
                <button
                  type="button"
                  disabled={savingMarks}
                  onClick={() => handleSaveMarks(false)}
                  className={`${BTN_SECONDARY} px-4 py-2 text-xs`}
                >
                  Save as Draft
                </button>
                <button
                  type="button"
                  disabled={savingMarks}
                  onClick={() => handleSaveMarks(true)}
                  className={`${BTN_POSITIVE} px-4 py-2 text-xs`}
                >
                  <Send className="h-3.5 w-3.5" />
                  {savingMarks ? 'Publishing...' : 'Publish Results to Parents'}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
