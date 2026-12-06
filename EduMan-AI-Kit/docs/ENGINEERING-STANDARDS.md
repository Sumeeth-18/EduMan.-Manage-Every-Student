# Engineering Standards

## General

- TypeScript strict mode; avoid `any`. Use `unknown` and narrow safely at boundaries.
- Keep modules cohesive and small. Avoid both giant components and unnecessary abstraction layers.
- Use clear naming and explicit types for domain concepts.
- Do not use `// @ts-ignore` or disable lint rules to silence errors without documented justification.
- No dead code, duplicate implementations, unused dependencies, or commented-out feature blocks.
- Keep secrets and local environment files out of Git.
- Never log passwords, tokens, session cookies, student personal data, or sensitive parent details.

## Application structure

Use a structure that separates:
- route/page composition;
- reusable UI components;
- domain types and validation schemas;
- application use cases/services;
- persistence/repositories;
- external provider adapters;
- authentication and authorization;
- tests and fixtures.

Do not create layers that merely forward calls without adding policy, validation, or meaningful separation.

## Data and database

- Use explicit migrations for every schema change.
- Add foreign keys, unique constraints, indexes, and check constraints where they encode real invariants.
- Use transactions for multi-step operations that must succeed or fail together.
- Use decimal/numeric-safe handling for money; never use floating-point arithmetic for currency.
- Store timestamps consistently (UTC in persistence) and format for the user's locale/time zone.
- Define deletion, archival, and retention behavior before implementing destructive operations.
- Avoid N+1 queries and unbounded list endpoints.
- Paginate large lists and enforce maximum page sizes.
- Never trust a tenant ID supplied by the browser without server-side membership validation.

## API and server actions

- Validate every input on the server.
- Authenticate and authorize every protected operation.
- Return consistent, non-sensitive error shapes.
- Avoid exposing internal stack traces or database details.
- Apply rate limits to sensitive/authentication endpoints.
- Use idempotency or duplicate-submission protection for operations where retries can create duplicate records.
- Keep external API calls behind adapters with timeouts and explicit failure handling.

## React and UI

- Keep server/client component boundaries intentional.
- Do not move secrets or privileged operations into client bundles.
- Avoid unnecessary client-side state and effects.
- Use stable keys and predictable form state.
- Handle loading, error, empty, and success states.
- Ensure controls have accessible labels and keyboard behavior.
- Avoid giant files and deeply nested conditional rendering.

## Error handling and observability

- Fail safely and preserve data.
- Give users actionable messages without leaking internals.
- Log structured operational events with correlation IDs where useful.
- Redact or omit personal and secret data.
- Capture audit events for sensitive administrative actions.
- Do not add telemetry that collects personal data without a clear purpose and appropriate disclosure.

## Dependencies

Before adding a dependency:
1. confirm it is necessary;
2. inspect maintenance, license, security advisories, compatibility, and bundle/runtime impact;
3. prefer existing dependencies or platform APIs when equivalent;
4. document why it is needed.

Pin or lock dependencies reproducibly. Review lockfile changes.
