'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import {
  createUserWithEmailAndPassword,
  deleteUser,
  EmailAuthProvider,
  onAuthStateChanged,
  reauthenticateWithCredential,
  reauthenticateWithPopup,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInAnonymously,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut as firebaseSignOut,
  updateProfile,
  User,
} from 'firebase/auth';
import {
  auth,
  googleProvider,
  SUPER_ADMIN_EMAIL,
  testFirestoreConnection,
} from '@/lib/firebase';
import {
  createGuestWorkspace,
  deleteUserAccountData,
  ensureUserProfile,
  extractTeacherInviteToken,
  InstituteWorkspaceData,
  listPendingInvitesForEmail,
  listUserMemberships,
  loadInstituteWorkspace,
  PendingInviteItem,
  setActiveInstitutePreference,
  updateThemePreference,
} from '@/lib/eduman-service';
import { UserMembership, UserProfile, UserRole } from '@/lib/types';

export type SignupRoleIntent = 'owner' | 'teacher' | 'parent';

interface EduManContextValue {
  authReady: boolean;
  user: User | null;
  profile: UserProfile | null;
  memberships: UserMembership[];
  pendingInvites: PendingInviteItem[];
  activeInstituteId: string | null;
  activeRole: UserRole | null;
  workspace: InstituteWorkspaceData | null;
  workspaceLoading: boolean;
  theme: 'light' | 'dark';
  isSuperAdmin: boolean;
  isGuest: boolean;
  guestRole: UserRole;
  authError: string | null;
  signupRoleIntent: SignupRoleIntent;
  pendingTeacherToken: string | null;
  setSignupRoleIntent: (role: SignupRoleIntent) => void;
  setPendingTeacherToken: (token: string | null) => void;
  clearAuthError: () => void;
  signInWithGoogle: () => Promise<void>;
  signUpWithEmail: (input: {
    email: string;
    password: string;
    displayName: string;
  }) => Promise<void>;
  signInWithEmail: (input: { email: string; password: string }) => Promise<void>;
  sendResetPassword: (email: string) => Promise<void>;
  resendVerification: () => Promise<void>;
  reloadUser: () => Promise<boolean>;
  continueAsGuest: (role?: UserRole) => Promise<void>;
  setGuestRole: (role: UserRole) => void;
  signOut: () => Promise<void>;
  deleteAccount: (password?: string) => Promise<{ requiresPasswordReauth?: boolean }>;
  toggleTheme: () => Promise<void>;
  switchInstitute: (instituteId: string) => Promise<void>;
  refreshAll: () => Promise<void>;
}

const EduManContext = createContext<EduManContextValue | null>(null);

const TEACHER_TOKEN_STORAGE_KEY = 'eduman_pending_teacher_token';

function formatAuthError(err: unknown): string {
  const code = (err as { code?: string })?.code || '';
  if (code === 'auth/operation-not-allowed' || code === 'auth/admin-restricted-operation') {
    return 'Email/Password sign-in is not enabled in Firebase Authentication yet. Enable it in Firebase Console → Authentication → Sign-in method, or use Google / Guest Preview.';
  }
  if (code === 'auth/email-already-in-use') {
    return 'An account with this email already exists. Switch to Sign In instead.';
  }
  if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
    return 'Invalid email or password. Check your credentials or reset your password.';
  }
  if (code === 'auth/weak-password') {
    return 'Password should be at least 6 characters.';
  }
  if (code === 'auth/popup-closed-by-user') {
    return 'Sign-in popup was closed before completing authentication.';
  }
  return err instanceof Error ? err.message : 'Authentication error. Please try again.';
}

export function EduManProvider({ children }: { children: React.ReactNode }) {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [memberships, setMemberships] = useState<UserMembership[]>([]);
  const [pendingInvites, setPendingInvites] = useState<PendingInviteItem[]>([]);
  const [activeInstituteId, setActiveInstituteId] = useState<string | null>(null);
  const [workspace, setWorkspace] = useState<InstituteWorkspaceData | null>(null);
  const [workspaceLoading, setWorkspaceLoading] = useState(false);
  const [theme, setTheme] = useState<'light' | 'dark'>('light');
  const [authError, setAuthError] = useState<string | null>(null);

  const [isGuest, setIsGuest] = useState(false);
  const [guestRole, setGuestRoleState] = useState<UserRole>('owner');
  const guestRoleRef = useRef<UserRole>('owner');

  const [pendingTeacherToken, setPendingTeacherTokenState] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    const urlParam = new URLSearchParams(window.location.search).get('teacherInvite');
    const extracted = urlParam ? extractTeacherInviteToken(urlParam) : null;
    if (extracted) {
      try {
        sessionStorage.setItem(TEACHER_TOKEN_STORAGE_KEY, extracted);
      } catch {
        // Ignore storage restrictions
      }
      return extracted;
    }
    try {
      return sessionStorage.getItem(TEACHER_TOKEN_STORAGE_KEY);
    } catch {
      return null;
    }
  });

  const [signupRoleIntent, setSignupRoleIntent] = useState<SignupRoleIntent>(() =>
    pendingTeacherToken ? 'teacher' : 'owner'
  );

  const setPendingTeacherToken = useCallback((token: string | null) => {
    const clean = token ? extractTeacherInviteToken(token) : null;
    setPendingTeacherTokenState(clean);
    if (typeof window !== 'undefined') {
      try {
        if (clean) {
          sessionStorage.setItem(TEACHER_TOKEN_STORAGE_KEY, clean);
        } else {
          sessionStorage.removeItem(TEACHER_TOKEN_STORAGE_KEY);
        }
      } catch {
        // Ignore storage restrictions
      }
    }
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [theme]);

  const applyGuestWorkspace = useCallback((role: UserRole) => {
    guestRoleRef.current = role;
    const demo = createGuestWorkspace(role);
    setGuestRoleState(role);
    setIsGuest(true);
    setMemberships(demo.memberships);
    setPendingInvites([]);
    setActiveInstituteId(demo.instituteId);
    setWorkspace(demo.workspace);
    setProfile({
      uid: 'guest_preview',
      email: role === 'parent' ? 'parent.demo@eduman.app' : 'guest.preview@eduman.app',
      displayName:
        role === 'parent'
          ? 'Rajesh Sharma (Guest)'
          : role === 'teacher'
          ? 'Dr. Kavita Rao (Guest)'
          : 'Ananya Deshmukh (Guest)',
      themePreference: 'light',
      activeInstituteId: demo.instituteId,
    });
  }, []);

  const loadAccountState = useCallback(
    async (firebaseUser: User) => {
      if (firebaseUser.isAnonymous) {
        applyGuestWorkspace(guestRoleRef.current);
        return;
      }
      if (!firebaseUser.emailVerified) {
        setIsGuest(false);
        setProfile(null);
        setMemberships([]);
        setPendingInvites([]);
        setActiveInstituteId(null);
        setWorkspace(null);
        return;
      }
      setIsGuest(false);
      setWorkspaceLoading(true);
      try {
        const [userProf, userMems, invites] = await Promise.all([
          ensureUserProfile(firebaseUser),
          listUserMemberships(firebaseUser.uid),
          firebaseUser.email
            ? listPendingInvitesForEmail(firebaseUser.email)
            : Promise.resolve([]),
        ]);
        setProfile(userProf);
        setTheme(userProf.themePreference);
        setMemberships(userMems);
        setPendingInvites(invites);

        const preferred =
          userMems.find((m) => m.instituteId === userProf.activeInstituteId) ||
          userMems[0] ||
          null;

        if (preferred && firebaseUser.email) {
          setActiveInstituteId(preferred.instituteId);
          const ws = await loadInstituteWorkspace(
            preferred.instituteId,
            preferred.role,
            firebaseUser.email
          );
          setWorkspace(ws);
        } else {
          setActiveInstituteId(null);
          setWorkspace(null);
        }
      } finally {
        setWorkspaceLoading(false);
      }
    },
    [applyGuestWorkspace]
  );

  useEffect(() => {
    testFirestoreConnection();
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    }
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      if (firebaseUser) {
        await loadAccountState(firebaseUser);
      } else {
        setIsGuest(false);
        setProfile(null);
        setMemberships([]);
        setPendingInvites([]);
        setActiveInstituteId(null);
        setWorkspace(null);
      }
      setAuthReady(true);
    });
    return unsubscribe;
  }, [loadAccountState]);

  const clearAuthError = useCallback(() => setAuthError(null), []);

  const signInWithGoogle = useCallback(async () => {
    setAuthError(null);
    try {
      setIsGuest(false);
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setAuthError(formatAuthError(err));
    }
  }, []);

  const signUpWithEmail = useCallback(
    async ({
      email,
      password,
      displayName,
    }: {
      email: string;
      password: string;
      displayName: string;
    }) => {
      setAuthError(null);
      try {
        setIsGuest(false);
        const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
        if (displayName.trim()) {
          await updateProfile(cred.user, { displayName: displayName.trim().slice(0, 120) });
        }
        await sendEmailVerification(cred.user);
      } catch (err) {
        const msg = formatAuthError(err);
        setAuthError(msg);
        throw new Error(msg);
      }
    },
    []
  );

  const signInWithEmail = useCallback(
    async ({ email, password }: { email: string; password: string }) => {
      setAuthError(null);
      try {
        setIsGuest(false);
        await signInWithEmailAndPassword(auth, email.trim(), password);
      } catch (err) {
        const msg = formatAuthError(err);
        setAuthError(msg);
        throw new Error(msg);
      }
    },
    []
  );

  const sendResetPassword = useCallback(async (email: string) => {
    setAuthError(null);
    try {
      await sendPasswordResetEmail(auth, email.trim());
    } catch (err) {
      const msg = formatAuthError(err);
      setAuthError(msg);
      throw new Error(msg);
    }
  }, []);

  const resendVerification = useCallback(async () => {
    setAuthError(null);
    if (!auth.currentUser) return;
    try {
      await sendEmailVerification(auth.currentUser);
    } catch (err) {
      const msg = formatAuthError(err);
      setAuthError(msg);
      throw new Error(msg);
    }
  }, []);

  const reloadUser = useCallback(async (): Promise<boolean> => {
    if (!auth.currentUser) return false;
    await auth.currentUser.reload();
    const refreshed = auth.currentUser;
    setUser(refreshed);
    if (refreshed.emailVerified) {
      await loadAccountState(refreshed);
      return true;
    }
    return false;
  }, [loadAccountState]);

  const continueAsGuest = useCallback(
    async (role?: UserRole) => {
      setAuthError(null);
      const targetRole = role || 'owner';
      guestRoleRef.current = targetRole;
      applyGuestWorkspace(targetRole);
      try {
        await signInAnonymously(auth);
      } catch {
        // Fallback smoothly to local in-session Guest Preview Sandbox if Anonymous provider is not yet enabled
      }
    },
    [applyGuestWorkspace]
  );

  const setGuestRole = useCallback(
    (role: UserRole) => {
      applyGuestWorkspace(role);
    },
    [applyGuestWorkspace]
  );

  const signOut = useCallback(async () => {
    setAuthError(null);
    setIsGuest(false);
    setProfile(null);
    setMemberships([]);
    setPendingInvites([]);
    setActiveInstituteId(null);
    setWorkspace(null);
    if (auth.currentUser) {
      await firebaseSignOut(auth);
    }
  }, []);

  const deleteAccount = useCallback(
    async (password?: string): Promise<{ requiresPasswordReauth?: boolean }> => {
      const current = auth.currentUser;
      if (!current) {
        await signOut();
        return {};
      }
      const isPasswordUser = current.providerData.some((p) => p.providerId === 'password');
      const isGoogleUser = current.providerData.some((p) => p.providerId === 'google.com');

      try {
        if (password && current.email && isPasswordUser) {
          const cred = EmailAuthProvider.credential(current.email, password);
          await reauthenticateWithCredential(current, cred);
        }
        await deleteUserAccountData(current, memberships);
        await deleteUser(current);
        setIsGuest(false);
        setProfile(null);
        setMemberships([]);
        setPendingInvites([]);
        setActiveInstituteId(null);
        setWorkspace(null);
        return {};
      } catch (err) {
        const code = (err as { code?: string })?.code || '';
        if (code === 'auth/requires-recent-login') {
          if (isGoogleUser) {
            await reauthenticateWithPopup(current, googleProvider);
            await deleteUserAccountData(current, memberships);
            await deleteUser(current);
            setIsGuest(false);
            setProfile(null);
            setMemberships([]);
            setPendingInvites([]);
            setActiveInstituteId(null);
            setWorkspace(null);
            return {};
          }
          if (isPasswordUser) {
            return { requiresPasswordReauth: true };
          }
        }
        throw new Error(formatAuthError(err));
      }
    },
    [memberships, signOut]
  );

  const toggleTheme = useCallback(async () => {
    const next: 'light' | 'dark' = theme === 'light' ? 'dark' : 'light';
    setTheme(next);
    if (user && !isGuest && user.emailVerified) {
      await updateThemePreference(user.uid, next);
    }
  }, [isGuest, theme, user]);

  const switchInstitute = useCallback(
    async (instituteId: string) => {
      if (isGuest) return;
      if (!user || !user.email) return;
      const membership = memberships.find((m) => m.instituteId === instituteId);
      if (!membership) return;
      setWorkspaceLoading(true);
      try {
        setActiveInstituteId(instituteId);
        await setActiveInstitutePreference(user.uid, instituteId);
        const ws = await loadInstituteWorkspace(
          instituteId,
          membership.role,
          user.email
        );
        setWorkspace(ws);
      } finally {
        setWorkspaceLoading(false);
      }
    },
    [isGuest, memberships, user]
  );

  const refreshAll = useCallback(async () => {
    if (isGuest) {
      applyGuestWorkspace(guestRole);
      return;
    }
    if (!user) return;
    await loadAccountState(user);
  }, [applyGuestWorkspace, guestRole, isGuest, loadAccountState, user]);

  const activeMembership =
    memberships.find((m) => m.instituteId === activeInstituteId) || null;

  const isSuperAdmin =
    !isGuest &&
    Boolean(user?.emailVerified) &&
    (user?.email || '').toLowerCase() === SUPER_ADMIN_EMAIL.toLowerCase();

  return (
    <EduManContext.Provider
      value={{
        authReady,
        user,
        profile,
        memberships,
        pendingInvites,
        activeInstituteId,
        activeRole: activeMembership?.role || null,
        workspace,
        workspaceLoading,
        theme,
        isSuperAdmin,
        isGuest,
        guestRole,
        authError,
        signupRoleIntent,
        pendingTeacherToken,
        setSignupRoleIntent,
        setPendingTeacherToken,
        clearAuthError,
        signInWithGoogle,
        signUpWithEmail,
        signInWithEmail,
        sendResetPassword,
        resendVerification,
        reloadUser,
        continueAsGuest,
        setGuestRole,
        signOut,
        deleteAccount,
        toggleTheme,
        switchInstitute,
        refreshAll,
      }}
    >
      {children}
    </EduManContext.Provider>
  );
}

export function useEduMan() {
  const ctx = useContext(EduManContext);
  if (!ctx) {
    throw new Error('useEduMan must be used within EduManProvider');
  }
  return ctx;
}
