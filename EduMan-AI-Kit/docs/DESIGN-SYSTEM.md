# EduMan Design System

## Brand foundation

EduMan should feel trustworthy, calm, precise, and operationally efficient. It is an education administration product—not a children's game, a generic fintech dashboard, or a glassmorphism showcase.

### Existing brand direction to preserve

- Primary blue: `#204E72`
- Secondary green: `#3F6038`
- Dark carbon: `#111111`
- White/light surfaces for the main workspace
- Typography direction: Inter for interface text; Calistoga for selected display/heading moments; Space Mono for identifiers or compact technical metadata.

Treat these as starting brand decisions. Validate contrast and actual font availability/licensing before implementation. Do not invent extra brand colors without defining semantic roles.

## Visual language

- Clear hierarchy, generous but disciplined spacing, crisp alignment.
- Light, neutral working surfaces with restrained brand-color emphasis.
- Strong typography and readable data density.
- Use color semantically: primary action, success, warning, destructive, informational, neutral.
- Use a consistent icon family (prefer Lucide or an already-installed icon set). Never use emoji as interface icons.
- Avoid gratuitous gradients, oversized rounded cards, glass effects on every surface, excessive shadows, and decorative backgrounds.
- Glassy UI may be used selectively for a specific visual purpose, not as the default surface system.
- No fake graphs, invented statistics, or placeholder records that look like live institute data.

## Layout and navigation

- Design desktop and mobile breakpoints intentionally.
- Desktop should support efficient administrative workflows: persistent navigation, clear page title/context, primary action placement, and readable tables.
- Mobile should preserve task completion, not merely shrink the desktop layout.
- Use responsive tables or intentional mobile list/card transformations; avoid clipped columns and horizontal overflow.
- Keep navigation labels clear and predictable.
- Preserve browser back/forward behavior and deep links where appropriate.

## Component standards

Create reusable, typed components for:
- buttons and action groups;
- form fields with visible labels and inline validation;
- dialogs/sheets with correct focus behavior;
- tables, sorting, filtering, pagination, and empty states;
- status badges with text labels (not color alone);
- date and amount formatting;
- navigation and breadcrumbs;
- toasts/alerts and loading states.

Prefer accessible shadcn/ui primitives where appropriate. Evaluate Glassy UI components selectively and check compatibility before adding them. Do not rebuild complex accessible controls from scratch without a strong reason.

## Forms and data entry

- Visible persistent labels; placeholders are examples, not labels.
- Group related fields and use progressive disclosure for advanced fields.
- Preserve user input after recoverable validation errors.
- Explain errors near the relevant field.
- Distinguish required and optional fields.
- Use appropriate input modes and autocomplete.
- Prevent accidental duplicate submissions.
- Confirm destructive or irreversible actions.
- Provide clear saving, saved, failed, and retry states.

## Accessibility

Target WCAG 2.2 AA where applicable:
- keyboard access for all functionality;
- visible focus indicators;
- logical heading and landmark structure;
- sufficient text and non-text contrast;
- meaningful labels and accessible names;
- screen-reader announcements for important status changes;
- reduced-motion support;
- no reliance on color alone;
- usable zoom and reflow;
- touch targets appropriate for mobile.

## Motion

Motion must explain state, hierarchy, or spatial relationships. Keep routine admin workflows fast.
- Prefer CSS transitions for simple state changes.
- Animate transform/opacity where possible.
- Respect `prefers-reduced-motion`.
- Avoid animation on high-frequency actions or data-heavy content.
- Never delay a user's ability to act for decorative motion.

## Design review checklist

- Does the screen solve the actual workflow?
- Is the primary action obvious?
- Are hierarchy, spacing, and alignment consistent?
- Does it work at narrow mobile widths and desktop?
- Are loading, empty, error, disabled, and success states designed?
- Can it be used entirely by keyboard?
- Are labels, focus, contrast, and screen-reader semantics correct?
- Does it use real data contracts rather than fake values?
- Does it look like EduMan rather than an unmodified component-library demo?
