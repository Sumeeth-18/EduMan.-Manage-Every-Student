'use client';

import React, { useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { EduManProvider, useEduMan } from '@/components/EduManProvider';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { AuthGate } from '@/components/AuthGate';
import { AppShell } from '@/components/AppShell';
import { OverviewView } from '@/components/views/OverviewView';
import { TeachersView } from '@/components/views/TeachersView';
import { StudentsStaffView } from '@/components/views/StudentsStaffView';
import { AttendanceView } from '@/components/views/AttendanceView';
import { FeesView } from '@/components/views/FeesView';
import { AcademicsView } from '@/components/views/AcademicsView';
import { ScheduleCommsView } from '@/components/views/ScheduleCommsView';
import { ReportsAiSettingsView } from '@/components/views/ReportsAiSettingsView';
import { NavSection, UserRole } from '@/lib/types';

const ROLE_SECTIONS: Record<UserRole, NavSection[]> = {
  owner: ['overview', 'teachers', 'students', 'attendance', 'fees', 'academics', 'schedule', 'communication', 'reports', 'ai', 'settings'],
  admin: ['overview', 'teachers', 'students', 'attendance', 'fees', 'academics', 'schedule', 'communication', 'reports', 'ai', 'settings'],
  manager: ['overview', 'students', 'attendance', 'fees', 'academics', 'schedule', 'communication', 'reports', 'ai', 'settings'],
  teacher: ['overview', 'students', 'attendance', 'academics', 'schedule', 'communication', 'reports', 'ai', 'settings'],
  parent: ['overview', 'students', 'attendance', 'fees', 'academics', 'schedule', 'communication', 'ai', 'settings'],
  accountant: ['overview', 'fees', 'reports', 'ai', 'settings'],
  receptionist: ['overview', 'students', 'communication', 'ai', 'settings'],
};

function WorkspaceContent() {
  const { workspaceLoading, workspace, activeRole } = useEduMan();
  const [activeSection, setActiveSection] = useState<NavSection>('overview');
  const [globalSearch, setGlobalSearch] = useState('');

  const resolvedSection: NavSection =
    activeRole && !ROLE_SECTIONS[activeRole].includes(activeSection)
      ? 'overview'
      : activeSection;

  if (workspaceLoading || !workspace?.institute) {
    return (
      <AppShell
        activeSection={resolvedSection}
        onSelectSection={setActiveSection}
        globalSearch={globalSearch}
        onGlobalSearchChange={setGlobalSearch}
      >
        <div className="space-y-6">
          <div className="h-24 animate-pulse rounded-xl bg-[#F5F8FB] dark:bg-[#1A1A1A]" />
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            <div className="h-28 animate-pulse rounded-xl bg-[#F5F8FB] dark:bg-[#1A1A1A]" />
            <div className="h-28 animate-pulse rounded-xl bg-[#F5F8FB] dark:bg-[#1A1A1A]" />
            <div className="h-28 animate-pulse rounded-xl bg-[#F5F8FB] dark:bg-[#1A1A1A]" />
            <div className="h-28 animate-pulse rounded-xl bg-[#F5F8FB] dark:bg-[#1A1A1A]" />
          </div>
          <div className="h-64 animate-pulse rounded-xl bg-[#F5F8FB] dark:bg-[#1A1A1A]" />
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell
      activeSection={resolvedSection}
      onSelectSection={setActiveSection}
      globalSearch={globalSearch}
      onGlobalSearchChange={setGlobalSearch}
    >
      <AnimatePresence mode="wait">
        <motion.div
          key={resolvedSection}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -4 }}
          transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
        >
          {resolvedSection === 'overview' && (
            <OverviewView onNavigate={setActiveSection} globalSearch={globalSearch} />
          )}
          {resolvedSection === 'teachers' && (
            <TeachersView globalSearch={globalSearch} />
          )}
          {resolvedSection === 'students' && (
            <StudentsStaffView globalSearch={globalSearch} />
          )}
          {resolvedSection === 'attendance' && <AttendanceView />}
          {resolvedSection === 'fees' && <FeesView globalSearch={globalSearch} />}
          {resolvedSection === 'academics' && <AcademicsView />}
          {resolvedSection === 'schedule' && <ScheduleCommsView mode="schedule" />}
          {resolvedSection === 'communication' && <ScheduleCommsView mode="communication" />}
          {resolvedSection === 'reports' && <ReportsAiSettingsView mode="reports" />}
          {resolvedSection === 'ai' && <ReportsAiSettingsView mode="ai" />}
          {resolvedSection === 'settings' && <ReportsAiSettingsView mode="settings" />}
        </motion.div>
      </AnimatePresence>
    </AppShell>
  );
}

export default function HomePage() {
  return (
    <ErrorBoundary>
      <MotionConfig reducedMotion="user">
        <EduManProvider>
          <AuthGate>
            <WorkspaceContent />
          </AuthGate>
        </EduManProvider>
      </MotionConfig>
    </ErrorBoundary>
  );
}
