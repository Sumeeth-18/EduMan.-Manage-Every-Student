'use client';

import React, { useMemo, useState } from 'react';
import Image from 'next/image';
import { AnimatePresence, motion } from 'motion/react';
import {
  BarChart3,
  BookOpen,
  Building2,
  Calendar,
  CheckSquare,
  GraduationCap,
  IndianRupee,
  LayoutDashboard,
  LogOut,
  MessageSquare,
  Moon,
  Plus,
  Search,
  Settings,
  Sparkles,
  Sun,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { useEduMan } from '@/components/EduManProvider';
import { NavSection, UserRole } from '@/lib/types';
import { PWAInstallButton, OfflineIndicator } from '@/components/PWAControls';
import { createInstituteWorkspace } from '@/lib/eduman-service';
import { instituteInputSchema } from '@/lib/validation';
import { EduSelect } from '@/components/ui/EduSelect';
import { DeleteAccountModal } from '@/components/DeleteAccountModal';
import {
  BTN_DANGER,
  BTN_ICON,
  BTN_PRIMARY,
  BTN_SECONDARY,
  MODAL_OVERLAY_MOTION,
  MODAL_PANEL_MOTION,
} from '@/lib/ui';

interface NavItem {
  id: NavSection;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
  roles: UserRole[];
}

const ALL_NAV_ITEMS: NavItem[] = [
  {
    id: 'overview',
    label: 'Dashboard',
    shortLabel: 'Home',
    icon: LayoutDashboard,
    roles: ['owner', 'admin', 'manager', 'teacher', 'parent', 'accountant', 'receptionist'],
  },
  {
    id: 'teachers',
    label: 'Teachers',
    shortLabel: 'Teachers',
    icon: GraduationCap,
    roles: ['owner', 'admin'],
  },
  {
    id: 'students',
    label: 'Students & Staff',
    shortLabel: 'Students',
    icon: Users,
    roles: ['owner', 'admin', 'manager', 'teacher', 'parent', 'receptionist'],
  },
  {
    id: 'attendance',
    label: 'Attendance',
    shortLabel: 'Attend',
    icon: CheckSquare,
    roles: ['owner', 'admin', 'manager', 'teacher', 'parent'],
  },
  {
    id: 'fees',
    label: 'Fees & Receipts',
    shortLabel: 'Fees',
    icon: IndianRupee,
    roles: ['owner', 'admin', 'manager', 'accountant', 'parent'],
  },
  {
    id: 'academics',
    label: 'Homework & Exams',
    shortLabel: 'Academics',
    icon: BookOpen,
    roles: ['owner', 'admin', 'manager', 'teacher', 'parent'],
  },
  {
    id: 'schedule',
    label: 'Timetable & Calendar',
    shortLabel: 'Schedule',
    icon: Calendar,
    roles: ['owner', 'admin', 'manager', 'teacher', 'parent'],
  },
  {
    id: 'communication',
    label: 'Comms & SMS',
    shortLabel: 'Comms',
    icon: MessageSquare,
    roles: ['owner', 'admin', 'manager', 'teacher', 'parent', 'receptionist'],
  },
  {
    id: 'reports',
    label: 'Reports & Audit',
    shortLabel: 'Reports',
    icon: BarChart3,
    roles: ['owner', 'admin', 'manager', 'accountant', 'teacher'],
  },
  {
    id: 'ai',
    label: 'EduMan AI',
    shortLabel: 'AI',
    icon: Sparkles,
    roles: ['owner', 'admin', 'manager', 'teacher', 'accountant', 'receptionist', 'parent'],
  },
  {
    id: 'settings',
    label: 'Institute & Account',
    shortLabel: 'Settings',
    icon: Settings,
    roles: ['owner', 'admin', 'manager', 'teacher', 'parent', 'accountant', 'receptionist'],
  },
];

export function AppShell({
  activeSection,
  onSelectSection,
  globalSearch,
  onGlobalSearchChange,
  children,
}: {
  activeSection: NavSection;
  onSelectSection: (s: NavSection) => void;
  globalSearch: string;
  onGlobalSearchChange: (q: string) => void;
  children: React.ReactNode;
}) {
  const {
    user,
    profile,
    isGuest,
    guestRole,
    setGuestRole,
    memberships,
    activeInstituteId,
    activeRole,
    workspace,
    theme,
    toggleTheme,
    switchInstitute,
    signOut,
    refreshAll,
  } = useEduMan();

  const [showNewInstituteModal, setShowNewInstituteModal] = useState(false);
  const [showDeleteAccountModal, setShowDeleteAccountModal] = useState(false);
  const [newInstName, setNewInstName] = useState('');
  const [newInstBranch, setNewInstBranch] = useState('Branch 2');
  const [newInstSession, setNewInstSession] = useState('2026–27');
  const [instError, setInstError] = useState<string | null>(null);
  const [creatingInst, setCreatingInst] = useState(false);

  const visibleNav = useMemo(() => {
    const role = activeRole || 'parent';
    return ALL_NAV_ITEMS.filter((item) => item.roles.includes(role));
  }, [activeRole]);

  const mobileBottomNav = useMemo(() => {
    const primary = visibleNav.slice(0, 4);
    const settingsItem = visibleNav.find((i) => i.id === 'settings');
    if (settingsItem && !primary.some((p) => p.id === 'settings')) {
      return [...primary, settingsItem];
    }
    return primary;
  }, [visibleNav]);

  const activeInst = workspace?.institute;
  const canCreateAdditionalInstitute =
    !isGuest && (activeRole === 'owner' || activeRole === 'admin');

  const handleCreateAnotherInstitute = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || isGuest) return;
    setInstError(null);
    const parsed = instituteInputSchema.safeParse({
      name: newInstName,
      branchName: newInstBranch,
      sessionLabel: newInstSession,
    });
    if (!parsed.success) {
      setInstError('Please enter valid institute and branch details.');
      return;
    }
    setCreatingInst(true);
    try {
      await createInstituteWorkspace(user, parsed.data);
      await refreshAll();
      setShowNewInstituteModal(false);
      setNewInstName('');
    } catch (err) {
      setInstError(err instanceof Error ? err.message : 'Failed to create institute.');
    } finally {
      setCreatingInst(false);
    }
  };

  return (
    <div className="flex min-h-screen bg-[#FFFFFF] text-[#0A283F] dark:bg-[#111111] dark:text-[#F5F5F5]">
      {/* Desktop Persistent Sidebar */}
      <aside className="no-print hidden lg:flex lg:w-64 lg:flex-col lg:border-r lg:border-[#D9E2EA] lg:bg-[#F5F8FB] dark:lg:border-[#333333] dark:lg:bg-[#1A1A1A]">
        <div className="flex items-center gap-3 border-b border-[#D9E2EA] px-5 py-4 dark:border-[#333333]">
          <Image
            src="/eduman-book-symbol.png"
            alt="EduMan book symbol"
            width={36}
            height={36}
            className="h-9 w-9 shrink-0 rounded-lg border border-[#D9E2EA] bg-white p-0.5 object-contain dark:border-[#333333]"
            referrerPolicy="no-referrer"
          />
          <div className="min-w-0">
            <p className="font-brand text-lg leading-none text-[#0A283F] dark:text-[#F5F5F5]">
              EduMan.
            </p>
            <p className="mt-0.5 truncate text-[11px] font-medium text-[#3F6038] dark:text-[#B0C9AB]">
              Manage Every Student
            </p>
          </div>
        </div>

        {/* Institute Switcher */}
        <div className="border-b border-[#D9E2EA] p-3.5 dark:border-[#333333]">
          <label
            htmlFor="desktop-inst-switcher"
            className="flex items-center justify-between text-[11px] font-semibold text-[#0E324D] dark:text-[#B3CCE0]"
          >
            <span>Active Institute</span>
            {activeInst?.orgCode && (
              <span className="font-code text-[11px] text-[#204E72] dark:text-[#B3CCE0]">
                {activeInst.orgCode}
              </span>
            )}
          </label>
          <div className="mt-1.5 flex items-center gap-1.5">
            <EduSelect
              id="desktop-inst-switcher"
              size="sm"
              value={activeInstituteId || ''}
              disabled={isGuest}
              onChange={(e) => switchInstitute(e.target.value)}
            >
              {memberships.map((m) => (
                <option key={m.instituteId} value={m.instituteId}>
                  {m.instituteName} ({m.role})
                </option>
              ))}
            </EduSelect>
            {canCreateAdditionalInstitute && (
              <button
                type="button"
                onClick={() => setShowNewInstituteModal(true)}
                title="Create another institute workspace"
                aria-label="Create another institute workspace"
                className={`${BTN_SECONDARY} h-9 w-9 shrink-0 px-0`}
              >
                <Plus className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>

        <nav
          aria-label="Primary workspace navigation"
          className="flex-1 space-y-1 overflow-y-auto px-3 py-4"
        >
          {visibleNav.map((item) => {
            const Icon = item.icon;
            const active = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectSection(item.id)}
                aria-current={active ? 'page' : undefined}
                className={`flex min-h-[40px] w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm font-medium whitespace-nowrap transition-all duration-150 active:scale-[0.98] ${
                  active
                    ? 'bg-[#204E72] text-white shadow-sm hover:bg-[#113B5B] dark:bg-[#B3CCE0] dark:text-[#111111] dark:hover:bg-[#D7E8F5]'
                    : 'text-[#0E324D] hover:translate-x-0.5 hover:bg-[#FFFFFF] hover:text-[#0A283F] dark:text-[#B3CCE0] dark:hover:bg-[#262626] dark:hover:text-[#FFFFFF]'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="border-t border-[#D9E2EA] p-4 dark:border-[#333333]">
          <p className="truncate text-xs font-semibold text-[#0A283F] dark:text-[#F5F5F5]">
            {profile?.displayName || user?.displayName || 'EduMan User'}
          </p>
          <p className="truncate text-[11px] text-[#0E324D] dark:text-[#B3CCE0]">
            {isGuest ? 'Guest Sandbox' : user?.email} ·{' '}
            <span className="capitalize">{activeRole}</span>
          </p>
          <div className="mt-3 flex items-center gap-1.5">
            <button
              type="button"
              onClick={signOut}
              className={`${BTN_SECONDARY} min-h-[38px] flex-1 px-3 py-1.5 text-xs`}
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              {isGuest ? 'Exit Guest' : 'Sign Out'}
            </button>
            {!isGuest && (
              <button
                type="button"
                onClick={() => setShowDeleteAccountModal(true)}
                title="Delete account"
                aria-label="Delete account"
                className={`${BTN_DANGER} min-h-[38px] w-9 shrink-0 px-0`}
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col pb-20 lg:pb-0">
        {/* Sticky Top Bar */}
        <header className="no-print sticky top-0 z-30 flex h-14 items-center justify-between gap-4 border-b border-[#D9E2EA] bg-[#FFFFFF]/95 px-4 backdrop-blur-md dark:border-[#333333] dark:bg-[#111111]/95 lg:px-8">
          <div className="flex min-w-0 items-center gap-2.5 lg:hidden">
            <Image
              src="/eduman-book-symbol.png"
              alt="EduMan book symbol"
              width={28}
              height={28}
              className="h-7 w-7 shrink-0 rounded border border-[#D9E2EA] bg-white p-0.5 object-contain"
              referrerPolicy="no-referrer"
            />
            <span className="truncate text-sm font-bold text-[#0A283F] dark:text-[#F5F5F5]">
              {activeInst?.name || 'EduMan.'}
            </span>
          </div>

          {/* Search Bar */}
          <div className="relative hidden max-w-md flex-1 md:block">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#668DAC]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={globalSearch}
              onChange={(e) => onGlobalSearchChange(e.target.value)}
              aria-label="Search students, batches, fees, or announcements"
              placeholder="Search students, IDs, batches, fees..."
              className="w-full rounded-lg border border-[#D9E2EA] bg-[#F5F8FB] py-1.5 pl-9 pr-3 text-sm text-[#0A283F] transition-colors placeholder:text-[#668DAC] focus:border-[#204E72] focus:bg-[#FFFFFF] focus:outline-none dark:border-[#333333] dark:bg-[#1A1A1A] dark:text-[#F5F5F5] dark:placeholder:text-[#8DADC6] dark:focus:border-[#B3CCE0]"
            />
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <PWAInstallButton />
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} theme`}
              className={`${BTN_SECONDARY} min-h-[40px] min-w-[40px] px-0`}
            >
              {theme === 'light' ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={signOut}
              aria-label={isGuest ? 'Exit Guest Preview' : 'Sign Out'}
              className={`${BTN_SECONDARY} min-h-[40px] px-3 text-xs`}
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">{isGuest ? 'Exit Guest' : 'Sign Out'}</span>
            </button>
          </div>
        </header>

        {/* Guest Mode Role Preview Bar */}
        {isGuest && (
          <div className="no-print flex flex-wrap items-center justify-between gap-3 border-b border-[#8DADC6] bg-[#F5F8FB] px-4 py-2.5 text-xs dark:border-[#333333] dark:bg-[#1A1A1A] lg:px-8">
            <p className="text-[#0E324D] dark:text-[#B3CCE0]">
              <strong>Guest Preview Mode:</strong> Sample institute data is loaded locally for exploration.
            </p>
            <div className="flex items-center gap-2">
              <div className="w-44">
                <EduSelect
                  size="sm"
                  value={guestRole}
                  onChange={(e) => setGuestRole(e.target.value as UserRole)}
                  aria-label="Preview Guest Role"
                >
                  <option value="owner">Preview: Owner / Admin</option>
                  <option value="teacher">Preview: Teacher</option>
                  <option value="parent">Preview: Parent</option>
                </EduSelect>
              </div>
              <button
                type="button"
                onClick={signOut}
                className={`${BTN_PRIMARY} min-h-[38px] px-3.5 py-1.5 text-xs`}
              >
                Sign Up / Sign In
              </button>
            </div>
          </div>
        )}

        {/* Mobile Quick Section Strip */}
        <div className="no-print flex items-center gap-1.5 overflow-x-auto border-b border-[#D9E2EA] bg-[#F5F8FB] px-3 py-2 dark:border-[#333333] dark:bg-[#1A1A1A] lg:hidden">
          {visibleNav.map((item) => {
            const active = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectSection(item.id)}
                className={`min-h-[36px] shrink-0 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-medium transition-all duration-150 active:scale-[0.97] ${
                  active
                    ? 'bg-[#204E72] text-white shadow-sm hover:bg-[#113B5B] dark:bg-[#B3CCE0] dark:text-[#111111] dark:hover:bg-[#D7E8F5]'
                    : 'border border-[#D9E2EA] bg-[#FFFFFF] text-[#0E324D] hover:bg-[#EDF3F8] dark:border-[#3A3A3A] dark:bg-[#222222] dark:text-[#B3CCE0] dark:hover:bg-[#2E2E2E] dark:hover:text-[#FFFFFF]'
                }`}
              >
                {item.shortLabel}
              </button>
            );
          })}
        </div>

        <main className="mx-auto w-full max-w-6xl flex-1 p-5 md:p-8 lg:px-10 lg:py-8">
          {children}
        </main>
      </div>

      {/* Mobile Fixed Bottom Navigation Bar */}
      <nav
        aria-label="Mobile bottom navigation"
        className="no-print fixed bottom-0 left-0 right-0 z-40 border-t border-[#D9E2EA] bg-[#FFFFFF]/95 backdrop-blur-md dark:border-[#333333] dark:bg-[#111111]/95 lg:hidden"
      >
        <div
          className="grid h-16 items-center"
          style={{
            gridTemplateColumns: `repeat(${mobileBottomNav.length}, minmax(0, 1fr))`,
          }}
        >
          {mobileBottomNav.map((item) => {
            const Icon = item.icon;
            const active = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectSection(item.id)}
                aria-current={active ? 'page' : undefined}
                className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 px-1 text-[11px] font-medium transition-colors active:scale-95 ${
                  active
                    ? 'text-[#204E72] dark:text-[#B3CCE0]'
                    : 'text-[#668DAC] hover:text-[#0A283F] dark:text-[#8DADC6] dark:hover:text-[#FFFFFF]'
                }`}
              >
                <Icon className="h-5 w-5" aria-hidden="true" />
                <span className="max-w-full truncate">{item.shortLabel}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Modal: Create Additional Institute Workspace */}
      <AnimatePresence>
        {showNewInstituteModal && (
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="new-inst-heading"
            onClick={(e) => {
              if (e.target === e.currentTarget) setShowNewInstituteModal(false);
            }}
            {...MODAL_OVERLAY_MOTION}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-[2px]"
          >
            <motion.div
              {...MODAL_PANEL_MOTION}
              className="w-full max-w-md rounded-xl border border-[#D9E2EA] bg-[#FFFFFF] p-6 shadow-xl dark:border-[#333333] dark:bg-[#1A1A1A]"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Building2 className="h-5 w-5 text-[#204E72] dark:text-[#B3CCE0]" />
                  <h2
                    id="new-inst-heading"
                    className="text-base font-bold text-[#0A283F] dark:text-[#F5F5F5]"
                  >
                    New Institute Workspace
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setShowNewInstituteModal(false)}
                  aria-label="Close modal"
                  className={BTN_ICON}
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <p className="mt-1 text-xs text-[#0E324D] dark:text-[#B3CCE0]">
                Each workspace has its own isolated students, fees, staff, and generated organisation
                code.
              </p>
              {instError && (
                <p className="mt-3 rounded-lg bg-red-50 p-2.5 text-xs text-red-800 dark:bg-red-950/40 dark:text-red-300">
                  {instError}
                </p>
              )}
              <form onSubmit={handleCreateAnotherInstitute} className="mt-4 space-y-3">
                <div>
                  <label htmlFor="modal-inst-name" className="block text-xs font-medium">
                    Institute Name *
                  </label>
                  <input
                    id="modal-inst-name"
                    required
                    value={newInstName}
                    onChange={(e) => setNewInstName(e.target.value)}
                    placeholder="e.g. Horizon Scholars — North Branch"
                    className="mt-1 w-full rounded-lg border border-[#D9E2EA] bg-[#FFFFFF] px-3 py-2 text-sm dark:border-[#333333] dark:bg-[#222222]"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="modal-inst-branch" className="block text-xs font-medium">
                      Branch *
                    </label>
                    <input
                      id="modal-inst-branch"
                      required
                      value={newInstBranch}
                      onChange={(e) => setNewInstBranch(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-[#D9E2EA] bg-[#FFFFFF] px-3 py-2 text-sm dark:border-[#333333] dark:bg-[#222222]"
                    />
                  </div>
                  <div>
                    <label htmlFor="modal-inst-session" className="block text-xs font-medium">
                      Session *
                    </label>
                    <input
                      id="modal-inst-session"
                      required
                      value={newInstSession}
                      onChange={(e) => setNewInstSession(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-[#D9E2EA] bg-[#FFFFFF] px-3 py-2 text-sm dark:border-[#333333] dark:bg-[#222222]"
                    />
                  </div>
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowNewInstituteModal(false)}
                    className={`${BTN_SECONDARY} px-4 py-2 text-xs`}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={creatingInst}
                    className={`${BTN_PRIMARY} px-4 py-2 text-xs`}
                  >
                    {creatingInst ? 'Creating...' : 'Create Workspace'}
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <DeleteAccountModal
        open={showDeleteAccountModal}
        onClose={() => setShowDeleteAccountModal(false)}
      />

      <OfflineIndicator />
    </div>
  );
}
