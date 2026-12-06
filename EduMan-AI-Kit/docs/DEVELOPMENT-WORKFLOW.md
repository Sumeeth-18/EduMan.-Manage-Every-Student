# Development Workflow

## Phase 0 — Workspace and requirements audit

- Inspect the actual workspace and uploaded artifacts.
- Confirm framework/runtime and existing files; do not assume a scaffold.
- Resolve critical product and architecture questions.
- Produce a route/module map, data model proposal, role-permission matrix, and milestone plan.
- Wait for owner approval.

## Phase 1 — Foundation

- Create the minimal Next.js + TypeScript application only after approval.
- Establish linting, formatting, type checking, tests, and environment validation.
- Establish design tokens and accessible primitives.
- Add database schema/migration workflow.
- Add authentication foundation and tenant membership model.
- Verify local and Worker runtime assumptions.

## Phase 2 — Authorization and core domain

- Implement server-side authorization helpers.
- Implement institute/branch and user membership.
- Implement student and guardian relationships.
- Add tenant isolation tests before adding broad modules.

## Phase 3 — Core workflows

Implement modules in owner-approved order. Each module includes UI, domain logic, server validation, persistence, authorization, error states, audit events, and tests.

## Phase 4 — Integrations

Add email/SMS/storage only after provider decisions, credentials, consent, and test-mode behavior are approved. Keep external integrations behind adapters.

## Phase 5 — QA and release readiness

- Run unit, integration, and end-to-end tests.
- Run browser checks where tools are available.
- Review accessibility, responsive behavior, security, tenant isolation, and privacy.
- Build the production application and Cloudflare Worker.
- Test migrations on staging.
- Document deployment, rollback, backups, and operational ownership.

## Change-control rules

- Inspect before editing.
- Keep changes focused.
- Avoid unrelated rewrites.
- Ask before destructive operations, external account changes, paid services, or production deployment.
- Do not overwrite owner-provided assets or requirements.
- Report exact verification evidence.
