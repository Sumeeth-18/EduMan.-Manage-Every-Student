'use client';

import React, { useEffect, useState } from 'react';
import Image from 'next/image';
import { motion } from 'motion/react';
import {
  Building2,
  CheckCircle2,
  GraduationCap,
  KeyRound,
  Link2,
  LogOut,
  MailCheck,
  RefreshCw,
  Trash2,
  Users,
} from 'lucide-react';
import { useEduMan } from '@/components/EduManProvider';
import { StarterWebsite } from '@/components/StarterWebsite';
import { DeleteAccountModal } from '@/components/DeleteAccountModal';
import {
  acceptInstituteInvite,
  claimTeacherInviteLink,
  createInstituteWorkspace,
  joinInstituteAsParentByOrgCode,
  lookupTeacherInviteLink,
  PendingInviteItem,
} from '@/lib/eduman-service';
import { TeacherInviteLink } from '@/lib/types';
import { instituteInputSchema } from '@/lib/validation';
import { BTN_DANGER, BTN_POSITIVE, BTN_PRIMARY, BTN_SECONDARY } from '@/lib/ui';

export function AuthGate({ children }: { children: React.ReactNode }) {
  const {
    authReady,
    user,
    isGuest,
    memberships,
    pendingInvites,
    workspaceLoading,
    signupRoleIntent,
    setSignupRoleIntent,
    pendingTeacherToken,
    setPendingTeacherToken,
    resendVerification,
    reloadUser,
    signOut,
    refreshAll,
  } = useEduMan();

  const [name, setName] = useState('');
  const [branchName, setBranchName] = useState('Main Campus');
  const [sessionLabel, setSessionLabel] = useState('2026–27');
  const [phone, setPhone] = useState('');
  const [orgCodeInput, setOrgCodeInput] = useState('');
  const [tokenInput, setTokenInput] = useState(pendingTeacherToken || '');
  const [resolvedInvite, setResolvedInvite] = useState<TeacherInviteLink | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);

  useEffect(() => {
    let cancelled = false;
    if (!user || !user.emailVerified || !pendingTeacherToken) {
      return;
    }
    lookupTeacherInviteLink(pendingTeacherToken)
      .then((found) => {
        if (!cancelled && found) {
          setResolvedInvite(found);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [pendingTeacherToken, user]);

  if (!authReady) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#FFFFFF] p-6 dark:bg-[#111111]">
        <div className="flex flex-col items-center gap-4">
          <div className="h-10 w-10 animate-spin rounded-full border-2 border-[#D9E2EA] border-t-[#204E72] dark:border-[#333333] dark:border-t-[#B3CCE0]" />
          <p className="text-sm font-medium text-[#0E324D] dark:text-[#B3CCE0]">
            Initializing EduMan. workspace...
          </p>
        </div>
      </div>
    );
  }

  if (isGuest) {
    return <>{children}</>;
  }

  if (!user) {
    return <StarterWebsite />;
  }

  // Email verification gate for newly registered Email/Password accounts
  if (!user.emailVerified && !user.isAnonymous) {
    const handleCheckVerified = async () => {
      setFormError(null);
      setStatusMessage(null);
      setSubmitting(true);
      try {
        const verified = await reloadUser();
        if (!verified) {
          setFormError('Email is not verified yet. Open the verification link sent to your inbox first.');
        }
      } catch (err) {
        setFormError(err instanceof Error ? err.message : 'Unable to check verification status.');
      } finally {
        setSubmitting(false);
      }
    };

    const handleResend = async () => {
      setFormError(null);
      setStatusMessage(null);
      setSubmitting(true);
      try {
        await resendVerification();
        setStatusMessage(`Verification email re-sent to ${user.email}.`);
      } catch (err) {
        setFormError(err instanceof Error ? err.message : 'Could not resend verification email.');
      } finally {
        setSubmitting(false);
      }
    };

    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F5F8FB] p-4 dark:bg-[#111111]">
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
          className="w-full max-w-md rounded-xl border border-[#D9E2EA] bg-[#FFFFFF] p-6 shadow-sm dark:border-[#333333] dark:bg-[#1A1A1A]"
        >
          <div className="flex items-center gap-3">
            <Image
              src="/eduman-book-symbol.png"
              alt="EduMan symbol"
              width={40}
              height={40}
              className="h-10 w-10 rounded-lg border border-[#D9E2EA] bg-white p-0.5 object-contain"
              referrerPolicy="no-referrer"
            />
            <div>
              <h1 className="text-lg font-bold text-[#0A283F] dark:text-[#F5F5F5]">
                Verify Your Email Address
              </h1>
              <p className="text-xs text-[#668DAC]">{user.email}</p>
            </div>
          </div>

          <p className="mt-4 text-sm text-[#0E324D] dark:text-[#B3CCE0]">
            To protect student and institute records, email verification is required before creating
            an institute or joining as a teacher or parent.
          </p>

          {formError && (
            <div role="alert" className="mt-4 rounded-lg border border-red-300 bg-red-50 p-3 text-xs text-red-800 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
              {formError}
            </div>
          )}
          {statusMessage && (
            <div role="status" className="mt-4 rounded-lg border border-[#8BA685] bg-[#B0C9AB]/40 p-3 text-xs text-[#193D11] dark:border-[#36582F] dark:bg-[#193D11] dark:text-[#B0C9AB]">
              {statusMessage}
            </div>
          )}

          <div className="mt-5 space-y-2.5">
            <button
              type="button"
              disabled={submitting}
              onClick={handleCheckVerified}
              className={`${BTN_PRIMARY} min-h-[44px] w-full px-4 py-2 text-sm`}
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              I&apos;ve Verified — Continue
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={handleResend}
              className={`${BTN_SECONDARY} min-h-[42px] w-full px-4 py-2 text-xs`}
            >
              <MailCheck className="h-4 w-4" aria-hidden="true" />
              Resend Verification Email
            </button>
          </div>

          <div className="mt-5 flex items-center justify-between border-t border-[#D9E2EA] pt-4 dark:border-[#333333]">
            <button
              type="button"
              onClick={signOut}
              className={`${BTN_SECONDARY} min-h-[36px] px-3 py-1.5 text-xs`}
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign Out
            </button>
            <button
              type="button"
              onClick={() => setShowDeleteModal(true)}
              className={`${BTN_DANGER} min-h-[36px] px-3 py-1.5 text-xs`}
            >
              <Trash2 className="h-3.5 w-3.5" />
              Delete Account
            </button>
          </div>
        </motion.div>
        <DeleteAccountModal open={showDeleteModal} onClose={() => setShowDeleteModal(false)} />
      </div>
    );
  }

  // Verified user with no workspace yet: Role-aware onboarding (Admin / Teacher Invite Link / Parent OrgCode)
  if (memberships.length === 0) {
    const handleCreateInstitute = async (e: React.FormEvent) => {
      e.preventDefault();
      setFormError(null);
      const parsed = instituteInputSchema.safeParse({
        name,
        branchName,
        sessionLabel,
        phone,
      });
      if (!parsed.success) {
        setFormError(
          Object.values(parsed.error.flatten().fieldErrors).flat().join(' ') ||
            'Please check your institute details.'
        );
        return;
      }
      setSubmitting(true);
      try {
        await createInstituteWorkspace(user, parsed.data);
        await refreshAll();
      } catch (err) {
        setFormError(err instanceof Error ? err.message : 'Unable to create institute.');
      } finally {
        setSubmitting(false);
      }
    };

    const handleAcceptInvite = async (invite: PendingInviteItem) => {
      setSubmitting(true);
      setFormError(null);
      try {
        await acceptInstituteInvite(user, invite);
        await refreshAll();
      } catch (err) {
        setFormError(err instanceof Error ? err.message : 'Unable to accept invitation.');
      } finally {
        setSubmitting(false);
      }
    };

    const handleLookupTeacherLink = async (e: React.FormEvent) => {
      e.preventDefault();
      setFormError(null);
      setStatusMessage(null);
      setSubmitting(true);
      try {
        const found = await lookupTeacherInviteLink(tokenInput);
        if (!found) {
          setFormError('Teacher request link or token not found. Verify the link with your Admin.');
          setResolvedInvite(null);
          return;
        }
        setPendingTeacherToken(found.id);
        setResolvedInvite(found);
      } catch (err) {
        setFormError(err instanceof Error ? err.message : 'Could not verify teacher invite link.');
      } finally {
        setSubmitting(false);
      }
    };

    const handleClaimTeacherInvite = async () => {
      if (!resolvedInvite) return;
      setSubmitting(true);
      setFormError(null);
      try {
        await claimTeacherInviteLink(user, resolvedInvite);
        setPendingTeacherToken(null);
        await refreshAll();
      } catch (err) {
        setFormError(err instanceof Error ? err.message : 'Unable to claim teacher invite.');
      } finally {
        setSubmitting(false);
      }
    };

    const handleParentJoin = async (e: React.FormEvent) => {
      e.preventDefault();
      setFormError(null);
      setSubmitting(true);
      try {
        await joinInstituteAsParentByOrgCode(user, orgCodeInput);
        await refreshAll();
      } catch (err) {
        setFormError(err instanceof Error ? err.message : 'Unable to join institute as parent.');
      } finally {
        setSubmitting(false);
      }
    };

    return (
      <div className="min-h-screen bg-[#F5F8FB] p-4 dark:bg-[#111111] md:p-8">
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
          className="mx-auto max-w-3xl space-y-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#D9E2EA] bg-[#FFFFFF] px-6 py-4 dark:border-[#333333] dark:bg-[#1A1A1A]">
            <div className="flex items-center gap-3">
              <Image
                src="/eduman-book-symbol.png"
                alt="EduMan symbol"
                width={36}
                height={36}
                className="h-9 w-9 rounded-lg border border-[#D9E2EA] bg-white p-0.5 object-contain"
                referrerPolicy="no-referrer"
              />
              <div>
                <p className="font-brand text-lg text-[#0A283F] dark:text-[#F5F5F5]">EduMan.</p>
                <p className="text-xs text-[#0E324D] dark:text-[#B3CCE0]">
                  Signed in as {user.email}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowDeleteModal(true)}
                className={`${BTN_DANGER} min-h-[38px] px-3 py-1.5 text-xs`}
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                Delete Account
              </button>
              <button
                type="button"
                onClick={signOut}
                className={`${BTN_SECONDARY} min-h-[38px] px-3 py-1.5 text-xs`}
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                Sign Out
              </button>
            </div>
          </div>

          {/* Pending Email Invitations */}
          {pendingInvites.length > 0 && (
            <section className="rounded-xl border border-[#8DADC6] bg-[#FFFFFF] p-6 dark:border-[#333333] dark:bg-[#1A1A1A]">
              <h2 className="text-base font-bold text-[#0A283F] dark:text-[#F5F5F5]">
                Pending Institute Email Invitations
              </h2>
              <div className="mt-3 space-y-3">
                {pendingInvites.map((inv) => (
                  <div
                    key={inv.instituteId}
                    className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-[#D9E2EA] bg-[#F5F8FB] p-4 dark:border-[#333333] dark:bg-[#222222]"
                  >
                    <div>
                      <p className="font-semibold">{inv.instituteName}</p>
                      <p className="mt-0.5 text-xs text-[#668DAC]">
                        <span className="font-code">{inv.orgCode}</span> · Role:{' '}
                        <span className="capitalize font-medium">{inv.role}</span>
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => handleAcceptInvite(inv)}
                      className={`${BTN_POSITIVE} min-h-[40px] px-4 py-2 text-xs`}
                    >
                      <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                      Accept &amp; Open
                    </button>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Onboarding Role Switcher */}
          <div className="grid gap-3 sm:grid-cols-3">
            {(
              [
                {
                  id: 'owner',
                  label: 'Admin / Owner',
                  desc: 'Create new institute',
                  icon: Building2,
                },
                {
                  id: 'teacher',
                  label: 'Teacher',
                  desc: 'Use invite request link',
                  icon: GraduationCap,
                },
                {
                  id: 'parent',
                  label: 'Parent',
                  desc: 'Join with Org Code',
                  icon: Users,
                },
              ] as const
            ).map((opt) => {
              const Icon = opt.icon;
              const active = signupRoleIntent === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    setSignupRoleIntent(opt.id);
                    setFormError(null);
                  }}
                  className={`flex items-center gap-3 rounded-xl border p-4 text-left transition-all duration-150 active:scale-[0.98] ${
                    active
                      ? 'border-[#204E72] bg-[#FFFFFF] ring-1 ring-[#204E72]/20 dark:border-[#B3CCE0] dark:bg-[#222222] dark:ring-[#B3CCE0]/30'
                      : 'border-[#D9E2EA] bg-[#FFFFFF]/70 hover:border-[#8DADC6] hover:bg-[#FFFFFF] dark:border-[#3A3A3A] dark:bg-[#1A1A1A] dark:hover:border-[#668DAC] dark:hover:bg-[#262626]'
                  }`}
                >
                  <Icon className="h-5 w-5 shrink-0 text-[#204E72] dark:text-[#B3CCE0]" />
                  <div>
                    <p className="text-xs font-bold text-[#0A283F] dark:text-[#F5F5F5]">
                      {opt.label}
                    </p>
                    <p className="text-[11px] text-[#668DAC]">{opt.desc}</p>
                  </div>
                </button>
              );
            })}
          </div>

          {formError && (
            <div role="alert" className="rounded-lg border border-red-300 bg-red-50 p-3 text-xs text-red-800 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
              {formError}
            </div>
          )}
          {statusMessage && (
            <div role="status" className="rounded-lg border border-[#8BA685] bg-[#B0C9AB]/40 p-3 text-xs text-[#193D11] dark:border-[#36582F] dark:bg-[#193D11] dark:text-[#B0C9AB]">
              {statusMessage}
            </div>
          )}

          {/* Onboarding 1: Owner / Admin Create Institute */}
          {signupRoleIntent === 'owner' && (
            <section className="rounded-xl border border-[#D9E2EA] bg-[#FFFFFF] p-6 dark:border-[#333333] dark:bg-[#1A1A1A]">
              <h1 className="text-lg font-bold text-[#0A283F] dark:text-[#F5F5F5]">
                Create Your Institute Workspace
              </h1>
              <p className="mt-1 text-xs text-[#0E324D] dark:text-[#B3CCE0]">
                Owners can manage multiple independent institutes and issue invite links for teachers.
              </p>

              <form onSubmit={handleCreateInstitute} className="mt-5 space-y-4">
                <div>
                  <label htmlFor="inst-name" className="block text-xs font-medium">
                    Institute / Coaching Centre Name *
                  </label>
                  <input
                    id="inst-name"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Horizon Scholars Academy"
                    className="mt-1.5 w-full rounded-lg border border-[#D9E2EA] bg-[#FFFFFF] px-3 py-2.5 text-sm focus:border-[#204E72] focus:outline-none dark:border-[#333333] dark:bg-[#222222]"
                  />
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="inst-branch" className="block text-xs font-medium">
                      Branch Name *
                    </label>
                    <input
                      id="inst-branch"
                      required
                      value={branchName}
                      onChange={(e) => setBranchName(e.target.value)}
                      className="mt-1.5 w-full rounded-lg border border-[#D9E2EA] bg-[#FFFFFF] px-3 py-2.5 text-sm focus:border-[#204E72] focus:outline-none dark:border-[#333333] dark:bg-[#222222]"
                    />
                  </div>
                  <div>
                    <label htmlFor="inst-session" className="block text-xs font-medium">
                      Academic Session *
                    </label>
                    <input
                      id="inst-session"
                      required
                      value={sessionLabel}
                      onChange={(e) => setSessionLabel(e.target.value)}
                      className="mt-1.5 w-full rounded-lg border border-[#D9E2EA] bg-[#FFFFFF] px-3 py-2.5 text-sm focus:border-[#204E72] focus:outline-none dark:border-[#333333] dark:bg-[#222222]"
                    />
                  </div>
                </div>
                <div>
                  <label htmlFor="inst-phone" className="block text-xs font-medium">
                    Contact Phone (Optional)
                  </label>
                  <input
                    id="inst-phone"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91 98XXXXXXXX"
                    className="mt-1.5 w-full rounded-lg border border-[#D9E2EA] bg-[#FFFFFF] px-3 py-2.5 text-sm focus:border-[#204E72] focus:outline-none dark:border-[#333333] dark:bg-[#222222]"
                  />
                </div>
                <button
                  type="submit"
                  disabled={submitting || workspaceLoading}
                  className={`${BTN_PRIMARY} min-h-[44px] px-6 py-2.5 text-sm`}
                >
                  {submitting ? 'Creating Workspace...' : 'Create Institute Workspace'}
                </button>
              </form>
            </section>
          )}

          {/* Onboarding 2: Teacher Request Link Claim */}
          {signupRoleIntent === 'teacher' && (
            <section className="rounded-xl border border-[#D9E2EA] bg-[#FFFFFF] p-6 dark:border-[#333333] dark:bg-[#1A1A1A]">
              <div className="flex items-center gap-2 text-[#204E72] dark:text-[#B3CCE0]">
                <Link2 className="h-5 w-5" aria-hidden="true" />
                <h1 className="text-lg font-bold text-[#0A283F] dark:text-[#F5F5F5]">
                  Join as Teacher via Invite Request Link
                </h1>
              </div>
              <p className="mt-1 text-xs text-[#0E324D] dark:text-[#B3CCE0]">
                Teachers cannot create standalone institutes. Paste the request link or token given
                by your institute Admin/Owner to verify and activate your teacher profile.
              </p>

              <form onSubmit={handleLookupTeacherLink} className="mt-4 flex flex-col gap-2 sm:flex-row">
                <input
                  required
                  value={tokenInput}
                  onChange={(e) => setTokenInput(e.target.value)}
                  placeholder="Paste invite link (?teacherInvite=TCH_...) or token"
                  className="flex-1 rounded-lg border border-[#D9E2EA] bg-[#FFFFFF] px-3 py-2 font-code text-xs focus:border-[#204E72] focus:outline-none dark:border-[#333333] dark:bg-[#222222]"
                />
                <button
                  type="submit"
                  disabled={submitting}
                  className={`${BTN_SECONDARY} min-h-[42px] px-4 py-2 text-xs`}
                >
                  Verify Link
                </button>
              </form>

              {resolvedInvite && (
                <div className="mt-4 rounded-lg border border-[#8BA685] bg-[#F5F8FB] p-4 dark:border-[#36582F] dark:bg-[#222222]">
                  <p className="text-xs font-semibold text-[#668DAC]">
                    <span className="font-code">{resolvedInvite.orgCode}</span> · Status:{' '}
                    <span className="uppercase">{resolvedInvite.status}</span>
                  </p>
                  <h2 className="mt-1 text-base font-bold">{resolvedInvite.instituteName}</h2>
                  <p className="mt-1 text-xs text-[#0E324D] dark:text-[#B3CCE0]">
                    Invited Teacher: <strong>{resolvedInvite.intendedName}</strong>
                    {resolvedInvite.department ? ` · ${resolvedInvite.department}` : ''}
                    {resolvedInvite.subjects ? ` · ${resolvedInvite.subjects}` : ''}
                  </p>
                  {resolvedInvite.status === 'active' ? (
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={handleClaimTeacherInvite}
                      className={`${BTN_POSITIVE} mt-3 min-h-[42px] px-5 py-2 text-xs`}
                    >
                      <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                      {submitting ? 'Joining...' : 'Accept Teacher Request & Enter Workspace'}
                    </button>
                  ) : (
                    <p className="mt-2 text-xs font-medium text-red-700 dark:text-red-400">
                      This request link is {resolvedInvite.status}. Ask your Admin for a new link.
                    </p>
                  )}
                </div>
              )}
            </section>
          )}

          {/* Onboarding 3: Parent Join via Organisation Code */}
          {signupRoleIntent === 'parent' && (
            <section className="rounded-xl border border-[#D9E2EA] bg-[#FFFFFF] p-6 dark:border-[#333333] dark:bg-[#1A1A1A]">
              <div className="flex items-center gap-2 text-[#204E72] dark:text-[#B3CCE0]">
                <KeyRound className="h-5 w-5" aria-hidden="true" />
                <h1 className="text-lg font-bold text-[#0A283F] dark:text-[#F5F5F5]">
                  Parent Portal Access via Organisation Code
                </h1>
              </div>
              <p className="mt-1 text-xs text-[#0E324D] dark:text-[#B3CCE0]">
                Enter the institute&apos;s Organisation Code (e.g. <span className="font-code">EDM-8K4P2M</span>).
                Students matching your verified email (<span className="font-medium">{user.email}</span>) appear automatically in read-only mode.
              </p>

              <form onSubmit={handleParentJoin} className="mt-4 flex flex-col gap-2 sm:flex-row">
                <input
                  required
                  value={orgCodeInput}
                  onChange={(e) => setOrgCodeInput(e.target.value.toUpperCase())}
                  placeholder="EDM-XXXXXX"
                  className="flex-1 rounded-lg border border-[#D9E2EA] bg-[#FFFFFF] px-3 py-2.5 font-code text-sm uppercase focus:border-[#204E72] focus:outline-none dark:border-[#333333] dark:bg-[#222222]"
                />
                <button
                  type="submit"
                  disabled={submitting}
                  className={`${BTN_PRIMARY} min-h-[44px] px-5 py-2 text-sm`}
                >
                  {submitting ? 'Joining...' : 'Join Institute as Parent'}
                </button>
              </form>
            </section>
          )}
        </motion.div>

        <DeleteAccountModal open={showDeleteModal} onClose={() => setShowDeleteModal(false)} />
      </div>
    );
  }

  return <>{children}</>;
}
