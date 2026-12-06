# Product Scope — EduMan.

## Product definition

EduMan is a multi-institute education management platform for independent tutors, tuition/coaching centres, institutes, and organizations operating multiple branches.

**Tagline:** Manage Every Student.

The product should reduce administrative friction and make student, parent, attendance, class, and fee information reliable and easy to access for authorized staff.

## Primary actors and roles

Initial role model:
- **Owner:** institute ownership, organization-wide settings, subscription/configuration decisions if applicable, and access oversight.
- **Admin:** day-to-day institute administration.
- **Manager:** delegated operational management.
- **Teacher:** assigned academic groups, attendance, and relevant student information.
- **Parent:** access to their linked student's permitted information.
- **Accountant:** fee records and financial reporting within granted scope.
- **Receptionist:** admissions and front-desk workflows within granted scope.
- **Custom roles:** configurable permission sets, subject to a secure permission model.

Roles are not a substitute for resource-level authorization. A role alone must not grant access to every record in an institute.

## Student and parent account model

- A student is a managed person/record, not an application login identity in the initial scope.
- Parent/guardian accounts are the account holders.
- A parent may be linked to one or more students only through an explicit, authorized relationship.
- Do not assume every student has exactly one parent or that all guardians have identical permissions.
- Store only information needed for defined workflows.

## Core domain areas

The exact phase order should be approved before implementation. Candidate modules:
1. Institute and branch setup.
2. User invitations, authentication, roles, and permissions.
3. Student profiles and parent/guardian relationships.
4. Classes, batches, subjects, and teacher assignments.
5. Attendance register and attendance history.
6. Fee structures, dues, payment entries, receipts, and reports.
7. SMS communication workflows and delivery status.
8. Dashboards, search, audit history, and operational reports.

A module is not complete merely because its screen exists. It needs server-side behavior, authorization, persistence, validation, error handling, accessibility, and tests.

## Attendance invariants

- The register may preselect Present to reduce repetitive entry.
- The teacher/staff member must review the register before submission.
- A register that has not been explicitly reviewed and submitted must remain a draft/unfinalized state.
- Preserve who submitted or changed attendance and when.
- Corrections after submission should be auditable and permission-controlled.
- Do not silently convert missing data into a final attendance record.

## Fees and payment records

- EduMan records payments collected outside the application.
- No payment gateway, wallet, card processing, UPI collection, or custody of funds in the initial scope.
- Support clear amounts, dates, payment method labels, references/notes, receipts, outstanding balances, and correction history.
- Prevent duplicate or ambiguous payment entries with validation and auditability.
- Never represent a recorded payment as independently verified by a bank or payment provider unless an integration actually verifies it.

## Messaging

- SMS is the approved automated messaging channel for the initial scope.
- No automated WhatsApp messaging in the initial scope.
- Message sending must respect consent, purpose, opt-out rules, provider constraints, rate limits, and delivery-state tracking.
- Do not send real messages in development or tests. Use mocks/test credentials until explicitly approved.

## Explicit exclusions

Do not build these unless the owner changes scope:
- Payroll.
- Expenses.
- Library management.
- Transport management.
- Inventory.
- Certificate generation.
- Student homework submission.
- In-app payment gateway.
- Automated WhatsApp messaging.
- Student login accounts in the initial release.
- Paperclip or agency-agent orchestration.
- OmniRoute.

## Product quality principles

- Data integrity before convenience.
- Clear ownership and traceability for sensitive changes.
- Fast routine workflows without hiding important consequences.
- Useful empty, loading, success, validation, and error states.
- Accessible and responsive design.
- No fake analytics or sample values presented as live data.
