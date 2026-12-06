'use client';

import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  CheckCircle2,
  IndianRupee,
  Plus,
  Printer,
  Receipt,
  X,
} from 'lucide-react';
import { useEduMan } from '@/components/EduManProvider';
import { EduSelect } from '@/components/ui/EduSelect';
import { createFeeLedger, recordExternalFeePayment } from '@/lib/eduman-service';
import { FeeLedger, FeePayment } from '@/lib/types';
import {
  feeLedgerInputSchema,
  feePaymentInputSchema,
  formatINR,
} from '@/lib/validation';
import {
  BTN_ICON,
  BTN_POSITIVE,
  BTN_PRIMARY,
  BTN_SECONDARY,
  MODAL_OVERLAY_MOTION,
  MODAL_PANEL_MOTION,
} from '@/lib/ui';

export function FeesView({ globalSearch }: { globalSearch: string }) {
  const { user, activeRole, workspace, isGuest, refreshAll } = useEduMan();
  const role = activeRole || 'parent';
  const institute = workspace?.institute;
  const students = useMemo(() => workspace?.students ?? [], [workspace?.students]);
  const feeLedgers = useMemo(() => workspace?.feeLedgers ?? [], [workspace?.feeLedgers]);
  const feePayments = useMemo(() => workspace?.feePayments ?? [], [workspace?.feePayments]);

  const canWriteFees = ['owner', 'admin', 'accountant'].includes(role);
  const today = new Date().toISOString().slice(0, 10);

  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; msg: string } | null>(null);

  // Create Ledger Modal
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [studentId, setStudentId] = useState('');
  const [title, setTitle] = useState('Monthly Tuition Fee');
  const [structureType, setStructureType] = useState<FeeLedger['structureType']>('batch');
  const [totalAmount, setTotalAmount] = useState('3500');
  const [discountAmount, setDiscountAmount] = useState('0');
  const [fineAmount, setFineAmount] = useState('0');
  const [dueDate, setDueDate] = useState(today);
  const [savingLedger, setSavingLedger] = useState(false);

  // Record Payment Modal
  const [payingLedger, setPayingLedger] = useState<FeeLedger | null>(null);
  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState<FeePayment['method']>('upi');
  const [payRef, setPayRef] = useState('');
  const [payDate, setPayDate] = useState(today);
  const [savingPay, setSavingPay] = useState(false);

  // Printable Receipt Modal
  const [selectedReceipt, setSelectedReceipt] = useState<FeePayment | null>(null);

  const summary = useMemo(() => {
    const totalBilled = feeLedgers.reduce(
      (acc, f) => acc + Math.max(0, f.totalAmount - f.discountAmount + f.fineAmount),
      0
    );
    const totalCollected = feeLedgers.reduce((acc, f) => acc + f.paidAmount, 0);
    const totalBalance = feeLedgers.reduce((acc, f) => acc + f.balanceAmount, 0);
    return { totalBilled, totalCollected, totalBalance };
  }, [feeLedgers]);

  const filteredLedgers = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    return feeLedgers.filter((f) => {
      if (statusFilter !== 'all' && f.status !== statusFilter) return false;
      if (!q) return true;
      return (
        f.studentName.toLowerCase().includes(q) ||
        f.studentCode.toLowerCase().includes(q) ||
        f.title.toLowerCase().includes(q)
      );
    });
  }, [feeLedgers, globalSearch, statusFilter]);

  const handleCreateLedger = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isGuest) {
      setFeedback({
        type: 'err',
        msg: 'Guest preview is read-only for fee records. Sign up as Admin/Owner to save fee ledgers.',
      });
      setShowCreateModal(false);
      return;
    }
    if (!institute || !user) return;
    const target = students.find((s) => s.id === (studentId || students[0]?.id));
    if (!target) {
      setFeedback({ type: 'err', msg: 'Please enroll a student before creating a fee ledger.' });
      return;
    }
    const parsed = feeLedgerInputSchema.safeParse({
      studentId: target.id,
      title,
      structureType,
      totalAmount: Number(totalAmount),
      discountAmount: Number(discountAmount) || 0,
      fineAmount: Number(fineAmount) || 0,
      dueDate,
    });
    if (!parsed.success) {
      setFeedback({
        type: 'err',
        msg: parsed.error.issues[0]?.message || 'Check fee structure values.',
      });
      return;
    }
    setSavingLedger(true);
    try {
      await createFeeLedger(
        institute.id,
        { uid: user.uid, name: user.displayName || user.email || 'Accountant', role },
        target,
        parsed.data
      );
      setShowCreateModal(false);
      setFeedback({ type: 'ok', msg: `Created fee ledger for ${target.fullName}.` });
      await refreshAll();
    } catch (err) {
      setFeedback({
        type: 'err',
        msg: err instanceof Error ? err.message : 'Unable to create fee ledger.',
      });
    } finally {
      setSavingLedger(false);
    }
  };

  const openPaymentModal = (ledger: FeeLedger) => {
    setPayingLedger(ledger);
    setPayAmount(String(ledger.balanceAmount));
    setPayMethod('upi');
    setPayRef('');
    setPayDate(today);
  };

  const handleRecordPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isGuest) {
      setFeedback({
        type: 'err',
        msg: 'Guest preview is read-only for external payment logging.',
      });
      setPayingLedger(null);
      return;
    }
    if (!institute || !user || !payingLedger) return;
    const parsed = feePaymentInputSchema.safeParse({
      feeId: payingLedger.id,
      amount: Number(payAmount),
      method: payMethod,
      referenceNote: payRef || undefined,
      paidDate: payDate,
    });
    if (!parsed.success) {
      setFeedback({
        type: 'err',
        msg: parsed.error.issues[0]?.message || 'Invalid payment details.',
      });
      return;
    }
    setSavingPay(true);
    try {
      const receiptNo = await recordExternalFeePayment(
        institute.id,
        { uid: user.uid, name: user.displayName || user.email || 'Accountant', role },
        payingLedger,
        parsed.data
      );
      setPayingLedger(null);
      setFeedback({
        type: 'ok',
        msg: `External payment recorded. Receipt ${receiptNo} generated.`,
      });
      await refreshAll();
    } catch (err) {
      setFeedback({
        type: 'err',
        msg: err instanceof Error ? err.message : 'Unable to record payment.',
      });
    } finally {
      setSavingPay(false);
    }
  };

  if (!institute) return null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold text-[#0A283F] dark:text-[#F5F5F5]">
            External Fee Records &amp; Receipts
          </h1>
          <p className="text-sm text-[#0E324D] dark:text-[#B3CCE0]">
            EduMan records cash, UPI, bank transfer, and cheque payments collected outside the app. No in-app payment gateway is included.
          </p>
        </div>

        {canWriteFees && (
          <button
            type="button"
            onClick={() => {
              if (!studentId && students[0]) setStudentId(students[0].id);
              setShowCreateModal(true);
            }}
            className={`${BTN_PRIMARY} min-h-[42px] px-4 py-2 text-xs sm:text-sm`}
          >
            <Plus className="h-4 w-4" />
            Create Fee Ledger
          </button>
        )}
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

      {/* Totals Summary */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-[#D9E2EA] bg-[#FFFFFF] p-5 dark:border-[#333333] dark:bg-[#1A1A1A]">
          <p className="text-xs font-medium text-[#668DAC]">Net Fee Billed</p>
          <p className="mt-1.5 text-2xl font-bold tabular-nums">
            {formatINR(summary.totalBilled)}
          </p>
        </div>
        <div className="rounded-xl border border-[#D9E2EA] bg-[#FFFFFF] p-5 dark:border-[#333333] dark:bg-[#1A1A1A]">
          <p className="text-xs font-medium text-[#3F6038] dark:text-[#B0C9AB]">
            Externally Collected
          </p>
          <p className="mt-1.5 text-2xl font-bold tabular-nums text-[#3F6038] dark:text-[#B0C9AB]">
            {formatINR(summary.totalCollected)}
          </p>
        </div>
        <div className="rounded-xl border border-[#D9E2EA] bg-[#FFFFFF] p-5 dark:border-[#333333] dark:bg-[#1A1A1A]">
          <p className="text-xs font-medium text-[#668DAC]">Remaining Balance</p>
          <p className="mt-1.5 text-2xl font-bold tabular-nums">
            {formatINR(summary.totalBalance)}
          </p>
        </div>
      </div>

      {/* Filter & Ledgers Table */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold">Student Fee Ledgers</h2>
          <EduSelect
            size="sm"
            containerClassName="w-52 shrink-0"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter fee status"
          >
            <option value="all">All Statuses</option>
            <option value="pending">Pending</option>
            <option value="partial">Partial</option>
            <option value="overdue">Overdue</option>
            <option value="paid">Paid (Reminders Stopped)</option>
          </EduSelect>
        </div>

        <div className="overflow-x-auto rounded-xl border border-[#D9E2EA] bg-[#FFFFFF] dark:border-[#333333] dark:bg-[#1A1A1A]">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[#D9E2EA] bg-[#F5F8FB] text-xs font-semibold text-[#0E324D] dark:border-[#333333] dark:bg-[#222222] dark:text-[#B3CCE0]">
              <tr>
                <th className="px-4 py-3">Student</th>
                <th className="px-4 py-3">Fee Plan</th>
                <th className="px-4 py-3">Net / Paid / Balance</th>
                <th className="px-4 py-3">Due Date</th>
                <th className="px-4 py-3">Status &amp; Reminders</th>
                {canWriteFees && <th className="px-4 py-3 text-right">Action</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#D9E2EA] dark:divide-[#333333]">
              {filteredLedgers.map((f) => {
                const net = Math.max(0, f.totalAmount - f.discountAmount + f.fineAmount);
                return (
                  <tr
                    key={f.id}
                    className="transition-colors hover:bg-[#F5F8FB]/80 dark:hover:bg-[#222222]/80"
                  >
                    <td className="px-4 py-3">
                      <div className="font-medium">{f.studentName}</div>
                      <div className="font-code text-xs text-[#668DAC]">{f.studentCode}</div>
                    </td>
                    <td className="px-4 py-3 text-xs">
                      <div className="font-semibold">{f.title}</div>
                      <div className="capitalize text-[#668DAC]">
                        {f.structureType} · Discount {formatINR(f.discountAmount)}
                        {f.fineAmount > 0 ? ` · Fine ${formatINR(f.fineAmount)}` : ''}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs tabular-nums">
                      <div>Net: {formatINR(net)}</div>
                      <div className="text-[#3F6038] dark:text-[#B0C9AB]">
                        Paid: {formatINR(f.paidAmount)}
                      </div>
                      <div className="font-bold">Balance: {formatINR(f.balanceAmount)}</div>
                    </td>
                    <td className="px-4 py-3 font-code text-xs">{f.dueDate}</td>
                    <td className="px-4 py-3 text-xs">
                      {f.balanceAmount === 0 ? (
                        <span className="inline-flex items-center gap-1 rounded bg-[#B0C9AB]/60 px-2 py-0.5 font-semibold text-[#193D11] dark:bg-[#193D11] dark:text-[#B0C9AB]">
                          <CheckCircle2 className="h-3 w-3" /> Paid · Reminders stopped
                        </span>
                      ) : (
                        <span
                          className={`rounded px-2 py-0.5 font-semibold capitalize ${
                            f.status === 'overdue'
                              ? 'bg-red-100 text-red-800 dark:bg-red-950/60 dark:text-red-300'
                              : 'bg-amber-100 text-amber-900 dark:bg-amber-950/50 dark:text-amber-200'
                          }`}
                        >
                          {f.status}
                        </span>
                      )}
                    </td>
                    {canWriteFees && (
                      <td className="px-4 py-3 text-right">
                        {f.balanceAmount > 0 ? (
                          <button
                            type="button"
                            onClick={() => openPaymentModal(f)}
                            className={`${BTN_PRIMARY} min-h-[36px] px-3 py-1.5 text-xs`}
                          >
                            <IndianRupee className="h-3.5 w-3.5" />
                            Log Payment
                          </button>
                        ) : (
                          <span className="text-xs text-[#668DAC]">Settled</span>
                        )}
                      </td>
                    )}
                  </tr>
                );
              })}
              {filteredLedgers.length === 0 && (
                <tr>
                  <td
                    colSpan={canWriteFees ? 6 : 5}
                    className="px-4 py-8 text-center text-sm text-[#668DAC]"
                  >
                    No fee ledgers found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Payment Receipts History */}
      <section className="space-y-3">
        <h2 className="text-base font-bold">Payment History &amp; Downloadable Receipts</h2>
        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
          {feePayments.map((p) => (
            <div
              key={p.id}
              className="flex items-center justify-between rounded-xl border border-[#D9E2EA] bg-[#FFFFFF] p-4 dark:border-[#333333] dark:bg-[#1A1A1A]"
            >
              <div>
                <p className="font-code text-xs font-bold text-[#204E72] dark:text-[#B3CCE0]">
                  {p.receiptNo}
                </p>
                <p className="mt-0.5 text-sm font-semibold">{p.studentName}</p>
                <p className="text-xs text-[#668DAC]">
                  {formatINR(p.amount)} · {p.method.toUpperCase()} · {p.paidDate}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedReceipt(p)}
                className={`${BTN_SECONDARY} min-h-[36px] px-3 py-1.5 text-xs`}
              >
                <Receipt className="h-3.5 w-3.5" />
                Receipt
              </button>
            </div>
          ))}
          {feePayments.length === 0 && (
            <p className="col-span-full rounded-xl border border-dashed border-[#D9E2EA] p-6 text-center text-sm text-[#668DAC] dark:border-[#333333]">
              No external payment receipts recorded yet.
            </p>
          )}
        </div>
      </section>

      {/* Modal: Create Fee Ledger */}
      <AnimatePresence>
        {showCreateModal && (
          <motion.div
            role="dialog"
            aria-modal="true"
            onClick={(e) => {
              if (e.target === e.currentTarget) setShowCreateModal(false);
            }}
            {...MODAL_OVERLAY_MOTION}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-[2px]"
          >
            <motion.div
              {...MODAL_PANEL_MOTION}
              className="w-full max-w-md rounded-xl border border-[#D9E2EA] bg-[#FFFFFF] p-6 shadow-xl dark:border-[#333333] dark:bg-[#1A1A1A]"
            >
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold">Create Fee Ledger</h2>
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  aria-label="Close"
                  className={BTN_ICON}
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <form onSubmit={handleCreateLedger} className="mt-4 space-y-3">
                <div>
                  <label className="block text-xs font-medium">Student *</label>
                  <EduSelect
                    containerClassName="mt-1"
                    value={studentId}
                    onChange={(e) => setStudentId(e.target.value)}
                  >
                    {students.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.fullName} ({s.studentCode})
                      </option>
                    ))}
                  </EduSelect>
                </div>
                <div>
                  <label className="block text-xs font-medium">Fee Title *</label>
                  <input
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#D9E2EA] bg-[#FFFFFF] px-3 py-2 text-sm dark:border-[#333333] dark:bg-[#222222]"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium">Structure Type</label>
                    <EduSelect
                      containerClassName="mt-1"
                      value={structureType}
                      onChange={(e) =>
                        setStructureType(e.target.value as FeeLedger['structureType'])
                      }
                    >
                      <option value="batch">Batch-wise</option>
                      <option value="course">Course-wise</option>
                      <option value="individual">Individual</option>
                      <option value="custom">Custom</option>
                    </EduSelect>
                  </div>
                  <div>
                    <label className="block text-xs font-medium">Due Date *</label>
                    <input
                      type="date"
                      required
                      value={dueDate}
                      onChange={(e) => setDueDate(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-[#D9E2EA] bg-[#FFFFFF] px-3 py-2 text-sm dark:border-[#333333] dark:bg-[#222222]"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="block text-xs font-medium">Total (INR)</label>
                    <input
                      type="number"
                      min={0}
                      required
                      value={totalAmount}
                      onChange={(e) => setTotalAmount(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-[#D9E2EA] bg-[#FFFFFF] px-2.5 py-2 text-sm dark:border-[#333333] dark:bg-[#222222]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium">Discount</label>
                    <input
                      type="number"
                      min={0}
                      value={discountAmount}
                      onChange={(e) => setDiscountAmount(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-[#D9E2EA] bg-[#FFFFFF] px-2.5 py-2 text-sm dark:border-[#333333] dark:bg-[#222222]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium">Fine</label>
                    <input
                      type="number"
                      min={0}
                      value={fineAmount}
                      onChange={(e) => setFineAmount(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-[#D9E2EA] bg-[#FFFFFF] px-2.5 py-2 text-sm dark:border-[#333333] dark:bg-[#222222]"
                    />
                  </div>
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowCreateModal(false)}
                    className={`${BTN_SECONDARY} px-4 py-2 text-xs`}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={savingLedger}
                    className={`${BTN_PRIMARY} px-4 py-2 text-xs`}
                  >
                    {savingLedger ? 'Saving...' : 'Save Fee Ledger'}
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Modal: Record External Payment */}
      <AnimatePresence>
        {payingLedger && (
          <motion.div
            role="dialog"
            aria-modal="true"
            onClick={(e) => {
              if (e.target === e.currentTarget) setPayingLedger(null);
            }}
            {...MODAL_OVERLAY_MOTION}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-[2px]"
          >
            <motion.div
              {...MODAL_PANEL_MOTION}
              className="w-full max-w-md rounded-xl border border-[#D9E2EA] bg-[#FFFFFF] p-6 shadow-xl dark:border-[#333333] dark:bg-[#1A1A1A]"
            >
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold">Record External Payment</h2>
                <button
                  type="button"
                  onClick={() => setPayingLedger(null)}
                  aria-label="Close"
                  className={BTN_ICON}
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <p className="mt-1 text-xs text-[#668DAC]">
                {payingLedger.studentName} · {payingLedger.title} · Remaining{' '}
                {formatINR(payingLedger.balanceAmount)}
              </p>
              <form onSubmit={handleRecordPayment} className="mt-4 space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium">Amount Received (INR) *</label>
                    <input
                      type="number"
                      min={1}
                      max={payingLedger.balanceAmount}
                      step="0.01"
                      required
                      value={payAmount}
                      onChange={(e) => setPayAmount(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-[#D9E2EA] bg-[#FFFFFF] px-3 py-2 text-sm dark:border-[#333333] dark:bg-[#222222]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium">External Method *</label>
                    <EduSelect
                      containerClassName="mt-1"
                      value={payMethod}
                      onChange={(e) => setPayMethod(e.target.value as FeePayment['method'])}
                    >
                      <option value="upi">UPI (External)</option>
                      <option value="cash">Cash</option>
                      <option value="bank_transfer">Bank Transfer</option>
                      <option value="cheque">Cheque</option>
                      <option value="other">Other</option>
                    </EduSelect>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium">Payment Date *</label>
                    <input
                      type="date"
                      required
                      value={payDate}
                      onChange={(e) => setPayDate(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-[#D9E2EA] bg-[#FFFFFF] px-3 py-2 text-sm dark:border-[#333333] dark:bg-[#222222]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium">Reference / UTR Note</label>
                    <input
                      value={payRef}
                      onChange={(e) => setPayRef(e.target.value)}
                      placeholder="UTR / Cashbook ref"
                      className="mt-1 w-full rounded-lg border border-[#D9E2EA] bg-[#FFFFFF] px-3 py-2 text-sm dark:border-[#333333] dark:bg-[#222222]"
                    />
                  </div>
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setPayingLedger(null)}
                    className={`${BTN_SECONDARY} px-4 py-2 text-xs`}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={savingPay}
                    className={`${BTN_POSITIVE} px-4 py-2 text-xs`}
                  >
                    {savingPay ? 'Recording...' : 'Record & Issue Receipt'}
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Printable Receipt Modal */}
      <AnimatePresence>
        {selectedReceipt && (
          <motion.div
            role="dialog"
            aria-modal="true"
            onClick={(e) => {
              if (e.target === e.currentTarget) setSelectedReceipt(null);
            }}
            {...MODAL_OVERLAY_MOTION}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-[2px]"
          >
            <motion.div
              {...MODAL_PANEL_MOTION}
              className="w-full max-w-md rounded-xl border border-[#D9E2EA] bg-[#FFFFFF] p-6 text-[#0A283F] shadow-xl dark:border-[#333333] dark:bg-[#1A1A1A] dark:text-[#F5F5F5]"
            >
              <div className="flex items-start justify-between border-b border-[#D9E2EA] pb-4 dark:border-[#333333]">
                <div>
                  <p className="font-brand text-lg">{institute.name}</p>
                  <p className="text-xs text-[#668DAC]">
                    Org Code: {institute.orgCode} · {institute.branchName}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedReceipt(null)}
                  aria-label="Close"
                  className={`no-print ${BTN_ICON}`}
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="my-4 space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-[#668DAC]">Receipt Number</span>
                  <span className="font-code font-bold">{selectedReceipt.receiptNo}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#668DAC]">Student</span>
                  <span className="font-semibold">{selectedReceipt.studentName}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#668DAC]">Amount Paid</span>
                  <span className="font-bold tabular-nums text-[#3F6038] dark:text-[#B0C9AB]">
                    {formatINR(selectedReceipt.amount)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#668DAC]">Payment Method</span>
                  <span className="uppercase">{selectedReceipt.method}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#668DAC]">Payment Date</span>
                  <span className="font-code">{selectedReceipt.paidDate}</span>
                </div>
                {selectedReceipt.referenceNote && (
                  <div className="flex justify-between">
                    <span className="text-[#668DAC]">Reference</span>
                    <span>{selectedReceipt.referenceNote}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span className="text-[#668DAC]">Recorded By</span>
                  <span>{selectedReceipt.collectedByName}</span>
                </div>
              </div>

              <div className="no-print flex justify-end gap-2 border-t border-[#D9E2EA] pt-4 dark:border-[#333333]">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className={`${BTN_PRIMARY} px-4 py-2 text-xs`}
                >
                  <Printer className="h-3.5 w-3.5" />
                  Print / Save PDF
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
