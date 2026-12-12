# DrawFix AI

Reads an AutoCAD **DXF floor plan**, measures every escape route, checks it against Bangladesh building
rules (BNBC 2020 and a simplified Dhaka rule set), proposes fixes, re-checks them, plays the escape in
3D, and exports a PDF. Built for the International AI Builders Congress 2026.

> **Prototype and screening aid. Not an approval.** Every finding shows how far to trust it.
> A licensed reviewer must confirm before anything is filed.

## For judges (two minutes)

**What it does.** A review officer or an architect opens a floor plan (DXF). DrawFix measures every escape
route, checks the plan against Bangladesh building rules (BNBC 2020), shows each problem on the plan with the
rule and the measured number, proposes fixes, re-checks them, and shows before and after in 3D.

**Why it is not just "an LLM reads the drawing".** AI proposes, code verifies, a person approves.

```mermaid
flowchart LR
  A[DXF plan] --> B[Parser: walls, rooms, doors]
  B --> C[Rule engine: 28 rules, plain TypeScript]
  C --> D[Findings with clause and measured value]
  D --> E[Gemini proposes fixes / reads labels / second opinion]
  E --> F[Rule engine re-measures every proposal]
  F --> G[Person approves]
  G --> H[3D before/after, marked-up PDF, objection sheet, client link]
```

**Where to look in the code**

| Question | File |
|---|---|
| Are numbers computed or invented? | `src/engine/ruleEngine.ts`, `src/engine/layoutEdits.ts` (`verifyCandidate`) |
| How a DXF becomes walls, rooms, doors | `src/engine/dxfParser.ts`, `src/engine/geometry.ts` |
| Where Gemini is used and checked | `aiDesignRoutes.ts`, `src/engine/aiLayoutProposer.ts`, `src/engine/aiDoors.ts`, `src/engine/aiReview.ts` |
| Backup keys and retries | `src/ai/keyPool.ts` |
| Rule sources (BNBC 2020 clauses) | `src/engine/rules.ts`, `src/engine/bnbcCorpus.ts`, `corpus/` |
| 3D views and fix labels | `src/components/PlanPreview3D.tsx`, `src/components/StepCompare.tsx` |
| Client share link | `src/server/shareRoutes.ts` |
| Accounts, officer decisions, audit log (backend; screens hidden) | `src/server/accountRoutes.ts`, `src/server/audit.ts` |
| Evidence | `npm run eval` writes `eval/engine-latest.md`; `npm test` runs 182 tests |

**How it compares with other plan-review tools** (from their public pages; their claims are self-reported)

| | Others (Archistar, UpCodes, CodeComply.Ai, AutoReview.AI, Permitify) | DrawFix |
|---|---|---|
| Country and code | US and Australia, thousands of local code sections | Bangladesh, BNBC 2020 (28 rules), Bangla and English |
| Output | Flagged issues with code reference | Issues with clause and measured number, plus proposed fixes that are re-checked, and 3D before/after |
| Who decides | Reviewer or licensed professional | Same: a person approves; AI never states a measurement |
| Privacy | Cloud services | Measuring runs in the browser; a plan is saved only if a client link is made |
| Where they are ahead | City pilots and customers (for example Austin), results on 1,300+ real plan sets, PDF and BIM input, portal integrations, patents | We have no pilot yet and no accuracy figure on real plans; DXF only |

## Status as of 2026-12-10 (read this first)

Some numbers and names further down were written earlier. This section is the current picture.

- **Two roles, no sign-in.** The start page has "I am an architect" and "I am a review officer". Both open
  the app at once. Architects get Upload, Review, Report, Fixes, 3D, Export and the Permit desk. Officers get
  the same without the 3D pages and the Permit desk. The role can be switched in the header without losing the plan.
- **3D everywhere it helps.** Review opens with the whole building in 3D (all floors, cut-away walls for one floor,
  room names). The Fixes step shows before and after in 3D with every changed door marked and labelled with the
  numbers. Architects can save each view as a PNG.
- **Client link.** An architect creates a link on Export; the client opens it with no sign-in and sees the fixes
  with before/after 3D. The server stores only walls, doors and rooms (not the DXF text), under a random code.
- **Rules.** 28 rules: 16 read from BNBC 2020 (Part 3 and Part 4, from the HBRI PDF), 10 screening estimates
  (zoning, capacity, exit count) and 2 drawing-consistency checks. Estimates are marked and need an officer.
  Front, rear and side open space for detached residential are verified (Sec 1.8.8.1, Table 3.1.5); ground
  coverage and FAR still use the Dhaka 2008 rules. The searchable corpus holds 402 clauses (Part 3 Ch 1 plots,
  open spaces, parking, rooms; Part 4 Ch 2 to Ch 5). Imported clauses are marked "not yet checked by a reviewer".
- **AI.** Gemini with a pool of backup keys. It proposes (fixes, door finding, room labels, second opinion,
  plan images); the rule engine re-measures everything; a person approves. No custom-trained model.
- **Accounts (built, hidden).** The sign-in screen is not shown in the app; build with `VITE_SHOW_ACCOUNTS=1` to show it. Applicant, officer and admin roles, saved projects, officer decisions and a hash-chained
  audit log, on Node's built-in SQLite. On Render free the disk is temporary, so accounts and client links vanish
  at each deploy; set `DATA_DIR` to a persistent disk to keep them.
- **Evaluation.** `npm run eval` runs a deterministic check (no AI, a few seconds) and writes `eval/engine-latest.md`:
  defect detection on a drawn demo building, fix search over 40 benchmark cases, removed-exit detection, reading
  of foreign-CAD fixtures, and determinism. `npm run eval:ai` measures the Gemini features (needs a key). The
  eval drawings are ones we generated, so they show consistency, not accuracy on real plans.
- **Tests.** `npm test` runs 182 tests. `npm run lint` type-checks.
- **Not supported.** DWG (save as DXF first), double-line or curved walls, loose furniture. Windows and doors are
  read only when the drawing marks them. This is a pre-check, not an approval.

## Why

Deadly building fires in Bangladesh repeat the same drawing-level failures: a missing second stair
(Bailey Road, 2024, 46 dead), locked exits (Mirpur, 2025, 16 dead; Tazreen, 2012, 112+ dead). Checking
plans against the code falls on stretched teams across several agencies. DrawFix gives a reviewer a
measured first pass. It addresses whether people can **get out**, not how fires start.
Sources and open questions: [`RESEARCH.md`](RESEARCH.md).

## Design rule

**AI proposes. Code verifies. A person approves.**

- Every distance, width, area and pass/fail comes from plain TypeScript (`src/engine/ruleEngine.ts`).
- Gemini proposes layout fixes (move a door, add an exit, add a stair core, move a wall), drives a fix
  agent through tools (run audit, try edits, stage, finish), and traces plan images/PDFs into walls,
  doors and rooms. It also classifies room labels, rewords findings in English and Bangla, answers
  questions from the tool's reference notes and drafts a review note.
- Every proposal is applied to a copy and the whole audit re-runs; only proposals that clear their
  findings without creating new ones are kept, and none counts until a reviewer approves it.
- Gemini never outputs a measurement or a clause. With no Gemini key the app still works: fixed
  wording, and the agent runs the hand-written fixes through the same re-check.

### How the screens are laid out (2026-11-20; now grouped as Open the plan, See the verdict, Decide and send)

- Six numbered steps: Upload, Review, Report, Fixes, 3D view, Export. Opened steps get a tick, and
  the black header button always offers the next step ("Next: Report"). Permit desk is a separate
  tool after the steps, not step 6.
- Report opens with a plain summary (must be fixed / worth a second look / passed / slowest escape)
  and one "See how to fix them" button; building totals, capacity estimates and version tracking are
  under "More details" below the findings.
- Fixes shows the before/after numbers and the list of changes first; the AI search panel is below,
  and its trace and approval list only appear once a search has run.
- Review starts with three things to check and keeps a "Run the checks" bar at the bottom of the
  screen; plot data is lower down and optional.

### AI features and how they are measured

- **Fixes step → AI design agent**: live trace of the agent's tool calls, "options for one finding",
  and an approval list. Approved changes drive the after-plan, 3D view and export.
- **Upload step → read a plan image**: Gemini traces the image; code scales it with the
  building width you type; you confirm rooms and exits in Review.
- `npm run eval:ai -- --server http://localhost:3000 --only fixes,agent,vision` measures all three
  against the synthetic demo buildings (needs `GEMINI_API_KEY`; set `RATE_LIMIT_PER_MIN=1000` for the
  server during the run). Results go to `eval/`.
- Each finding has a trust level: `verified` (limit read in the BNBC 2020 text), `screening`
  (prototype value, not checked against the gazette) or `drawing` (consistency check on the drawing).
  Today: 16 verified, 10 screening, 2 drawing rules (28 in all).

## Bangla

The app starts in English. Switch the language in the header (**EN**, **বাংলা**, or **EN + বাংলা**) on any
working screen; the choice is remembered per browser. The homepage is always English.

- Interface, findings, proposed fixes, question answers and the review note are shown in Bangla.
- Numbers never change between languages; only the digits do. AI-written text (English or Bangla) is
  rejected and replaced with fixed wording if it contains a number that is not in the measured data.
- Export has a **printable report** in English, Bangla or both. The browser shapes Bangla correctly;
  use "Save as PDF" in the print dialog. The jsPDF download is English only.
- Bangla room labels in DXF files are read, including AutoCAD `\U+09B6`-style escapes.
- The question box understands Bangla questions without Gemini.
- The Bangla wording is a machine draft until a native speaker with building-code knowledge reviews
  it. The glossary is at `src/i18n/glossary.ts`.

## Run locally

```bash
npm install
cp .env.example .env     # optional: add GEMINI_API_KEY (https://aistudio.google.com/apikey)
npm run dev              # http://localhost:3000
npm run lint             # type-check
npm test                 # 182 tests (engine, hand-checked plan, permits, server, share links, Bangla, AI verifier, versions)
npm run eval             # deterministic eval, writes eval/engine-latest.md
```

`GET /api/health` shows whether Gemini is configured and which model is in use.

## Deploy on Render (free)

`render.yaml` is included. Push to GitHub, then Render, New, Blueprint, select the repo, and set
`GEMINI_API_KEY` (optional). Health check path: `/api/health`. Free instances sleep after about
15 minutes idle (about a minute to wake), so open the URL before a demo.

## /docs (pitch, technical documentation and live status)

Open `/docs` on the site. The page is built from `src/docs/`:

- `content.ts` holds every section as plain data. Edit text there; the Markdown download is generated from it.
- `features.ts` holds the feature matrix status. Counts and "works without AI" are computed on the server.
- `team.ts` holds team members. Photos go in `public/team/`; a missing photo shows initials.
- `diagrams.ts` holds the architecture and data-flow diagrams as data.

Not built yet: an in-page WYSIWYG editor, drag-to-reorder, and versioned content. Edits are made in the files above.

See `CLAUDE.md` for the full handoff, status and next steps.
