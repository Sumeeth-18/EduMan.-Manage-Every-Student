# Testing and QA Strategy

## Test pyramid

1. **Unit tests:** domain rules, permission decisions, validation, calculations, formatting.
2. **Integration tests:** database repositories, transactions, auth adapters, tenant-scoped services.
3. **End-to-end tests:** critical user journeys across roles.
4. **Manual exploratory checks:** visual quality, accessibility, edge cases, and workflows that automation does not cover.

## Critical test areas

### Authentication
- signup/invitation and verification;
- login/logout;
- password recovery;
- session expiry and revocation;
- unauthorized access.

### Tenant isolation
- same role in two different institutes;
- user switches between authorized institutes;
- forged tenant IDs;
- guessed record IDs from another tenant;
- cross-tenant search, export, report, and file access.

### Role and relationship permissions
- each role can access only its allowed workflows;
- parent sees only linked student records and permitted fields;
- teacher sees only assigned classes/students where required;
- custom roles cannot escalate privileges.

### Attendance
- default-present register is not silently submitted;
- unreviewed register remains draft;
- explicit review and submission records actor/time;
- correction requires authorization and creates audit history.

### Fees
- amount precision;
- duplicate submission handling;
- correct outstanding balance calculation;
- receipt access restrictions;
- corrections are auditable;
- no payment gateway assumptions.

### UI quality
- responsive layout at narrow and wide widths;
- keyboard-only operation;
- focus order and visible focus;
- form labels and validation;
- empty/loading/error/success states;
- long names, long labels, zero records, large counts, and unusual input;
- no horizontal overflow.

## Browser QA

Use a real browser automation tool only if it is available and actually connected.
- Playwright should navigate, interact, and assert outcomes.
- Chrome DevTools can inspect console errors, failed requests, runtime state, and performance.
- Do not infer “no console errors” if the console was not inspected.
- Keep screenshots/videos as evidence only when the environment supports capture.
- Re-run affected flows after fixes.

The `mcp/` directory contains optional configuration templates for a compatible external MCP client. AI Studio's built-in preview is useful for visual/manual checks but is not automatically equivalent to autonomous Playwright/DevTools MCP access.

## Definition of Done

A task is complete only when:
- acceptance criteria are met;
- relevant tests pass after the final edit;
- permissions and tenant boundaries are covered for protected functionality;
- responsive and accessibility checks are performed for UI changes;
- migrations and rollback implications are documented;
- no secrets or debug artifacts were introduced;
- limitations and unverified checks are explicitly reported.
