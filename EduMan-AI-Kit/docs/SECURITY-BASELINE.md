# Security and Privacy Baseline

This is a minimum engineering baseline, not a claim of legal compliance or a substitute for a qualified security/privacy review.

## Identity and sessions

- Use a maintained authentication library and secure provider configuration.
- Hash passwords only through a vetted password-hashing implementation provided by the auth library.
- Use secure, HttpOnly, SameSite cookies and HTTPS in production.
- Protect account recovery and email/phone verification flows against abuse.
- Rate-limit login, signup, password reset, verification, and invitation endpoints.
- Do not reveal whether an email address exists where that enables account enumeration.
- Revoke sessions after credential changes and account disablement as appropriate.

## Authorization

- Enforce authorization on the server for every protected operation.
- Use deny-by-default permissions.
- Check tenant membership and resource ownership for every query and mutation.
- Prevent IDOR/BOLA: never assume a guessed record ID is authorized.
- Apply the same checks to exports, background jobs, scheduled tasks, file downloads, and reports.
- Test privilege boundaries across Owner, Admin, Manager, Teacher, Parent, Accountant, and Receptionist roles.
- Custom roles must not be able to grant permissions beyond the delegating user's authority.

## Multi-tenant isolation

- Resolve the active institute from an authenticated, validated membership.
- Never trust a client-provided tenant ID by itself.
- Scope all tenant-owned database operations.
- Validate both the target record and every related record belong to the same authorized tenant.
- Test cross-tenant read, update, delete, search, export, and attachment access.
- Consider database-level controls as defence in depth.

## Student and parent data

- Collect only fields necessary for documented product workflows.
- Define access by role and relationship, not by broad institute membership alone.
- Do not expose one parent's data to another parent.
- Avoid putting student names, contact details, or sensitive records in URLs, logs, analytics, or error messages.
- Define retention, correction, export, and deletion workflows.
- Provide clear privacy notices and obtain appropriate permissions/consents for the intended use.
- Treat minors' data with heightened care. Obtain qualified legal review for applicable Indian privacy requirements, including the DPDP framework and any rules in force at launch.

## Application security

- Validate and normalize untrusted input.
- Use parameterized database queries/ORM-safe APIs.
- Protect against XSS, CSRF, injection, SSRF, open redirects, insecure file uploads, and mass assignment.
- Apply secure headers and a considered Content Security Policy.
- Use least-privilege service credentials.
- Keep dependencies patched and review supply-chain risk.
- Never execute untrusted uploaded files or user-provided code.
- Do not put secrets in client code, source control, logs, prompts, screenshots, or public artifacts.

## Auditability

Audit sensitive events such as:
- role and permission changes;
- student/guardian relationship changes;
- attendance submission and correction;
- fee entry, correction, and receipt generation;
- account access and security events;
- exports and bulk actions.

Audit logs should be tamper-resistant enough for the product's risk level, access-controlled, and free of unnecessary personal data.

## Security release gate

Before real data or production use:
- review threat model and data flows;
- verify tenant isolation tests;
- verify role/relationship authorization tests;
- review authentication/session configuration;
- scan dependencies and build artifacts;
- review file upload/download controls if present;
- test rate limits and abuse cases;
- verify backups and restore procedure;
- review privacy notice, consent, retention, and incident-response process;
- obtain an independent security review appropriate to the deployment risk.

Do not describe the system as “fully secure” or “DPDP compliant” without evidence and qualified review.
