# EduMan Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **Multi-Institute Tenant Isolation**: Every operational entity lives under `/institutes/{instituteId}/...` and is inaccessible unless the caller is an active member in `/institutes/{instituteId}/members/{uid}` or the Super Admin.
2. **No Self-Assigned Role Escalation**: A user cannot assign themselves `owner`, `admin`, `teacher`, `accountant`, `manager`, or `receptionist` on an existing institute unless they are the institute's `ownerUid` or hold an explicit email-verified invite in `/institutes/{instituteId}/invites/{inviteId}`.
3. **Parent-Scoped Student Access**: Parents can only read `students`, `attendanceEntries`, `feeLedgers`, `feePayments`, `examMarks`, and `parentQueries` where `parentEmail == request.auth.token.email` and `email_verified == true`. Parents cannot mutate student, attendance, fee, or exam records.
4. **Attendance & Exam Publication Gates**: Parents cannot read unfinalized (`draft`) `attendanceEntries` or unpublished (`published == false`) `examMarks`.
5. **PII Isolation**: `/userProfiles/{uid}` and `/userMemberships/{uid}/...` are readable only by `request.auth.uid == uid` or Super Admin.
6. **Immutable Audit Trail**: `/institutes/{instituteId}/auditLogs/{logId}` entries are append-only (`update` and `delete` denied for all users).
7. **Verified Email & Server Time**: All writes require `request.auth.token.email_verified == true` and strict server-timestamp enforcement (`createdAt == request.time`, `updatedAt == request.time`).

## 2. Dirty Dozen Payloads (Must Return PERMISSION_DENIED)
1. Unauthenticated read/write to `/institutes/{instituteId}/students/{studentId}`.
2. User A creating a `userProfile/{userB}` document for another UID.
3. Parent adding a shadow field `{ isAdmin: true }` when creating a `parentQueries` document.
4. Parent attempting to list all `/institutes/{instituteId}/students` without `parentEmail == auth.token.email`.
5. Parent attempting to read a `draft` `attendanceEntries` record before teacher finalization.
6. Parent attempting to read an unpublished `examMarks` record (`published: false`).
7. Teacher attempting to create or update a `feeLedgers` or `feePayments` record.
8. Accountant attempting to modify `examMarks` or `attendanceSessions`.
9. User claiming an invite for `other@example.com` with `email_verified: false` or mismatched email.
10. Attacker passing a 500-char junk string as `{studentId}` path variable (`isValidId` guard).
11. User attempting to update `auditLogs/{logId}` to erase history.
12. User attempting to backdate `createdAt` or mutate `ownerUid` on an existing `institute`.
