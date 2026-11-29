# UI Sync Audit — ResearchGraph (`origin/main` @ `fa45734`)

Audited against [`antigravity_agent_hydrogen_ui_overhaul_workflow_guide.md`](c:\Users\Win10\Downloads\antigravity_agent_hydrogen_ui_overhaul_workflow_guide.md) and [`CLAUDE.md`](./CLAUDE.md) before modifying any UI code.

> Removed or summarized into the final PR description prior to merge.

## Baseline Checks (`fa45734`)
- `pnpm typecheck`: PASS (`tsc --noEmit && tsc --noEmit -p scripts/seed/tsconfig.json`)
- `pnpm db:check`: PASS (`drizzle-kit check`)
- `pnpm test`: PASS (`27` `node:test`, `590` passed / `77` skipped app Vitest, `93` seed Vitest)
- `pnpm build`: PASS (Vite client + SSR + Nitro)

## Color & Template Reconciliation (Rule #3)
`main` (`src/styles.css`, `src/context/ThemeContext.tsx`) has **already moved away from legacy yellow** onto an obsidian-dark (`#08090b`) / slate-light (`#f8fafc`) palette paired with burnt-orange primary accents (`#f97316` dark / `#ea580c` light) and Geist / Geist Mono typography. Per Rule #3:
- **Preserve** the obsidian-dark, slate-light, and `#f97316` burnt-orange identity cleanly across dark and light modes.
- **Map standard shadcn CSS tokens** (`--background`, `--foreground`, `--card`, `--card-foreground`, `--primary`, `--primary-foreground`, `--secondary`, `--muted`, `--accent`, `--destructive`, `--border`, `--input`, `--ring`, `--radius`) to these exact surfaces.
- **Soften leftover `0px` / `rounded-none` borders** (`.b`, `.c`, React Flow controls, Auth cards, Overview/Comparison/Experiments/Monitor panels) into harmonious radii (`rounded-md`, `rounded-lg`, `rounded-full` chips) while keeping structural clarity.

## 18-Point Audit Matrix

| # | Requirement | Status on `main` | Ground-Truth Findings & Overhaul Plan |
|---|---|---|---|
| 1 | Dedicated Landing Page (`/`) | `NOT_STARTED` | `src/routes/index.tsx` `beforeLoad` currently throws `redirect('/sign-in')` when `!user`. Render `<LandingPage />` for unauthenticated `/` visits while guarding direct workspace `?page=`/`?workspace=` navigation cleanly. |
| 2 | Landing Page Microinteractions | `NOT_STARTED` | Build tactile press physics, subtle GPU transitions (`transform`/`opacity`), interactive Run A/B simulation toggle with zero sluggish bounce or hover churn. |
| 3 | Landing Page Illustrations, Screenshots & Visual Assets | `NOT_STARTED` | Capture real high-DPI screenshots of upgraded Overview, Evidence Graph + HITL Gate, and Comparison charts into `public/assets/landing/` + bespoke pipeline SVGs. |
| 4 | React Bits Components & Shaders | `NOT_STARTED` | Integrate restrained `@react-bits/*` shader backdrop (`Topography` / `Silk`) & `SpotlightCard` tuned to `#08090b`/`#f97316` with `prefers-reduced-motion` static fallback. |
| 5 | Post-Login Redirect → Main Overview Page | `PARTIAL_ON_MAIN` | `/sign-in` (`navigate({ to: '/' })`) and `/sign-up` (`signInWithGoogle('/')`) redirect to `/`, where `src/routes/index.tsx:145` defaults `currentPage = search.page ?? 'graph'`. Default authenticated `/` to `'overview'` and redirect already-authenticated `/sign-in`/`/sign-up` visits cleanly to `overview`. |
| 6 | Expandable Side Navbar with Visible Labels | `NOT_STARTED` | `src/components/layout/Sidebar.tsx` is a fixed `w-[58px]` icon rail with unused `isCollapsed` / `onToggleCollapse` props (`lines 31–32`). Build smooth `240px`/`64px` expand/collapse with visible labels, tooltips when collapsed, `⌘B`/`Ctrl+B` shortcut, and `localStorage` persistence. |
| 7 | Top Header Redesign (Panelo UI Reference) | `PARTIAL_ON_MAIN` | `Navbar.tsx` has refined `h-9` `Plan & Run` & overflow menu (`rounded-[6px]`/`rounded-[10px]`) plus `Note` button from PR #77, but lacks sidebar toggle, contextual breadcrumb (`Workspace / Page`), compact live workspace status pill, and balanced hierarchy. |
| 8 | Color Scheme & Border Audit | `PARTIAL_ON_MAIN` | Palette already modernized to dark `#08090b` / light `#f8fafc` + orange `#f97316`; leftover `0px`/`rounded-none` borders pervasive in `src/styles.css` & panels. Add shadcn tokens + soften radii consistently. |
| 9 | shadcn Component Standardization + `@shadcn/lint` | `NOT_STARTED` | No `components.json`, `eslint.config.*`, `@shadcn/lint`, or `src/components/ui/*` primitives exist yet. Initialize shadcn + `@shadcn/lint` and adopt shared `Button`, `Badge`, `Card`, `Tooltip`, `Tabs`, `Dialog` primitives. |
| 10 | Button & Status Chip Sizing | `PARTIAL_ON_MAIN` | Enforce `h-9`/`h-10` hit targets with `text-sm font-medium` on buttons and `h-6`–`h-7` readable pills (`text-xs font-medium px-2.5 py-1 rounded-full`) on status chips (`match`, `mismatch`, `adapted`, `pending`, `cancelled`). |
| 11 | Readability & Content Density Reduction | `PARTIAL_ON_MAIN` | Upgrade cramped `9px–11px` uppercase blocks to readable `14px` body (`text-sm`) and `12px` metadata (`text-xs`), moving hashes/JSON/debug specs into progressive disclosure accordions/drawers. |
| 12 | Clear User Intent & Primary Actions | `PARTIAL_ON_MAIN` | Ensure <3s comprehension per screen with concise 1-line subtitles, active-voice CTAs (`Approve & Run Offline`, `Inspect Claim`, `Branch What-If`, `Export Notebook`), zero template filler. |
| 13 | AI-Native Primitives (`beautifului.dev`) | `PARTIAL_ON_MAIN` | PR #76 delivered full SSE/timeline/HITL logic in `LivePipelineTimeline.tsx`, `pipeline-timeline.ts`, and `ApprovalModal.tsx`. Enhance visually with `beautifului.dev`-inspired thinking states, streaming stage indicators, and crisp HITL cards while keeping every backend/test contract intact. |
| 14 | NumberFlow Animated Metrics (`@number-flow/react`) | `NOT_STARTED` | Install `@number-flow/react`, wrap live KPI/rank shifts (`4 → 11`, `+7`) in `<NumberFlowGroup>` with `respectMotionPreference={true}`, strictly bound to real workspace/run data (or clearly labelled Hero Fixture on preview/landing). |
| 15 | DitherKit Charts (`dither-kit`) | `NOT_STARTED` | Install `dither-kit` ordered-dither chart components (`src/components/dither-kit/`) for `OverviewPage` telemetry and `ComparisonView` Impurity vs Permutation rank visualizations (dark/light token parity). |
| 16 | Page-by-Page Cohesion & Visual Hierarchy | `PARTIAL_ON_MAIN` | Harmonize Landing, Auth, Overview, Research Canvas (`NoteComposerModal` & `MemoryGraphToolbar` from PR #77), `EvidencePanel`, `Sources`, `Ask`, `Agent Monitor`, `Experiments`, `Comparison`, and `Settings`. |
| 17 | Zero API / SSE / DB / Graph Regressions | `DONE_ON_MAIN` | All backend/DB/seed tests pass on `main`. Keep `src/server/**`, `src/db/**`, `scripts/seed/**`, SSE events, `/approve`, `/api/graph`, `/api/workspaces`, `/api/strategies`, `/api/nodes`, `/api/edges`, and fixture fallback 100% untouched/working. |
| 18 | Clean Branching & Pull Request Hygiene | `PARTIAL_ON_MAIN` | Cut `feat/ui-overhaul-integration` from updated `main`; organize page-wise phase commits/branches into clean single/stacked PR with 7-gate checks & screenshots. |
