# Upstream Skills, Tools, and Libraries

This file records the requested upstream sources and how they fit EduMan. It is a reference registry, not proof that the upstream packages are installed or active. Verify the current default branch, license, compatibility, and file layout before importing.

## Included upstream skills

The skill files below are copied unmodified from the listed repositories into `skills/upstream/`. Each folder has a `SOURCE.txt` (repo URL and exact commit) and the upstream `LICENSE` where the repo has one. Only skill folders are included, not each repo's runtime, CLI or component code. Check each license before use.

| Source | Local folder | SKILL.md files | Notes |
|---|---|---|---|
| https://github.com/emilkowalski/skills | `skills/upstream/emilkowalski__skills/` | 21 | Animation craft, motion review, UI taste. Includes `apple-design`, which overlaps with dickwu's skill; activate only one. |
| https://github.com/dickwu/apple-design-skill | `skills/upstream/dickwu__apple-design-skill/` | 1 | Apple HIG design review. Root `SKILL.md` with its `references/` and `scripts/` copied into `apple-design/`. |
| https://github.com/nextlevelbuilder/ui-ux-pro-max-skill | `skills/upstream/nextlevelbuilder__ui-ux-pro-max-skill/` | 7 | Copied from the repo's `.claude/skills/` with data, scripts and references so the search datasets are present. |
| https://github.com/alexburlis/glassyui | `skills/upstream/alexburlis__glassyui/` | 1 | Repo's `skills/glassyui` skill only. The glass component library itself is not copied. |
| https://github.com/mattpocock/skills | `skills/upstream/mattpocock__skills/` | 40 | Grill Me / requirements interrogation and planning. `grill-me` delegates to `grilling`. Folders `engineering`, `productivity`, `misc`, `in-progress`; `in-progress` skills are unfinished upstream. |
| https://github.com/vercel-labs/skills | `skills/upstream/vercel-labs__skills/` | 1 | Only the repo's `find-skills` skill. The Skills CLI itself is not copied. |
| https://github.com/addyosmani/agent-skills | `skills/upstream/addyosmani__agent-skills/` | 26 | Engineering workflow skills. Load only the relevant ones per task. |
| https://github.com/DietrichGebert/ponytail | `skills/upstream/DietrichGebert__ponytail/` | 6 | YAGNI/minimal implementation. Hooks and host adapters are not copied, so no mechanical enforcement. |
| https://github.com/Graphify-Labs/graphify | `skills/upstream/Graphify-Labs__graphify/` | 1 | Repo's `skills/graphify`. The graphify runtime is not copied. |
| https://github.com/cloudflare/security-audit-skill | `skills/upstream/cloudflare__security-audit-skill/` | 1 | Security audit skill with its methodology files. An audit aid, not a certification. |
| https://github.com/udaysharmadev/Gravitas | `skills/upstream/udaysharmadev__Gravitas/` | 4 | Repo's `skills/` (gravitas, -highstakes, -python, -typescript). Runtime and validators are not copied. |
| https://github.com/headroomlabs-ai/headroom | `skills/upstream/headroomlabs-ai__headroom/` | 1 | Repo's `skills/headroom`. The Headroom runtime is not copied. |

## MCP tools requested

### Playwright MCP
- Official project: https://github.com/microsoft/playwright-mcp
- Purpose: browser navigation and interaction through an MCP-capable host.
- Use synthetic test accounts and data.
- Do not assume AI Studio Build can act as an arbitrary MCP client.

### Chrome DevTools MCP
- Official project: https://github.com/ChromeDevTools/chrome-devtools-mcp
- Purpose: browser inspection, console/network diagnostics, and performance debugging through an MCP-capable host.
- Use only against the intended local/staging app with permission.

## Integration guidance

1. Keep the EduMan-specific rules in this kit as the stable project source of truth.
2. Import full upstream skill folders only when the host can actually read their scripts/references and their license permits the intended use.
3. Do not paste every upstream skill into one enormous system-instruction field. Load task-relevant skills on demand.
4. Keep runtime tools separate from prompt/skill files.
5. Recheck upstream source changes before upgrading; do not auto-update production dependencies or agent rules without review.
6. Never store credentials in MCP JSON. Use environment variables or the host's secure secret store.
7. Record exact upstream commit/tag and license when vendoring any files.

## Naming notes

- `dickwu/apple-design-skills` (plural) does not exist on GitHub; cloning it failed. The public repository is `dickwu/apple-design-skill` (singular), which is what is included.
- `vercel-labs/agent-skills` was in the earlier version of this kit but is not in the requested list, so it was removed. `vercel-labs/skills` provides only its `find-skills` skill here.
