export type UserRole =
  | 'owner'
  | 'admin'
  | 'manager'
  | 'teacher'
  | 'parent'
  | 'accountant'
  | 'receptionist';

export type PlanTier = 'starter_free' | 'growth_inr' | 'multi_branch_pro';

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  themePreference: 'light' | 'dark';
  activeInstituteId?: string;
}

export interface UserMembership {
  instituteId: string;
  instituteName: string;
  orgCode: string;
  role: UserRole;
  status: 'active' | 'suspended';
}

export interface Institute {
  id: string;
  name: string;
  orgCode: string;
  ownerUid: string;
  branchName: string;
  sessionLabel: string;
  phone?: string;
  email?: string;
  planTier: PlanTier;
}

export interface InstituteMember {
  id: string;
  uid: string;
  email: string;
  displayName: string;
  role: UserRole;
  department?: string;
  qualification?: string;
  subjects?: string;
  phone?: string;
  status: 'active' | 'suspended';
}

export interface MemberInvite {
  id: string;
  email: string;
  displayName: string;
  role: Exclude<UserRole, 'owner'>;
  invitedByUid: string;
  status: 'pending' | 'claimed' | 'revoked';
}

export interface Batch {
  id: string;
  name: string;
  courseName: string;
  subject: string;
  teacherUid?: string;
  teacherName: string;
  room?: string;
  scheduleSummary?: string;
  academicSession: string;
  defaultFeeAmount: number;
  status: 'active' | 'archived';
}

export interface Student {
  id: string;
  studentCode: string;
  fullName: string;
  batchIds: string[];
  batchNames: string[];
  parentName: string;
  parentEmail: string;
  parentPhone: string;
  customNotes?: string;
  status: 'active' | 'inactive';
}

export type AttendanceMarkStatus = 'present' | 'absent' | 'late' | 'leave';

export interface AttendanceSession {
  id: string;
  batchId: string;
  batchName: string;
  date: string;
  status: 'draft' | 'finalized';
  totalStudents: number;
  presentCount: number;
  absentCount: number;
  lateCount: number;
  reviewedByUid: string;
  reviewedByName: string;
}

export interface AttendanceEntry {
  id: string;
  sessionId: string;
  batchId: string;
  batchName: string;
  date: string;
  studentId: string;
  studentName: string;
  studentCode: string;
  parentEmail: string;
  status: AttendanceMarkStatus;
  sessionStatus: 'draft' | 'finalized';
  remarks?: string;
  markedByUid: string;
}

export interface LeaveRequest {
  id: string;
  requesterType: 'student' | 'staff';
  subjectId: string;
  subjectName: string;
  parentEmail: string;
  startDate: string;
  endDate: string;
  reason: string;
  status: 'pending' | 'approved' | 'rejected';
  reviewedByName?: string;
  createdByUid: string;
}

export interface FeeLedger {
  id: string;
  studentId: string;
  studentName: string;
  studentCode: string;
  parentEmail: string;
  title: string;
  structureType: 'course' | 'batch' | 'individual' | 'custom';
  totalAmount: number;
  discountAmount: number;
  fineAmount: number;
  paidAmount: number;
  balanceAmount: number;
  dueDate: string;
  status: 'pending' | 'partial' | 'paid' | 'overdue';
}

export interface FeePayment {
  id: string;
  feeId: string;
  studentId: string;
  studentName: string;
  parentEmail: string;
  receiptNo: string;
  amount: number;
  method: 'cash' | 'upi' | 'bank_transfer' | 'cheque' | 'other';
  referenceNote?: string;
  collectedByUid: string;
  collectedByName: string;
  paidDate: string;
}

export interface Homework {
  id: string;
  batchId: string;
  batchName: string;
  subject: string;
  title: string;
  description: string;
  dueDate: string;
  teacherUid: string;
  teacherName: string;
}

export interface StudyMaterial {
  id: string;
  batchId: string;
  batchName: string;
  subject: string;
  title: string;
  summary: string;
  resourceUrl?: string;
  fileType: 'pdf' | 'document' | 'link' | 'notes';
  uploadedByUid: string;
  uploadedByName: string;
}

export interface Examination {
  id: string;
  batchId: string;
  batchName: string;
  title: string;
  subject: string;
  examDate: string;
  maxMarks: number;
  passingMarks: number;
  status: 'draft' | 'published';
  createdByUid: string;
}

export interface ExamMark {
  id: string;
  examId: string;
  examTitle: string;
  batchId: string;
  studentId: string;
  studentName: string;
  studentCode: string;
  parentEmail: string;
  marksObtained: number;
  maxMarks: number;
  grade: string;
  remarks?: string;
  published: boolean;
  updatedByUid: string;
}

export interface TimetableSlot {
  id: string;
  batchId: string;
  batchName: string;
  dayOfWeek: 'Mon' | 'Tue' | 'Wed' | 'Thu' | 'Fri' | 'Sat' | 'Sun';
  startTime: string;
  endTime: string;
  subject: string;
  teacherName: string;
  room: string;
  slotType: 'class' | 'break';
}

export interface CalendarEvent {
  id: string;
  title: string;
  eventType: 'holiday' | 'exam' | 'event' | 'meeting' | 'assignment';
  eventDate: string;
  description?: string;
  createdByUid: string;
}

export interface Announcement {
  id: string;
  title: string;
  body: string;
  priority: 'normal' | 'emergency';
  targetAudience: 'all' | 'parents' | 'staff';
  authorUid: string;
  authorName: string;
}

export interface ParentQuery {
  id: string;
  studentId: string;
  studentName: string;
  parentUid: string;
  parentEmail: string;
  parentName: string;
  subject: string;
  message: string;
  reply?: string;
  repliedByName?: string;
  status: 'open' | 'replied';
}

export interface Enquiry {
  id: string;
  prospectiveName: string;
  parentName: string;
  phone: string;
  interestedCourse: string;
  notes?: string;
  status: 'new' | 'contacted' | 'enrolled' | 'closed';
  createdByUid: string;
}

export interface SmsMessage {
  id: string;
  studentId: string;
  studentName: string;
  parentName: string;
  parentPhone: string;
  messageType:
    | 'fee_reminder'
    | 'attendance'
    | 'exam_result'
    | 'announcement'
    | 'timetable'
    | 'account_setup';
  body: string;
  status: 'draft' | 'approved' | 'logged_simulated' | 'failed';
  createdByUid: string;
  approvedByUid?: string;
  approvedByName?: string;
}

export interface AuditLog {
  id: string;
  actorUid: string;
  actorName: string;
  actorRole: string;
  action: string;
  targetType: string;
  targetId: string;
  summary: string;
}

export interface PlanRequest {
  id: string;
  instituteId: string;
  instituteName: string;
  requestedTier: PlanTier;
  notes?: string;
  requestedByUid: string;
  status: 'pending' | 'approved' | 'rejected';
}

export interface TeacherInviteLink {
  id: string;
  instituteId: string;
  instituteName: string;
  orgCode: string;
  intendedName: string;
  department?: string;
  subjects?: string;
  role: 'teacher';
  status: 'active' | 'claimed' | 'revoked';
  createdByUid: string;
  claimedByUid?: string;
}

export type NavSection =
  | 'overview'
  | 'teachers'
  | 'students'
  | 'attendance'
  | 'fees'
  | 'academics'
  | 'schedule'
  | 'communication'
  | 'reports'
  | 'ai'
  | 'settings';
