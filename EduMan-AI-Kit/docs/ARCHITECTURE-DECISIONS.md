# Architecture Direction and Decision Register

## Status

This is a proposed direction for a new application, not an implemented or verified architecture. Confirm current platform compatibility and service limits before committing to it.

## Proposed application stack

| Layer | Proposed choice | Notes |
|---|---|---|
| Web framework | Next.js + React + TypeScript | Responsive web application; not Android-native |
| Hosting/runtime | Cloudflare Workers | Validate Next.js compatibility using the current OpenNext Cloudflare adapter |
| Database | PostgreSQL, proposed Neon | Confirm free-tier limits, backups, region, and connection strategy |
| ORM | Drizzle ORM | Typed schema and migrations |
| Authentication | Better Auth | Verify current Cloudflare Workers and PostgreSQL adapter support |
| Object storage | Cloudflare R2 | Only if file uploads are needed; private access by default |
| Bot protection | Cloudflare Turnstile | Use only where it improves risk control and UX |
| Email | Resend or another approved provider | Requires verified sender/domain for production; no credentials in repo |
| Browser QA | Playwright and Chrome DevTools MCP | Optional external-agent tools; not assumed available inside AI Studio |

## Architecture principles

- Prefer a modular monolith for the first release. Do not introduce microservices without a measured need.
- Separate UI, application services/use cases, domain rules, and persistence concerns.
- Keep authorization and tenant checks in server-side application/data-access boundaries.
- Use request-scoped runtime resources where required by Workers.
- Use explicit database migrations. Never rely on ad-hoc production schema mutation.
- Use typed input/output contracts and validate untrusted input at boundaries.
- Keep external providers behind small adapters so tests can use deterministic fakes.
- Avoid coupling domain rules to a specific hosting vendor.

## Multi-tenancy

The data model must make tenant ownership explicit. Every tenant-owned entity should have an institute/tenant identifier or a documented ownership path.

For every read, update, delete, export, background job, and report:
- derive tenant access from the authenticated server-side session and authorized membership;
- validate active institute selection against that membership;
- scope database queries by tenant;
- validate related-record ownership;
- reject cross-tenant identifiers even when a caller guesses a valid ID;
- test horizontal privilege escalation attempts.

Consider PostgreSQL row-level security as an additional defence only after the connection/session model is designed correctly. RLS is not a substitute for application-level authorization.

## Decisions requiring validation

1. Confirm Neon as the PostgreSQL provider and evaluate current free plan limits.
2. Confirm Better Auth adapter compatibility with the selected Workers/OpenNext runtime.
3. Decide whether institute membership supports multiple organizations per user at launch.
4. Decide the exact student/guardian profile fields and retention policy.
5. Decide whether SMS is required in the first milestone or later.
6. Decide whether file uploads are in the first milestone; if yes, define file types, limits, malware scanning, and access policy.
7. Confirm email sender/domain and verification UX before enabling production email.
8. Define backup, restore, and incident-response ownership before real student data is imported.

## Runtime and deployment gate

Before deployment:
- confirm current Cloudflare Workers and OpenNext compatibility;
- verify Node/runtime APIs used by dependencies;
- define environment-specific variables and secrets;
- run production build and worker preview locally;
- run database migrations against a disposable staging database;
- verify auth callbacks, cookies, redirects, and email flows on the deployed preview;
- test tenant isolation and role permissions;
- document rollback and recovery procedures.

Do not claim compatibility based only on a successful Next.js build. The generated Worker must also build and run.
