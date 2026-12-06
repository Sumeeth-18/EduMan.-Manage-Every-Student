# EduMan. — Manage Every Student.

**EduMan AI Project Kit**  
A product brief, AI operating manual, engineering standards, design rules, security baseline, testing playbook, and skill/MCP reference package for building a new EduMan application from scratch.

> This kit is guidance and source material. It is not the EduMan application, does not provision services, does not install dependencies, and does not contain credentials.

## What is EduMan?

EduMan is a multi-institute education management platform for tutors, tuition/coaching centres, institutes, and multi-branch education organizations. Its purpose is to help authorized staff manage student records, parent relationships, attendance, fee records, classes, and day-to-day institute operations from one dependable system.

**Product promise:** Manage Every Student.

The product should be designed as a responsive web application first. It is not an Android-native application. A mobile-friendly web experience is required; a native mobile app is not part of this initial scope.

## How to use this kit in Google AI Studio Build

1. Extract the ZIP so the folder `EduMan-AI-Kit/` is intact.
2. Upload the folder/files to the AI Studio project's supported **Artifacts / project files** area.
3. Paste the contents of [`instructions/AI-STUDIO-START-PROMPT.md`](instructions/AI-STUDIO-START-PROMPT.md) as the first instruction.
4. Ask the agent to inventory the files and confirm which ones it can actually read.
5. Require it to read `instructions/MASTER-INSTRUCTIONS.md`, `docs/PRODUCT-SCOPE.md`, `docs/ENGINEERING-STANDARDS.md`, `docs/SECURITY-BASELINE.md`, and `docs/DESIGN-SYSTEM.md` before implementation.
6. Ask for a proposed implementation plan and unresolved decisions. Do not ask it to build the whole ERP in one prompt.

**Important:** Uploading files does not guarantee automatic skill activation. AI Studio may treat these as reference artifacts rather than executable Agent Skills. The master instructions explicitly require the agent to open and use relevant files. Verify access by asking it to quote the file names it inspected and summarize their requirements.

## Folder map

| Path | Purpose |
|---|---|
| `instructions/` | AI Studio startup prompt and master operating instructions |
| `docs/PRODUCT-SCOPE.md` | Product purpose, actors, modules, constraints, and exclusions |
| `docs/ARCHITECTURE-DECISIONS.md` | Proposed architecture direction and decisions requiring validation |
| `docs/DESIGN-SYSTEM.md` | Brand foundation, visual language, UI and interaction rules |
| `docs/ENGINEERING-STANDARDS.md` | Code quality, architecture, data, API, and delivery standards |
| `docs/SECURITY-BASELINE.md` | Authentication, authorization, tenant isolation, privacy, and security gates |
| `docs/TESTING-AND-QA.md` | Test strategy and acceptance criteria |
| `docs/DEVELOPMENT-WORKFLOW.md` | Phased implementation and change-control process |
| `skills/` | EduMan-specific portable skill instructions |
| `skills/upstream/` | Unmodified skill folders from the 12 upstream repos (see each `SOURCE.txt`) |
| `references/UPSTREAM-SKILLS.md` | Official upstream skill sources, roles, and integration caveats |
| `mcp/` | Optional Playwright and Chrome DevTools MCP templates for a compatible external agent |

## Important implementation boundaries

- Build a **new application from scratch**. Do not copy old EduMan application code or assume an existing codebase is available.
- Do not invent completed features, tests, integrations, or deployment status.
- Do not add Paperclip or agency-agent orchestration.
- Do not add OmniRoute.
- No API keys, passwords, tokens, private keys, or production credentials belong in this kit or source control.
- Browser MCP configuration is optional and only works in an agent that supports MCP. Do not claim AI Studio Build can connect to arbitrary MCP servers unless the current product explicitly exposes that capability.
- Upstream skill folders are included unmodified under `skills/upstream/`, each with a `SOURCE.txt` (repo and commit) and the upstream license. Only skill folders are included, not each repo's runtime, CLI or component library. Follow each project's license and installation instructions.
- `headroomlabs-ai/headroom`, `Graphify-Labs/graphify` and `alexburlis/glassyui` ship only a skill folder here; their runtimes or component libraries are separate and not required for EduMan.
- `vercel-labs/skills` is the Skills installer repo; only its `find-skills` skill is included.
- `emilkowalski/skills` and `dickwu/apple-design-skill` both contain an `apple-design` skill; activate only one.

## Project status

This is a planning and instruction package only. It does not mean that the app, database, authentication, email, storage, tests, or Cloudflare deployment have been implemented or configured.
