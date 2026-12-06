'use client';

import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  deleteDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { User } from 'firebase/auth';
import {
  db,
  handleFirestoreError,
  OperationType,
  SUPER_ADMIN_EMAIL,
} from '@/lib/firebase';
import {
  Announcement,
  AttendanceEntry,
  AttendanceMarkStatus,
  AttendanceSession,
  AuditLog,
  Batch,
  CalendarEvent,
  Enquiry,
  ExamMark,
  Examination,
  FeeLedger,
  FeePayment,
  Homework,
  Institute,
  InstituteMember,
  LeaveRequest,
  MemberInvite,
  ParentQuery,
  PlanRequest,
  PlanTier,
  SmsMessage,
  Student,
  StudyMaterial,
  TeacherInviteLink,
  TimetableSlot,
  UserMembership,
  UserProfile,
  UserRole,
} from '@/lib/types';
import { generateCode, sanitizeId } from '@/lib/validation';

export interface PendingInviteItem {
  instituteId: string;
  instituteName: string;
  orgCode: string;
  role: Exclude<UserRole, 'owner'>;
  invitedByUid: string;
  status: 'pending' | 'claimed' | 'revoked';
}

export interface InstituteWorkspaceData {
  institute: Institute | null;
  members: InstituteMember[];
  invites: MemberInvite[];
  teacherInvites: TeacherInviteLink[];
  batches: Batch[];
  students: Student[];
  attendanceSessions: AttendanceSession[];
  attendanceEntries: AttendanceEntry[];
  leaveRequests: LeaveRequest[];
  feeLedgers: FeeLedger[];
  feePayments: FeePayment[];
  homework: Homework[];
  studyMaterials: StudyMaterial[];
  exams: Examination[];
  examMarks: ExamMark[];
  timetableSlots: TimetableSlot[];
  calendarEvents: CalendarEvent[];
  announcements: Announcement[];
  parentQueries: ParentQuery[];
  enquiries: Enquiry[];
  smsQueue: SmsMessage[];
  auditLogs: AuditLog[];
}

export async function ensureUserProfile(user: User): Promise<UserProfile> {
  const path = `userProfiles/${user.uid}`;
  try {
    const ref = doc(db, 'userProfiles', user.uid);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const data = snap.data();
      return {
        uid: data.uid,
        email: data.email,
        displayName: data.displayName,
        themePreference: data.themePreference === 'dark' ? 'dark' : 'light',
        activeInstituteId: data.activeInstituteId,
      };
    }
    const profile: UserProfile = {
      uid: user.uid,
      email: (user.email || '').toLowerCase(),
      displayName: user.displayName || user.email?.split('@')[0] || 'EduMan User',
      themePreference: 'light',
    };
    await setDoc(ref, {
      ...profile,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return profile;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateThemePreference(
  uid: string,
  themePreference: 'light' | 'dark'
): Promise<void> {
  const path = `userProfiles/${uid}`;
  try {
    await updateDoc(doc(db, 'userProfiles', uid), {
      themePreference,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function setActiveInstitutePreference(
  uid: string,
  activeInstituteId: string
): Promise<void> {
  const path = `userProfiles/${uid}`;
  try {
    await updateDoc(doc(db, 'userProfiles', uid), {
      activeInstituteId,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function listUserMemberships(
  uid: string
): Promise<UserMembership[]> {
  const path = `userMemberships/${uid}/institutes`;
  try {
    const snap = await getDocs(
      query(collection(db, 'userMemberships', uid, 'institutes'), limit(50))
    );
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        instituteId: data.instituteId,
        instituteName: data.instituteName,
        orgCode: data.orgCode,
        role: data.role,
        status: data.status,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function listPendingInvitesForEmail(
  email: string
): Promise<PendingInviteItem[]> {
  const emailLower = email.trim().toLowerCase();
  const path = `pendingInvites/${emailLower}/items`;
  try {
    const snap = await getDocs(
      query(collection(db, 'pendingInvites', emailLower, 'items'), limit(25))
    );
    return snap.docs
      .map((d) => d.data() as PendingInviteItem)
      .filter((item) => item.status === 'pending');
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function acceptInstituteInvite(
  user: User,
  invite: PendingInviteItem
): Promise<void> {
  const emailLower = (user.email || '').trim().toLowerCase();
  const displayName = user.displayName || emailLower.split('@')[0] || 'Member';
  const instId = invite.instituteId;
  const path = `institutes/${instId}/members/${user.uid}`;
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'institutes', instId, 'members', user.uid), {
      uid: user.uid,
      email: emailLower,
      displayName: displayName.slice(0, 120),
      role: invite.role,
      status: 'active',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'userMemberships', user.uid, 'institutes', instId), {
      instituteId: instId,
      instituteName: invite.instituteName,
      orgCode: invite.orgCode,
      role: invite.role,
      status: 'active',
      updatedAt: serverTimestamp(),
    });
    await batch.commit();

    const cleanupBatch = writeBatch(db);
    cleanupBatch.update(doc(db, 'institutes', instId, 'invites', emailLower), {
      status: 'claimed',
      updatedAt: serverTimestamp(),
    });
    cleanupBatch.update(doc(db, 'pendingInvites', emailLower, 'items', instId), {
      status: 'claimed',
      updatedAt: serverTimestamp(),
    });
    await cleanupBatch.commit();

    await setActiveInstitutePreference(user.uid, instId);
    await writeAuditLog(instId, {
      actorUid: user.uid,
      actorName: displayName,
      actorRole: invite.role,
      action: 'invite_accepted',
      targetType: 'member',
      targetId: user.uid,
      summary: `${displayName} accepted ${invite.role} invitation`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function createInstituteWorkspace(
  user: User,
  input: {
    name: string;
    branchName: string;
    sessionLabel: string;
    phone?: string;
    email?: string;
  }
): Promise<string> {
  const instituteId = sanitizeId(`inst_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`);
  const orgCode = generateCode('EDM');
  const emailLower = (user.email || '').trim().toLowerCase();
  const displayName = (user.displayName || emailLower.split('@')[0] || 'Owner').slice(0, 120);
  const path = `institutes/${instituteId}`;

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'institutes', instituteId), {
      name: input.name.trim(),
      orgCode,
      ownerUid: user.uid,
      branchName: input.branchName.trim(),
      sessionLabel: input.sessionLabel.trim(),
      ...(input.phone?.trim() ? { phone: input.phone.trim() } : {}),
      ...(input.email?.trim() ? { email: input.email.trim() } : {}),
      planTier: 'starter_free',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.set(doc(db, 'institutes', instituteId, 'members', user.uid), {
      uid: user.uid,
      email: emailLower,
      displayName,
      role: 'owner',
      status: 'active',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.set(doc(db, 'userMemberships', user.uid, 'institutes', instituteId), {
      instituteId,
      instituteName: input.name.trim(),
      orgCode,
      role: 'owner',
      status: 'active',
      updatedAt: serverTimestamp(),
    });

    batch.set(doc(db, 'orgDirectory', orgCode), {
      instituteId,
      instituteName: input.name.trim(),
      orgCode,
      updatedAt: serverTimestamp(),
    });

    await batch.commit();

    await setActiveInstitutePreference(user.uid, instituteId);
    await writeAuditLog(instituteId, {
      actorUid: user.uid,
      actorName: displayName,
      actorRole: 'owner',
      action: 'institute_created',
      targetType: 'institute',
      targetId: instituteId,
      summary: `Created institute ${input.name.trim()} (${orgCode})`,
    });

    return instituteId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function writeAuditLog(
  instituteId: string,
  entry: Omit<AuditLog, 'id'>
): Promise<void> {
  const logId = sanitizeId(`log_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`);
  const path = `institutes/${instituteId}/auditLogs/${logId}`;
  try {
    await setDoc(doc(db, 'institutes', instituteId, 'auditLogs', logId), {
      ...entry,
      summary: entry.summary.slice(0, 320),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function loadInstituteWorkspace(
  instituteId: string,
  role: UserRole,
  userEmail: string
): Promise<InstituteWorkspaceData> {
  const emailLower = userEmail.trim().toLowerCase();
  const isStaff = role !== 'parent';
  const isManagerAbove = ['owner', 'admin', 'manager'].includes(role);
  const isFinanceAllowed = ['owner', 'admin', 'manager', 'accountant'].includes(role);
  const isFrontDeskAllowed = ['owner', 'admin', 'manager', 'receptionist'].includes(role);

  const safeGetDocs = async <T>(
    colName: string,
    buildQuery: () => ReturnType<typeof query>
  ): Promise<T[]> => {
    const path = `institutes/${instituteId}/${colName}`;
    try {
      const snap = await getDocs(buildQuery());
      return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Record<string, unknown>) } as T));
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  };

  let institute: Institute | null = null;
  try {
    const instSnap = await getDoc(doc(db, 'institutes', instituteId));
    if (instSnap.exists()) {
      institute = { id: instSnap.id, ...(instSnap.data() as Omit<Institute, 'id'>) };
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `institutes/${instituteId}`);
  }

  if (institute && (role === 'owner' || role === 'admin')) {
    try {
      const dirRef = doc(db, 'orgDirectory', institute.orgCode);
      const dirSnap = await getDoc(dirRef);
      if (!dirSnap.exists()) {
        await setDoc(dirRef, {
          instituteId: institute.id,
          instituteName: institute.name,
          orgCode: institute.orgCode,
          updatedAt: serverTimestamp(),
        });
      }
    } catch {
      // Non-blocking fallback for legacy institutes
    }
  }

  const [
    members,
    invites,
    teacherInvites,
    batches,
    students,
    attendanceSessions,
    attendanceEntries,
    leaveRequests,
    feeLedgers,
    feePayments,
    homework,
    studyMaterials,
    exams,
    examMarks,
    timetableSlots,
    calendarEvents,
    announcements,
    parentQueries,
    enquiries,
    smsQueue,
    auditLogs,
  ] = await Promise.all([
    isStaff
      ? safeGetDocs<InstituteMember>('members', () =>
          query(collection(db, 'institutes', instituteId, 'members'), limit(100))
        )
      : Promise.resolve([]),
    role === 'owner' || role === 'admin'
      ? safeGetDocs<MemberInvite>('invites', () =>
          query(collection(db, 'institutes', instituteId, 'invites'), limit(100))
        )
      : Promise.resolve([]),
    role === 'owner' || role === 'admin'
      ? safeGetDocs<TeacherInviteLink>('teacherInvites', () =>
          query(collection(db, 'institutes', instituteId, 'teacherInvites'), limit(100))
        )
      : Promise.resolve([]),
    safeGetDocs<Batch>('batches', () =>
      query(collection(db, 'institutes', instituteId, 'batches'), limit(100))
    ),
    isStaff
      ? safeGetDocs<Student>('students', () =>
          query(collection(db, 'institutes', instituteId, 'students'), limit(150))
        )
      : safeGetDocs<Student>('students', () =>
          query(
            collection(db, 'institutes', instituteId, 'students'),
            where('parentEmail', '==', emailLower),
            limit(25)
          )
        ),
    isStaff
      ? safeGetDocs<AttendanceSession>('attendanceSessions', () =>
          query(collection(db, 'institutes', instituteId, 'attendanceSessions'), limit(100))
        )
      : Promise.resolve([]),
    isStaff
      ? safeGetDocs<AttendanceEntry>('attendanceEntries', () =>
          query(collection(db, 'institutes', instituteId, 'attendanceEntries'), limit(200))
        )
      : safeGetDocs<AttendanceEntry>('attendanceEntries', () =>
          query(
            collection(db, 'institutes', instituteId, 'attendanceEntries'),
            where('parentEmail', '==', emailLower),
            where('sessionStatus', '==', 'finalized'),
            limit(100)
          )
        ),
    isStaff
      ? safeGetDocs<LeaveRequest>('leaveRequests', () =>
          query(collection(db, 'institutes', instituteId, 'leaveRequests'), limit(100))
        )
      : safeGetDocs<LeaveRequest>('leaveRequests', () =>
          query(
            collection(db, 'institutes', instituteId, 'leaveRequests'),
            where('parentEmail', '==', emailLower),
            limit(50)
          )
        ),
    isFinanceAllowed
      ? safeGetDocs<FeeLedger>('feeLedgers', () =>
          query(collection(db, 'institutes', instituteId, 'feeLedgers'), limit(150))
        )
      : role === 'parent'
      ? safeGetDocs<FeeLedger>('feeLedgers', () =>
          query(
            collection(db, 'institutes', instituteId, 'feeLedgers'),
            where('parentEmail', '==', emailLower),
            limit(50)
          )
        )
      : Promise.resolve([]),
    isFinanceAllowed
      ? safeGetDocs<FeePayment>('feePayments', () =>
          query(collection(db, 'institutes', instituteId, 'feePayments'), limit(150))
        )
      : role === 'parent'
      ? safeGetDocs<FeePayment>('feePayments', () =>
          query(
            collection(db, 'institutes', instituteId, 'feePayments'),
            where('parentEmail', '==', emailLower),
            limit(50)
          )
        )
      : Promise.resolve([]),
    safeGetDocs<Homework>('homework', () =>
      query(collection(db, 'institutes', instituteId, 'homework'), limit(100))
    ),
    safeGetDocs<StudyMaterial>('studyMaterials', () =>
      query(collection(db, 'institutes', instituteId, 'studyMaterials'), limit(100))
    ),
    safeGetDocs<Examination>('exams', () =>
      query(collection(db, 'institutes', instituteId, 'exams'), limit(100))
    ),
    isStaff
      ? safeGetDocs<ExamMark>('examMarks', () =>
          query(collection(db, 'institutes', instituteId, 'examMarks'), limit(200))
        )
      : safeGetDocs<ExamMark>('examMarks', () =>
          query(
            collection(db, 'institutes', instituteId, 'examMarks'),
            where('parentEmail', '==', emailLower),
            where('published', '==', true),
            limit(100)
          )
        ),
    safeGetDocs<TimetableSlot>('timetableSlots', () =>
      query(collection(db, 'institutes', instituteId, 'timetableSlots'), limit(150))
    ),
    safeGetDocs<CalendarEvent>('calendarEvents', () =>
      query(collection(db, 'institutes', instituteId, 'calendarEvents'), limit(100))
    ),
    safeGetDocs<Announcement>('announcements', () =>
      query(collection(db, 'institutes', instituteId, 'announcements'), limit(80))
    ),
    isStaff
      ? safeGetDocs<ParentQuery>('parentQueries', () =>
          query(collection(db, 'institutes', instituteId, 'parentQueries'), limit(100))
        )
      : safeGetDocs<ParentQuery>('parentQueries', () =>
          query(
            collection(db, 'institutes', instituteId, 'parentQueries'),
            where('parentEmail', '==', emailLower),
            limit(50)
          )
        ),
    isFrontDeskAllowed
      ? safeGetDocs<Enquiry>('enquiries', () =>
          query(collection(db, 'institutes', instituteId, 'enquiries'), limit(100))
        )
      : Promise.resolve([]),
    isStaff
      ? safeGetDocs<SmsMessage>('smsQueue', () =>
          query(collection(db, 'institutes', instituteId, 'smsQueue'), limit(100))
        )
      : Promise.resolve([]),
    isManagerAbove
      ? safeGetDocs<AuditLog>('auditLogs', () =>
          query(collection(db, 'institutes', instituteId, 'auditLogs'), limit(100))
        )
      : Promise.resolve([]),
  ]);

  return {
    institute,
    members,
    invites,
    teacherInvites,
    batches,
    students,
    attendanceSessions,
    attendanceEntries,
    leaveRequests,
    feeLedgers,
    feePayments,
    homework,
    studyMaterials,
    exams,
    examMarks,
    timetableSlots,
    calendarEvents,
    announcements,
    parentQueries,
    enquiries,
    smsQueue,
    auditLogs,
  };
}

export async function createBatch(
  instituteId: string,
  actor: { uid: string; name: string; role: UserRole },
  input: Omit<Batch, 'id' | 'status'>
): Promise<void> {
  const id = sanitizeId(`batch_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`);
  const path = `institutes/${instituteId}/batches/${id}`;
  try {
    await setDoc(doc(db, 'institutes', instituteId, 'batches', id), {
      name: input.name,
      courseName: input.courseName,
      subject: input.subject,
      ...(input.teacherUid ? { teacherUid: input.teacherUid } : {}),
      teacherName: input.teacherName,
      ...(input.room ? { room: input.room } : {}),
      ...(input.scheduleSummary ? { scheduleSummary: input.scheduleSummary } : {}),
      academicSession: input.academicSession,
      defaultFeeAmount: Number(input.defaultFeeAmount) || 0,
      status: 'active',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await writeAuditLog(instituteId, {
      actorUid: actor.uid,
      actorName: actor.name,
      actorRole: actor.role,
      action: 'batch_created',
      targetType: 'batch',
      targetId: id,
      summary: `Created batch ${input.name} (${input.subject})`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function createStudent(
  instituteId: string,
  actor: { uid: string; name: string; role: UserRole },
  input: {
    fullName: string;
    batchIds: string[];
    batchNames: string[];
    parentName: string;
    parentEmail: string;
    parentPhone: string;
    customNotes?: string;
  }
): Promise<string> {
  const id = sanitizeId(`stu_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`);
  const studentCode = generateCode('STU');
  const path = `institutes/${instituteId}/students/${id}`;
  try {
    await setDoc(doc(db, 'institutes', instituteId, 'students', id), {
      studentCode,
      fullName: input.fullName.trim(),
      batchIds: input.batchIds.slice(0, 20),
      batchNames: input.batchNames.slice(0, 20),
      parentName: input.parentName.trim(),
      parentEmail: input.parentEmail.trim().toLowerCase(),
      parentPhone: input.parentPhone.trim(),
      ...(input.customNotes?.trim() ? { customNotes: input.customNotes.trim() } : {}),
      status: 'active',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await writeAuditLog(instituteId, {
      actorUid: actor.uid,
      actorName: actor.name,
      actorRole: actor.role,
      action: 'student_created',
      targetType: 'student',
      targetId: id,
      summary: `Enrolled student ${input.fullName.trim()} (${studentCode})`,
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateStudent(
  instituteId: string,
  studentId: string,
  actor: { uid: string; name: string; role: UserRole },
  patch: {
    fullName: string;
    batchIds: string[];
    batchNames: string[];
    parentName: string;
    parentEmail: string;
    parentPhone: string;
    customNotes?: string;
    status: 'active' | 'inactive';
  }
): Promise<void> {
  const path = `institutes/${instituteId}/students/${studentId}`;
  try {
    await updateDoc(doc(db, 'institutes', instituteId, 'students', studentId), {
      fullName: patch.fullName.trim(),
      batchIds: patch.batchIds.slice(0, 20),
      batchNames: patch.batchNames.slice(0, 20),
      parentName: patch.parentName.trim(),
      parentEmail: patch.parentEmail.trim().toLowerCase(),
      parentPhone: patch.parentPhone.trim(),
      ...(patch.customNotes?.trim() ? { customNotes: patch.customNotes.trim() } : {}),
      status: patch.status,
      updatedAt: serverTimestamp(),
    });
    await writeAuditLog(instituteId, {
      actorUid: actor.uid,
      actorName: actor.name,
      actorRole: actor.role,
      action: 'student_updated',
      targetType: 'student',
      targetId: studentId,
      summary: `Updated student profile ${patch.fullName.trim()}`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function inviteMember(
  institute: Institute,
  actor: { uid: string; name: string; role: UserRole },
  input: {
    email: string;
    displayName: string;
    role: Exclude<UserRole, 'owner'>;
  }
): Promise<void> {
  const emailLower = input.email.trim().toLowerCase();
  const path = `institutes/${institute.id}/invites/${emailLower}`;
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'institutes', institute.id, 'invites', emailLower), {
      email: emailLower,
      displayName: input.displayName.trim(),
      role: input.role,
      invitedByUid: actor.uid,
      status: 'pending',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'pendingInvites', emailLower, 'items', institute.id), {
      instituteId: institute.id,
      instituteName: institute.name,
      orgCode: institute.orgCode,
      role: input.role,
      invitedByUid: actor.uid,
      status: 'pending',
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
    await writeAuditLog(institute.id, {
      actorUid: actor.uid,
      actorName: actor.name,
      actorRole: actor.role,
      action: 'member_invited',
      targetType: 'invite',
      targetId: emailLower,
      summary: `Invited ${emailLower} as ${input.role}`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateMemberDetails(
  instituteId: string,
  memberUid: string,
  actor: { uid: string; name: string; role: UserRole },
  patch: {
    role: UserRole;
    department?: string;
    qualification?: string;
    subjects?: string;
    phone?: string;
    status: 'active' | 'suspended';
  }
): Promise<void> {
  const path = `institutes/${instituteId}/members/${memberUid}`;
  try {
    await updateDoc(doc(db, 'institutes', instituteId, 'members', memberUid), {
      role: patch.role,
      ...(patch.department ? { department: patch.department } : {}),
      ...(patch.qualification ? { qualification: patch.qualification } : {}),
      ...(patch.subjects ? { subjects: patch.subjects } : {}),
      ...(patch.phone ? { phone: patch.phone } : {}),
      status: patch.status,
      updatedAt: serverTimestamp(),
    });
    await writeAuditLog(instituteId, {
      actorUid: actor.uid,
      actorName: actor.name,
      actorRole: actor.role,
      action: 'member_role_updated',
      targetType: 'member',
      targetId: memberUid,
      summary: `Updated member role to ${patch.role} (${patch.status})`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function saveAttendanceRegister(
  instituteId: string,
  actor: { uid: string; name: string; role: UserRole },
  params: {
    batch: Batch;
    date: string;
    finalize: boolean;
    existingSessionId?: string;
    entries: Array<{
      student: Student;
      status: AttendanceMarkStatus;
      remarks?: string;
    }>;
  }
): Promise<void> {
  const sessionId = sanitizeId(`${params.date}_${params.batch.id}`);
  const sessionPath = `institutes/${instituteId}/attendanceSessions/${sessionId}`;
  const sessionStatus: 'draft' | 'finalized' = params.finalize ? 'finalized' : 'draft';

  let presentCount = 0;
  let absentCount = 0;
  let lateCount = 0;
  for (const row of params.entries) {
    if (row.status === 'present') presentCount++;
    else if (row.status === 'absent' || row.status === 'leave') absentCount++;
    else if (row.status === 'late') lateCount++;
  }

  try {
    const batch = writeBatch(db);
    const sessionRef = doc(db, 'institutes', instituteId, 'attendanceSessions', sessionId);
    if (params.existingSessionId) {
      batch.update(sessionRef, {
        status: sessionStatus,
        totalStudents: params.entries.length,
        presentCount,
        absentCount,
        lateCount,
        reviewedByUid: actor.uid,
        reviewedByName: actor.name,
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.set(sessionRef, {
        batchId: params.batch.id,
        batchName: params.batch.name,
        date: params.date,
        status: sessionStatus,
        totalStudents: params.entries.length,
        presentCount,
        absentCount,
        lateCount,
        reviewedByUid: actor.uid,
        reviewedByName: actor.name,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    for (const row of params.entries) {
      const entryId = sanitizeId(`${params.date}_${params.batch.id}_${row.student.id}`);
      batch.set(doc(db, 'institutes', instituteId, 'attendanceEntries', entryId), {
        sessionId,
        batchId: params.batch.id,
        batchName: params.batch.name,
        date: params.date,
        studentId: row.student.id,
        studentName: row.student.fullName,
        studentCode: row.student.studentCode,
        parentEmail: row.student.parentEmail.toLowerCase(),
        status: row.status,
        sessionStatus,
        ...(row.remarks?.trim() ? { remarks: row.remarks.trim() } : {}),
        markedByUid: actor.uid,
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();
    await writeAuditLog(instituteId, {
      actorUid: actor.uid,
      actorName: actor.name,
      actorRole: actor.role,
      action: params.finalize ? 'attendance_finalized' : 'attendance_draft_saved',
      targetType: 'attendanceSession',
      targetId: sessionId,
      summary: `${params.finalize ? 'Finalized' : 'Saved draft'} register for ${params.batch.name} (${params.date}): ${presentCount}P / ${absentCount}A / ${lateCount}L`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, sessionPath);
  }
}

export async function createFeeLedger(
  instituteId: string,
  actor: { uid: string; name: string; role: UserRole },
  student: Student,
  input: {
    title: string;
    structureType: FeeLedger['structureType'];
    totalAmount: number;
    discountAmount: number;
    fineAmount: number;
    dueDate: string;
  }
): Promise<void> {
  const id = sanitizeId(`fee_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`);
  const path = `institutes/${instituteId}/feeLedgers/${id}`;
  const net = Math.max(0, Math.round((input.totalAmount - input.discountAmount + input.fineAmount) * 100) / 100);
  const today = new Date().toISOString().slice(0, 10);
  const status: FeeLedger['status'] =
    net === 0 ? 'paid' : input.dueDate < today ? 'overdue' : 'pending';

  try {
    await setDoc(doc(db, 'institutes', instituteId, 'feeLedgers', id), {
      studentId: student.id,
      studentName: student.fullName,
      studentCode: student.studentCode,
      parentEmail: student.parentEmail.toLowerCase(),
      title: input.title.trim(),
      structureType: input.structureType,
      totalAmount: input.totalAmount,
      discountAmount: input.discountAmount,
      fineAmount: input.fineAmount,
      paidAmount: 0,
      balanceAmount: net,
      dueDate: input.dueDate,
      status,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await writeAuditLog(instituteId, {
      actorUid: actor.uid,
      actorName: actor.name,
      actorRole: actor.role,
      action: 'fee_ledger_created',
      targetType: 'feeLedger',
      targetId: id,
      summary: `Created fee "${input.title.trim()}" (INR ${net}) for ${student.fullName}`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function recordExternalFeePayment(
  instituteId: string,
  actor: { uid: string; name: string; role: UserRole },
  ledger: FeeLedger,
  input: {
    amount: number;
    method: FeePayment['method'];
    referenceNote?: string;
    paidDate: string;
  }
): Promise<string> {
  const paymentId = sanitizeId(`pay_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`);
  const receiptNo = generateCode('RCPT');
  const path = `institutes/${instituteId}/feePayments/${paymentId}`;

  const applied = Math.min(ledger.balanceAmount, Math.round(input.amount * 100) / 100);
  const nextPaid = Math.round((ledger.paidAmount + applied) * 100) / 100;
  const nextBalance = Math.max(0, Math.round((ledger.balanceAmount - applied) * 100) / 100);
  const today = new Date().toISOString().slice(0, 10);
  const nextStatus: FeeLedger['status'] =
    nextBalance === 0
      ? 'paid'
      : ledger.dueDate < today
      ? 'overdue'
      : 'partial';

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'institutes', instituteId, 'feePayments', paymentId), {
      feeId: ledger.id,
      studentId: ledger.studentId,
      studentName: ledger.studentName,
      parentEmail: ledger.parentEmail.toLowerCase(),
      receiptNo,
      amount: applied,
      method: input.method,
      ...(input.referenceNote?.trim() ? { referenceNote: input.referenceNote.trim() } : {}),
      collectedByUid: actor.uid,
      collectedByName: actor.name,
      paidDate: input.paidDate,
      createdAt: serverTimestamp(),
    });
    batch.update(doc(db, 'institutes', instituteId, 'feeLedgers', ledger.id), {
      paidAmount: nextPaid,
      balanceAmount: nextBalance,
      status: nextStatus,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();

    await writeAuditLog(instituteId, {
      actorUid: actor.uid,
      actorName: actor.name,
      actorRole: actor.role,
      action: 'external_payment_recorded',
      targetType: 'feePayment',
      targetId: paymentId,
      summary: `Recorded ${input.method.toUpperCase()} payment INR ${applied} (${receiptNo}) for ${ledger.studentName}`,
    });
    return receiptNo;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function createHomeworkItem(
  instituteId: string,
  actor: { uid: string; name: string; role: UserRole },
  input: {
    batch: Batch;
    subject: string;
    title: string;
    description: string;
    dueDate: string;
  }
): Promise<void> {
  const id = sanitizeId(`hw_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`);
  const path = `institutes/${instituteId}/homework/${id}`;
  try {
    await setDoc(doc(db, 'institutes', instituteId, 'homework', id), {
      batchId: input.batch.id,
      batchName: input.batch.name,
      subject: input.subject.trim(),
      title: input.title.trim(),
      description: input.description.trim(),
      dueDate: input.dueDate,
      teacherUid: actor.uid,
      teacherName: actor.name,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function createStudyMaterialItem(
  instituteId: string,
  actor: { uid: string; name: string; role: UserRole },
  input: {
    batch: Batch;
    subject: string;
    title: string;
    summary: string;
    resourceUrl?: string;
    fileType: StudyMaterial['fileType'];
  }
): Promise<void> {
  const id = sanitizeId(`mat_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`);
  const path = `institutes/${instituteId}/studyMaterials/${id}`;
  try {
    await setDoc(doc(db, 'institutes', instituteId, 'studyMaterials', id), {
      batchId: input.batch.id,
      batchName: input.batch.name,
      subject: input.subject.trim(),
      title: input.title.trim(),
      summary: input.summary.trim(),
      ...(input.resourceUrl?.trim() ? { resourceUrl: input.resourceUrl.trim() } : {}),
      fileType: input.fileType,
      uploadedByUid: actor.uid,
      uploadedByName: actor.name,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function createExamItem(
  instituteId: string,
  actor: { uid: string; name: string; role: UserRole },
  input: {
    batch: Batch;
    title: string;
    subject: string;
    examDate: string;
    maxMarks: number;
    passingMarks: number;
  }
): Promise<void> {
  const id = sanitizeId(`exam_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`);
  const path = `institutes/${instituteId}/exams/${id}`;
  try {
    await setDoc(doc(db, 'institutes', instituteId, 'exams', id), {
      batchId: input.batch.id,
      batchName: input.batch.name,
      title: input.title.trim(),
      subject: input.subject.trim(),
      examDate: input.examDate,
      maxMarks: Number(input.maxMarks),
      passingMarks: Number(input.passingMarks),
      status: 'draft',
      createdByUid: actor.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function saveExamMarksAndPublish(
  instituteId: string,
  actor: { uid: string; name: string; role: UserRole },
  exam: Examination,
  publish: boolean,
  rows: Array<{ student: Student; marksObtained: number; remarks?: string }>
): Promise<void> {
  const path = `institutes/${instituteId}/exams/${exam.id}`;
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'institutes', instituteId, 'exams', exam.id), {
      status: publish ? 'published' : 'draft',
      updatedAt: serverTimestamp(),
    });
    for (const row of rows) {
      const pct = exam.maxMarks > 0 ? (row.marksObtained / exam.maxMarks) * 100 : 0;
      const grade =
        pct >= 90
          ? 'A+'
          : pct >= 80
          ? 'A'
          : pct >= 70
          ? 'B+'
          : pct >= 60
          ? 'B'
          : row.marksObtained >= exam.passingMarks
          ? 'C'
          : 'Needs Help';
      const markId = sanitizeId(`${exam.id}_${row.student.id}`);
      batch.set(doc(db, 'institutes', instituteId, 'examMarks', markId), {
        examId: exam.id,
        examTitle: exam.title,
        batchId: exam.batchId,
        studentId: row.student.id,
        studentName: row.student.fullName,
        studentCode: row.student.studentCode,
        parentEmail: row.student.parentEmail.toLowerCase(),
        marksObtained: Number(row.marksObtained),
        maxMarks: exam.maxMarks,
        grade,
        ...(row.remarks?.trim() ? { remarks: row.remarks.trim() } : {}),
        published: publish,
        updatedByUid: actor.uid,
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
    await writeAuditLog(instituteId, {
      actorUid: actor.uid,
      actorName: actor.name,
      actorRole: actor.role,
      action: publish ? 'exam_results_published' : 'exam_marks_saved',
      targetType: 'exam',
      targetId: exam.id,
      summary: `${publish ? 'Published results' : 'Saved draft marks'} for ${exam.title} (${rows.length} students)`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function createTimetableSlotItem(
  instituteId: string,
  input: Omit<TimetableSlot, 'id'>
): Promise<void> {
  const id = sanitizeId(`slot_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`);
  const path = `institutes/${instituteId}/timetableSlots/${id}`;
  try {
    await setDoc(doc(db, 'institutes', instituteId, 'timetableSlots', id), {
      ...input,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteTimetableSlotItem(
  instituteId: string,
  slotId: string
): Promise<void> {
  const path = `institutes/${instituteId}/timetableSlots/${slotId}`;
  try {
    await deleteDoc(doc(db, 'institutes', instituteId, 'timetableSlots', slotId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function createCalendarEventItem(
  instituteId: string,
  actorUid: string,
  input: Omit<CalendarEvent, 'id' | 'createdByUid'>
): Promise<void> {
  const id = sanitizeId(`cal_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`);
  const path = `institutes/${instituteId}/calendarEvents/${id}`;
  try {
    await setDoc(doc(db, 'institutes', instituteId, 'calendarEvents', id), {
      ...input,
      createdByUid: actorUid,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function publishAnnouncementItem(
  instituteId: string,
  actor: { uid: string; name: string; role: UserRole },
  input: {
    title: string;
    body: string;
    priority: 'normal' | 'emergency';
    targetAudience: 'all' | 'parents' | 'staff';
  }
): Promise<void> {
  const id = sanitizeId(`ann_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`);
  const path = `institutes/${instituteId}/announcements/${id}`;
  try {
    await setDoc(doc(db, 'institutes', instituteId, 'announcements', id), {
      title: input.title.trim(),
      body: input.body.trim(),
      priority: input.priority,
      targetAudience: input.targetAudience,
      authorUid: actor.uid,
      authorName: actor.name,
      createdAt: serverTimestamp(),
    });
    await writeAuditLog(instituteId, {
      actorUid: actor.uid,
      actorName: actor.name,
      actorRole: actor.role,
      action: 'announcement_published',
      targetType: 'announcement',
      targetId: id,
      summary: `Published ${input.priority} announcement: ${input.title.trim()}`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function createParentQueryItem(
  instituteId: string,
  actor: { uid: string; email: string; name: string },
  student: Student,
  input: { subject: string; message: string }
): Promise<void> {
  const id = sanitizeId(`pq_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`);
  const path = `institutes/${instituteId}/parentQueries/${id}`;
  try {
    await setDoc(doc(db, 'institutes', instituteId, 'parentQueries', id), {
      studentId: student.id,
      studentName: student.fullName,
      parentUid: actor.uid,
      parentEmail: actor.email.toLowerCase(),
      parentName: actor.name,
      subject: input.subject.trim(),
      message: input.message.trim(),
      status: 'open',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function replyParentQueryItem(
  instituteId: string,
  queryId: string,
  repliedByName: string,
  reply: string
): Promise<void> {
  const path = `institutes/${instituteId}/parentQueries/${queryId}`;
  try {
    await updateDoc(doc(db, 'institutes', instituteId, 'parentQueries', queryId), {
      reply: reply.trim(),
      repliedByName,
      status: 'replied',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function createLeaveRequestItem(
  instituteId: string,
  actor: { uid: string; email: string },
  input: {
    requesterType: 'student' | 'staff';
    subjectId: string;
    subjectName: string;
    parentEmail: string;
    startDate: string;
    endDate: string;
    reason: string;
  }
): Promise<void> {
  const id = sanitizeId(`lv_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`);
  const path = `institutes/${instituteId}/leaveRequests/${id}`;
  try {
    await setDoc(doc(db, 'institutes', instituteId, 'leaveRequests', id), {
      requesterType: input.requesterType,
      subjectId: input.subjectId,
      subjectName: input.subjectName,
      parentEmail: input.parentEmail.toLowerCase(),
      startDate: input.startDate,
      endDate: input.endDate,
      reason: input.reason.trim(),
      status: 'pending',
      createdByUid: actor.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function reviewLeaveRequestItem(
  instituteId: string,
  leaveId: string,
  reviewedByName: string,
  status: 'approved' | 'rejected'
): Promise<void> {
  const path = `institutes/${instituteId}/leaveRequests/${leaveId}`;
  try {
    await updateDoc(doc(db, 'institutes', instituteId, 'leaveRequests', leaveId), {
      status,
      reviewedByName,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function createEnquiryItem(
  instituteId: string,
  actorUid: string,
  input: Omit<Enquiry, 'id' | 'status' | 'createdByUid'>
): Promise<void> {
  const id = sanitizeId(`enq_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`);
  const path = `institutes/${instituteId}/enquiries/${id}`;
  try {
    await setDoc(doc(db, 'institutes', instituteId, 'enquiries', id), {
      prospectiveName: input.prospectiveName.trim(),
      parentName: input.parentName.trim(),
      phone: input.phone.trim(),
      interestedCourse: input.interestedCourse.trim(),
      ...(input.notes?.trim() ? { notes: input.notes.trim() } : {}),
      status: 'new',
      createdByUid: actorUid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateEnquiryStatus(
  instituteId: string,
  enquiryId: string,
  status: Enquiry['status']
): Promise<void> {
  const path = `institutes/${instituteId}/enquiries/${enquiryId}`;
  try {
    await updateDoc(doc(db, 'institutes', instituteId, 'enquiries', enquiryId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function createSmsDraftItem(
  instituteId: string,
  actorUid: string,
  input: {
    student: Student;
    messageType: SmsMessage['messageType'];
    body: string;
  }
): Promise<void> {
  const id = sanitizeId(`sms_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`);
  const path = `institutes/${instituteId}/smsQueue/${id}`;
  try {
    await setDoc(doc(db, 'institutes', instituteId, 'smsQueue', id), {
      studentId: input.student.id,
      studentName: input.student.fullName,
      parentName: input.student.parentName,
      parentPhone: input.student.parentPhone,
      messageType: input.messageType,
      body: input.body.trim().slice(0, 640),
      status: 'draft',
      createdByUid: actorUid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function approveSmsItem(
  instituteId: string,
  smsId: string,
  actor: { uid: string; name: string; role: UserRole },
  editedBody: string
): Promise<void> {
  const path = `institutes/${instituteId}/smsQueue/${smsId}`;
  try {
    await updateDoc(doc(db, 'institutes', instituteId, 'smsQueue', smsId), {
      body: editedBody.trim().slice(0, 640),
      status: 'logged_simulated',
      approvedByUid: actor.uid,
      approvedByName: actor.name,
      updatedAt: serverTimestamp(),
    });
    await writeAuditLog(instituteId, {
      actorUid: actor.uid,
      actorName: actor.name,
      actorRole: actor.role,
      action: 'sms_approved_logged',
      targetType: 'smsQueue',
      targetId: smsId,
      summary: `Approved SMS draft (${smsId}) for delivery log`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function requestPlanUpgrade(
  institute: Institute,
  actorUid: string,
  requestedTier: PlanTier,
  notes?: string
): Promise<void> {
  const id = sanitizeId(`plan_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`);
  const path = `planRequests/${id}`;
  try {
    await setDoc(doc(db, 'planRequests', id), {
      instituteId: institute.id,
      instituteName: institute.name,
      requestedTier,
      ...(notes?.trim() ? { notes: notes.trim() } : {}),
      requestedByUid: actorUid,
      status: 'pending',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function listSuperAdminPlanRequests(
  userEmail: string
): Promise<PlanRequest[]> {
  if (userEmail.toLowerCase() !== SUPER_ADMIN_EMAIL.toLowerCase()) {
    return [];
  }
  const path = 'planRequests';
  try {
    const snap = await getDocs(query(collection(db, 'planRequests'), limit(50)));
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<PlanRequest, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function resolvePlanUpgrade(
  req: PlanRequest,
  decision: 'approved' | 'rejected'
): Promise<void> {
  const path = `planRequests/${req.id}`;
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'planRequests', req.id), {
      status: decision,
      updatedAt: serverTimestamp(),
    });
    if (decision === 'approved') {
      batch.update(doc(db, 'institutes', req.instituteId), {
        planTier: req.requestedTier,
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function seedSampleInstituteData(
  institute: Institute,
  actor: { uid: string; name: string; role: UserRole; email: string }
): Promise<void> {
  const today = new Date().toISOString().slice(0, 10);
  const path = `institutes/${institute.id}`;
  try {
    const batch = writeBatch(db);

    const b1 = 'sample_batch_math';
    const b2 = 'sample_batch_sci';
    batch.set(doc(db, 'institutes', institute.id, 'batches', b1), {
      name: 'Class 10 — Morning Alpha',
      courseName: 'CBSE Foundation',
      subject: 'Mathematics',
      teacherName: actor.name,
      room: 'Room 101',
      scheduleSummary: 'Mon · Wed · Fri 08:00–09:30',
      academicSession: institute.sessionLabel,
      defaultFeeAmount: 3500,
      status: 'active',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'institutes', institute.id, 'batches', b2), {
      name: 'Class 12 — JEE Evening',
      courseName: 'Science & Coaching',
      subject: 'Physics',
      teacherName: 'Dr. Kavita Rao',
      room: 'Lab 2',
      scheduleSummary: 'Tue · Thu · Sat 17:00–18:30',
      academicSession: institute.sessionLabel,
      defaultFeeAmount: 5500,
      status: 'active',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    const s1 = 'sample_stu_aarav';
    const s2 = 'sample_stu_diya';
    const s3 = 'sample_stu_rohan';
    batch.set(doc(db, 'institutes', institute.id, 'students', s1), {
      studentCode: 'STU-1001',
      fullName: 'Aarav Sharma',
      batchIds: [b1],
      batchNames: ['Class 10 — Morning Alpha'],
      parentName: 'Rajesh Sharma',
      parentEmail: actor.email.toLowerCase(),
      parentPhone: '+91 98201 11223',
      customNotes: 'Morning scholarship cohort',
      status: 'active',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'institutes', institute.id, 'students', s2), {
      studentCode: 'STU-1002',
      fullName: 'Diya Nair',
      batchIds: [b1, b2],
      batchNames: ['Class 10 — Morning Alpha', 'Class 12 — JEE Evening'],
      parentName: 'Meera Nair',
      parentEmail: 'meera.nair.demo@example.com',
      parentPhone: '+91 98450 33445',
      status: 'active',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'institutes', institute.id, 'students', s3), {
      studentCode: 'STU-1003',
      fullName: 'Rohan Kulkarni',
      batchIds: [b2],
      batchNames: ['Class 12 — JEE Evening'],
      parentName: 'Suresh Kulkarni',
      parentEmail: 'suresh.kulkarni.demo@example.com',
      parentPhone: '+91 97654 77889',
      status: 'active',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.set(doc(db, 'institutes', institute.id, 'feeLedgers', 'sample_fee_1'), {
      studentId: s1,
      studentName: 'Aarav Sharma',
      studentCode: 'STU-1001',
      parentEmail: actor.email.toLowerCase(),
      title: 'Term 1 Tuition Fee',
      structureType: 'batch',
      totalAmount: 3500,
      discountAmount: 500,
      fineAmount: 0,
      paidAmount: 2000,
      balanceAmount: 1000,
      dueDate: today,
      status: 'partial',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.set(doc(db, 'institutes', institute.id, 'feeLedgers', 'sample_fee_2'), {
      studentId: s2,
      studentName: 'Diya Nair',
      studentCode: 'STU-1002',
      parentEmail: 'meera.nair.demo@example.com',
      title: 'Term 1 Tuition Fee',
      structureType: 'batch',
      totalAmount: 3500,
      discountAmount: 0,
      fineAmount: 0,
      paidAmount: 3500,
      balanceAmount: 0,
      dueDate: today,
      status: 'paid',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.set(doc(db, 'institutes', institute.id, 'homework', 'sample_hw_1'), {
      batchId: b1,
      batchName: 'Class 10 — Morning Alpha',
      subject: 'Mathematics',
      title: 'Quadratic Equations Exercise 4.2',
      description: 'Solve questions 1 to 8 in notebook. Parent review recommended before Friday class.',
      dueDate: today,
      teacherUid: actor.uid,
      teacherName: actor.name,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.set(doc(db, 'institutes', institute.id, 'announcements', 'sample_ann_1'), {
      title: `Welcome to ${institute.name}`,
      body: 'Digital attendance registers, external fee receipts, homework, and schedules are now live for staff and parents.',
      priority: 'normal',
      targetAudience: 'all',
      authorUid: actor.uid,
      authorName: actor.name,
      createdAt: serverTimestamp(),
    });

    await batch.commit();
    await writeAuditLog(institute.id, {
      actorUid: actor.uid,
      actorName: actor.name,
      actorRole: actor.role,
      action: 'sample_data_loaded',
      targetType: 'institute',
      targetId: institute.id,
      summary: 'Loaded starter sample batches, students, fee ledgers, homework, and announcement',
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateInstituteDetails(
  instituteId: string,
  actor: { uid: string; name: string; role: UserRole },
  input: {
    name: string;
    branchName: string;
    sessionLabel: string;
    phone?: string;
    email?: string;
    orgCode?: string;
  }
): Promise<void> {
  const path = `institutes/${instituteId}`;
  try {
    await updateDoc(doc(db, 'institutes', instituteId), {
      name: input.name.trim(),
      branchName: input.branchName.trim(),
      sessionLabel: input.sessionLabel.trim(),
      ...(input.phone !== undefined ? { phone: input.phone.trim() } : {}),
      ...(input.email !== undefined ? { email: input.email.trim() } : {}),
      updatedAt: serverTimestamp(),
    });
    if (input.orgCode) {
      await setDoc(doc(db, 'orgDirectory', input.orgCode), {
        instituteId,
        instituteName: input.name.trim(),
        orgCode: input.orgCode,
        updatedAt: serverTimestamp(),
      });
    }
    await writeAuditLog(instituteId, {
      actorUid: actor.uid,
      actorName: actor.name,
      actorRole: actor.role,
      action: 'institute_updated',
      targetType: 'institute',
      targetId: instituteId,
      summary: `Updated institute details (${input.name.trim()}, ${input.branchName.trim()})`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export function extractTeacherInviteToken(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    if (trimmed.includes('://') || trimmed.includes('teacherInvite=')) {
      const url = trimmed.includes('://')
        ? new URL(trimmed)
        : new URL(`https://eduman.local/${trimmed.startsWith('?') ? trimmed : `?${trimmed}`}`);
      const param = url.searchParams.get('teacherInvite');
      return param ? sanitizeId(param) : null;
    }
  } catch {
    // Fallback to raw token sanitization
  }
  const clean = sanitizeId(trimmed);
  return clean.length >= 6 ? clean : null;
}

export async function createTeacherInviteLink(
  institute: Institute,
  actor: { uid: string; name: string; role: UserRole },
  input: {
    intendedName: string;
    department?: string;
    subjects?: string;
  }
): Promise<TeacherInviteLink> {
  const tokenId = sanitizeId(
    `TCH_${Date.now().toString(36).toUpperCase()}_${Math.random().toString(36).slice(2, 8).toUpperCase()}`
  );
  const path = `teacherInviteLinks/${tokenId}`;
  const payload = {
    instituteId: institute.id,
    instituteName: institute.name,
    orgCode: institute.orgCode,
    intendedName: input.intendedName.trim().slice(0, 120),
    ...(input.department?.trim() ? { department: input.department.trim().slice(0, 100) } : {}),
    ...(input.subjects?.trim() ? { subjects: input.subjects.trim().slice(0, 200) } : {}),
    role: 'teacher' as const,
    status: 'active' as const,
    createdByUid: actor.uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'teacherInviteLinks', tokenId), payload);
    batch.set(doc(db, 'institutes', institute.id, 'teacherInvites', tokenId), payload);
    await batch.commit();

    await writeAuditLog(institute.id, {
      actorUid: actor.uid,
      actorName: actor.name,
      actorRole: actor.role,
      action: 'teacher_invite_link_created',
      targetType: 'teacherInvite',
      targetId: tokenId,
      summary: `Generated teacher request link for ${input.intendedName.trim()}`,
    });

    return {
      id: tokenId,
      instituteId: institute.id,
      instituteName: institute.name,
      orgCode: institute.orgCode,
      intendedName: input.intendedName.trim(),
      department: input.department?.trim() || undefined,
      subjects: input.subjects?.trim() || undefined,
      role: 'teacher',
      status: 'active',
      createdByUid: actor.uid,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function revokeTeacherInviteLink(
  instituteId: string,
  tokenId: string,
  actor: { uid: string; name: string; role: UserRole }
): Promise<void> {
  const path = `institutes/${instituteId}/teacherInvites/${tokenId}`;
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'teacherInviteLinks', tokenId), {
      status: 'revoked',
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'institutes', instituteId, 'teacherInvites', tokenId), {
      status: 'revoked',
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
    await writeAuditLog(instituteId, {
      actorUid: actor.uid,
      actorName: actor.name,
      actorRole: actor.role,
      action: 'teacher_invite_link_revoked',
      targetType: 'teacherInvite',
      targetId: tokenId,
      summary: `Revoked teacher request link (${tokenId})`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function lookupTeacherInviteLink(
  rawTokenOrUrl: string
): Promise<TeacherInviteLink | null> {
  const tokenId = extractTeacherInviteToken(rawTokenOrUrl);
  if (!tokenId) return null;
  const path = `teacherInviteLinks/${tokenId}`;
  try {
    const snap = await getDoc(doc(db, 'teacherInviteLinks', tokenId));
    if (!snap.exists()) return null;
    const data = snap.data();
    return {
      id: snap.id,
      instituteId: data.instituteId,
      instituteName: data.instituteName,
      orgCode: data.orgCode,
      intendedName: data.intendedName,
      department: data.department,
      subjects: data.subjects,
      role: 'teacher',
      status: data.status,
      createdByUid: data.createdByUid,
      claimedByUid: data.claimedByUid,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function claimTeacherInviteLink(
  user: User,
  inviteLink: TeacherInviteLink
): Promise<void> {
  if (inviteLink.status !== 'active') {
    throw new Error(`This teacher request link is ${inviteLink.status} and cannot be used.`);
  }
  const emailLower = (user.email || '').trim().toLowerCase();
  if (!emailLower) {
    throw new Error('A verified email account is required to accept a teacher request link.');
  }
  const displayName = (user.displayName || inviteLink.intendedName || emailLower.split('@')[0] || 'Teacher').slice(0, 120);
  const instId = inviteLink.instituteId;
  const path = `institutes/${instId}/members/${user.uid}`;

  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'teacherInviteLinks', inviteLink.id), {
      status: 'claimed',
      claimedByUid: user.uid,
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'institutes', instId, 'teacherInvites', inviteLink.id), {
      status: 'claimed',
      claimedByUid: user.uid,
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'userMemberships', user.uid, 'institutes', instId), {
      instituteId: instId,
      instituteName: inviteLink.instituteName,
      orgCode: inviteLink.orgCode,
      role: 'teacher',
      status: 'active',
      inviteTokenId: inviteLink.id,
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'institutes', instId, 'members', user.uid), {
      uid: user.uid,
      email: emailLower,
      displayName,
      role: 'teacher',
      ...(inviteLink.department ? { department: inviteLink.department } : {}),
      ...(inviteLink.subjects ? { subjects: inviteLink.subjects } : {}),
      status: 'active',
      inviteTokenId: inviteLink.id,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();

    await setActiveInstitutePreference(user.uid, instId);
    await writeAuditLog(instId, {
      actorUid: user.uid,
      actorName: displayName,
      actorRole: 'teacher',
      action: 'teacher_invite_claimed',
      targetType: 'member',
      targetId: user.uid,
      summary: `${displayName} joined as Teacher via invite request link`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function joinInstituteAsParentByOrgCode(
  user: User,
  orgCodeInput: string
): Promise<{ instituteId: string; instituteName: string; alreadyMember?: boolean }> {
  const cleanCode = orgCodeInput.trim().toUpperCase();
  if (!/^[A-Z0-9-]+$/.test(cleanCode) || cleanCode.length < 3) {
    throw new Error('Enter a valid Organisation Code (e.g. EDM-8K4P2M).');
  }
  const emailLower = (user.email || '').trim().toLowerCase();
  if (!emailLower) {
    throw new Error('Verified email required to join as a Parent.');
  }
  const dirPath = `orgDirectory/${cleanCode}`;
  let instituteId = '';
  let instituteName = '';
  let orgCode = cleanCode;

  try {
    const dirSnap = await getDoc(doc(db, 'orgDirectory', cleanCode));
    if (!dirSnap.exists()) {
      throw new Error(`No institute found for Organisation Code "${cleanCode}". Check with your institute admin.`);
    }
    const dirData = dirSnap.data();
    instituteId = dirData.instituteId;
    instituteName = dirData.instituteName;
    orgCode = dirData.orgCode;
  } catch (error) {
    if (error instanceof Error && error.message.startsWith('No institute found')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.GET, dirPath);
  }

  const existingSnap = await getDoc(doc(db, 'userMemberships', user.uid, 'institutes', instituteId));
  if (existingSnap.exists()) {
    await setActiveInstitutePreference(user.uid, instituteId);
    return { instituteId, instituteName, alreadyMember: true };
  }

  const displayName = (user.displayName || emailLower.split('@')[0] || 'Parent').slice(0, 120);
  const path = `institutes/${instituteId}/members/${user.uid}`;
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'userMemberships', user.uid, 'institutes', instituteId), {
      instituteId,
      instituteName,
      orgCode,
      role: 'parent',
      status: 'active',
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'institutes', instituteId, 'members', user.uid), {
      uid: user.uid,
      email: emailLower,
      displayName,
      role: 'parent',
      status: 'active',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
    await setActiveInstitutePreference(user.uid, instituteId);
    return { instituteId, instituteName };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteUserAccountData(
  user: User,
  memberships: UserMembership[]
): Promise<void> {
  if (user.isAnonymous) return;
  for (const m of memberships) {
    try {
      await deleteDoc(doc(db, 'userMemberships', user.uid, 'institutes', m.instituteId));
    } catch {
      // Continue cleanup across memberships
    }
    try {
      await deleteDoc(doc(db, 'institutes', m.instituteId, 'members', user.uid));
    } catch {
      // Continue cleanup
    }
  }
  try {
    await deleteDoc(doc(db, 'userProfiles', user.uid));
  } catch {
    // Allow auth deletion even if profile was never persisted
  }
}

export function createGuestWorkspace(role: UserRole): {
  instituteId: string;
  memberships: UserMembership[];
  workspace: InstituteWorkspaceData;
} {
  const today = new Date().toISOString().slice(0, 10);
  const instituteId = 'guest_demo_institute';
  const institute: Institute = {
    id: instituteId,
    name: 'Horizon Scholars Academy (Guest Preview)',
    orgCode: 'EDM-DEMO26',
    ownerUid: 'guest_owner',
    branchName: 'Main Campus',
    sessionLabel: '2026–27',
    phone: '+91 98200 11223',
    email: 'office@horizonscholars.example',
    planTier: 'growth_inr',
  };

  const memberships: UserMembership[] = [
    {
      instituteId,
      instituteName: institute.name,
      orgCode: institute.orgCode,
      role,
      status: 'active',
    },
  ];

  const allStudents: Student[] = [
    {
      id: 'guest_stu_1',
      studentCode: 'STU-1001',
      fullName: 'Aarav Sharma',
      batchIds: ['guest_b1'],
      batchNames: ['Class 10 — Morning Alpha'],
      parentName: 'Rajesh Sharma',
      parentEmail: 'parent.demo@eduman.app',
      parentPhone: '+91 98201 11223',
      customNotes: 'Scholarship Cohort',
      status: 'active',
    },
    {
      id: 'guest_stu_2',
      studentCode: 'STU-1002',
      fullName: 'Diya Nair',
      batchIds: ['guest_b1', 'guest_b2'],
      batchNames: ['Class 10 — Morning Alpha', 'Class 12 — JEE Evening'],
      parentName: 'Meera Nair',
      parentEmail: 'meera.nair@example.com',
      parentPhone: '+91 98450 33445',
      status: 'active',
    },
    {
      id: 'guest_stu_3',
      studentCode: 'STU-1003',
      fullName: 'Rohan Kulkarni',
      batchIds: ['guest_b2'],
      batchNames: ['Class 12 — JEE Evening'],
      parentName: 'Suresh Kulkarni',
      parentEmail: 'suresh.kulkarni@example.com',
      parentPhone: '+91 97654 77889',
      status: 'active',
    },
  ];

  const isParent = role === 'parent';
  const visibleStudents = isParent ? [allStudents[0]] : allStudents;

  const workspace: InstituteWorkspaceData = {
    institute,
    members: [
      {
        id: 'guest_owner',
        uid: 'guest_owner',
        email: 'director@horizonscholars.example',
        displayName: 'Ananya Deshmukh',
        role: 'owner',
        department: 'Administration',
        status: 'active',
      },
      {
        id: 'guest_teacher_1',
        uid: 'guest_teacher_1',
        email: 'kavita.rao@horizonscholars.example',
        displayName: 'Dr. Kavita Rao',
        role: 'teacher',
        department: 'Science',
        qualification: 'Ph.D. Physics',
        subjects: 'Physics, Mechanics',
        phone: '+91 98190 44556',
        status: 'active',
      },
      {
        id: 'guest_teacher_2',
        uid: 'guest_teacher_2',
        email: 'vikram.joshi@horizonscholars.example',
        displayName: 'Prof. Vikram Joshi',
        role: 'teacher',
        department: 'Mathematics',
        qualification: 'M.Sc. Mathematics',
        subjects: 'Algebra, Calculus',
        phone: '+91 98220 55667',
        status: 'active',
      },
    ],
    invites: [],
    teacherInvites:
      role === 'owner' || role === 'admin'
        ? [
            {
              id: 'TCH_DEMO_INVITE',
              instituteId,
              instituteName: institute.name,
              orgCode: institute.orgCode,
              intendedName: 'Neha Verma',
              department: 'Chemistry',
              subjects: 'Organic Chemistry',
              role: 'teacher',
              status: 'active',
              createdByUid: 'guest_owner',
            },
          ]
        : [],
    batches: [
      {
        id: 'guest_b1',
        name: 'Class 10 — Morning Alpha',
        courseName: 'CBSE Foundation',
        subject: 'Mathematics',
        teacherUid: 'guest_teacher_2',
        teacherName: 'Prof. Vikram Joshi',
        room: 'Room 101',
        scheduleSummary: 'Mon · Wed · Fri 08:00–09:30',
        academicSession: '2026–27',
        defaultFeeAmount: 3500,
        status: 'active',
      },
      {
        id: 'guest_b2',
        name: 'Class 12 — JEE Evening',
        courseName: 'Science & Coaching',
        subject: 'Physics',
        teacherUid: 'guest_teacher_1',
        teacherName: 'Dr. Kavita Rao',
        room: 'Lab 2',
        scheduleSummary: 'Tue · Thu · Sat 17:00–18:30',
        academicSession: '2026–27',
        defaultFeeAmount: 5500,
        status: 'active',
      },
    ],
    students: visibleStudents,
    attendanceSessions: [
      {
        id: `${today}_guest_b1`,
        batchId: 'guest_b1',
        batchName: 'Class 10 — Morning Alpha',
        date: today,
        status: 'finalized',
        totalStudents: 2,
        presentCount: 2,
        absentCount: 0,
        lateCount: 0,
        reviewedByUid: 'guest_teacher_2',
        reviewedByName: 'Prof. Vikram Joshi',
      },
    ],
    attendanceEntries: [
      {
        id: `${today}_guest_b1_guest_stu_1`,
        sessionId: `${today}_guest_b1`,
        batchId: 'guest_b1',
        batchName: 'Class 10 — Morning Alpha',
        date: today,
        studentId: 'guest_stu_1',
        studentName: 'Aarav Sharma',
        studentCode: 'STU-1001',
        parentEmail: 'parent.demo@eduman.app',
        status: 'present',
        sessionStatus: 'finalized',
        markedByUid: 'guest_teacher_2',
      },
    ],
    leaveRequests: [
      {
        id: 'guest_lv_1',
        requesterType: 'staff',
        subjectId: 'guest_teacher_1',
        subjectName: 'Dr. Kavita Rao',
        parentEmail: 'kavita.rao@horizonscholars.example',
        startDate: today,
        endDate: today,
        reason: 'University exam invigilation duty',
        status: 'pending',
        createdByUid: 'guest_teacher_1',
      },
    ],
    feeLedgers: [
      {
        id: 'guest_fee_1',
        studentId: 'guest_stu_1',
        studentName: 'Aarav Sharma',
        studentCode: 'STU-1001',
        parentEmail: 'parent.demo@eduman.app',
        title: 'Term 1 Tuition Fee',
        structureType: 'batch',
        totalAmount: 3500,
        discountAmount: 500,
        fineAmount: 0,
        paidAmount: 2000,
        balanceAmount: 1000,
        dueDate: today,
        status: 'partial',
      },
      ...(!isParent
        ? [
            {
              id: 'guest_fee_2',
              studentId: 'guest_stu_2',
              studentName: 'Diya Nair',
              studentCode: 'STU-1002',
              parentEmail: 'meera.nair@example.com',
              title: 'Term 1 Tuition Fee',
              structureType: 'batch' as const,
              totalAmount: 3500,
              discountAmount: 0,
              fineAmount: 0,
              paidAmount: 3500,
              balanceAmount: 0,
              dueDate: today,
              status: 'paid' as const,
            },
          ]
        : []),
    ],
    feePayments: [
      {
        id: 'guest_pay_1',
        feeId: 'guest_fee_1',
        studentId: 'guest_stu_1',
        studentName: 'Aarav Sharma',
        parentEmail: 'parent.demo@eduman.app',
        receiptNo: 'RCPT-482910',
        amount: 2000,
        method: 'upi',
        referenceNote: 'External UPI Ref #4489',
        collectedByUid: 'guest_owner',
        collectedByName: 'Ananya Deshmukh',
        paidDate: today,
      },
    ],
    homework: [
      {
        id: 'guest_hw_1',
        batchId: 'guest_b1',
        batchName: 'Class 10 — Morning Alpha',
        subject: 'Mathematics',
        title: 'Quadratic Equations Exercise 4.2',
        description: 'Solve questions 1 to 8 in notebook. Parents review before Friday.',
        dueDate: today,
        teacherUid: 'guest_teacher_2',
        teacherName: 'Prof. Vikram Joshi',
      },
    ],
    studyMaterials: [
      {
        id: 'guest_mat_1',
        batchId: 'guest_b1',
        batchName: 'Class 10 — Morning Alpha',
        subject: 'Mathematics',
        title: 'Formula Sheet: Algebra & Quadratics',
        summary: 'Concise 2-page revision summary for board preparation.',
        fileType: 'pdf',
        uploadedByUid: 'guest_teacher_2',
        uploadedByName: 'Prof. Vikram Joshi',
      },
    ],
    exams: [
      {
        id: 'guest_ex_1',
        batchId: 'guest_b1',
        batchName: 'Class 10 — Morning Alpha',
        title: 'Unit Test 1 — Algebra',
        subject: 'Mathematics',
        examDate: today,
        maxMarks: 50,
        passingMarks: 18,
        status: 'published',
        createdByUid: 'guest_teacher_2',
      },
    ],
    examMarks: [
      {
        id: 'guest_mark_1',
        examId: 'guest_ex_1',
        examTitle: 'Unit Test 1 — Algebra',
        batchId: 'guest_b1',
        studentId: 'guest_stu_1',
        studentName: 'Aarav Sharma',
        studentCode: 'STU-1001',
        parentEmail: 'parent.demo@eduman.app',
        marksObtained: 44,
        maxMarks: 50,
        grade: 'A',
        remarks: 'Consistent step-by-step derivations',
        published: true,
        updatedByUid: 'guest_teacher_2',
      },
    ],
    timetableSlots: [
      {
        id: 'guest_tt_1',
        batchId: 'guest_b1',
        batchName: 'Class 10 — Morning Alpha',
        dayOfWeek: 'Mon',
        startTime: '08:00',
        endTime: '09:30',
        subject: 'Mathematics',
        teacherName: 'Prof. Vikram Joshi',
        room: 'Room 101',
        slotType: 'class',
      },
      {
        id: 'guest_tt_2',
        batchId: 'guest_b2',
        batchName: 'Class 12 — JEE Evening',
        dayOfWeek: 'Tue',
        startTime: '17:00',
        endTime: '18:30',
        subject: 'Physics',
        teacherName: 'Dr. Kavita Rao',
        room: 'Lab 2',
        slotType: 'class',
      },
    ],
    calendarEvents: [
      {
        id: 'guest_cal_1',
        title: 'Monthly Parent-Teacher Review',
        eventType: 'meeting',
        eventDate: today,
        description: 'Individual progress review for Class 10 & Class 12 batches',
        createdByUid: 'guest_owner',
      },
    ],
    announcements: [
      {
        id: 'guest_ann_1',
        title: 'Welcome to Horizon Scholars Academy',
        body: 'Digital attendance registers, external fee receipts, homework, and unit test results are live.',
        priority: 'normal',
        targetAudience: 'all',
        authorUid: 'guest_owner',
        authorName: 'Ananya Deshmukh',
      },
    ],
    parentQueries: [
      {
        id: 'guest_pq_1',
        studentId: 'guest_stu_1',
        studentName: 'Aarav Sharma',
        parentUid: 'guest_parent',
        parentEmail: 'parent.demo@eduman.app',
        parentName: 'Rajesh Sharma',
        subject: 'Extra doubt-clearing session schedule',
        message: 'Could Aarav attend the Friday afternoon algebra doubt slot?',
        status: 'open',
      },
    ],
    enquiries: [],
    smsQueue: [],
    auditLogs: [],
  };

  return { instituteId, memberships, workspace };
}


