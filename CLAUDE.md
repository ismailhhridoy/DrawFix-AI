# DrawFix AI (PlanCheck AI) — project handoff

Read this first. It is the full context for continuing this project in Claude Code.

## What this is

A web app that reads an AutoCAD **DXF floor plan**, measures every escape route, and checks it
against Bangladesh building rules (BNBC 2012 and simplified Dhaka building rules). It shows the
findings on the plan, proposes fixes, re-checks them, plays the escape in 3D, and exports a PDF.

- Built for the **International AI Builders Congress 2026** hackathon.
- Best-fit track: **CivicSphere AI → GovCopilot** ("Faster, auditable service delivery").
  GovCopilot example prompt #1 is almost exactly this product: compliance checks against
  municipal codes. The challenge suggests "Document RAG"; this app deliberately uses a fixed,
  hand-verified rule engine instead. Say why on stage: RAG over legal text can misquote a
  clause, and a wrong fire-safety citation is worse than less flexibility.
- Realistic buyer: approval offices (RAJUK, city corporations), developers, insurers.
  **Not** architects checking their own work. Archistar (Australia) is the closest real
  competitor; the difference here is BNBC + Bangla, not a new category.
- Original version was generated with Google AI Studio. Repo:
  https://github.com/ismailhhridoy/DrawFix-AI

## Core design rule (do not break)

**AI proposes. Code verifies. A person approves.**

(Changed 2026-11-19 from "AI only does the wording". Gemini now does real work, but never has the last word on a number.)

- Every distance, width, area, pass/fail and limit comes from plain TypeScript. That has not changed.
- Gemini **proposes**: layout changes (`src/engine/layoutEdits.ts` edit language: unlock/widen/move a
  door, add an exit door, move a wall, add a stair core, set a stair value, fix a dimension text), the
  next step of the fix agent (`fixAgent.ts`), and a trace of a plan image/PDF (`visionPlan.ts`, positions
  in 0-1000 image units only, never metres). It also still classifies labels, rewords findings, answers
  questions and drafts a review note.
- Code **verifies**: every proposed edit is validated (ids exist, values inside `EDIT_BOUNDS`), applied to a
  copy, and the full audit re-runs (`verifyCandidate`). A proposal is kept only if its target findings are
  gone and nothing new fails or warns. Image readings are scaled by code from a width the reviewer types.
- A person **approves**: nothing an AI proposed changes the "after" plan until the reviewer ticks it in the
  approval list (`applyApprovedChanges` re-applies and re-audits again). Image readings go to Review.
- Gemini never outputs a measurement, a limit or a clause number of its own. Its notes/rationales are
  number-guarded (`numberGuard.ts`).
- If Gemini is off or fails, the whole app still works: fixed wording, and the agent runs the hand-written
  fixes through the same verifier (labelled "Fixed rules (Gemini off)"). Image reading needs Gemini.
- Every finding carries a **trust level** (`basis`):
  - `verified` — limit read in the BNBC 2012 text, Part 3 Ch. 1
    (https://law.resource.org/pub/bd/bnbc.2012/gov.bd.bnbc.2012.03.01.pdf)
  - `screening` — prototype value; governing clause (BNBC Part 4 Ch. 3, Dhaka Imarat Nirman
    Bidhimala 2008) **not verified** against the gazette. A reviewer must confirm.
  - `drawing` — consistency check on the drawing itself, not a code rule.
- Never present a `screening` limit as law. Never add a clause number you have not read.

## Why this problem (short version — full sources in `RESEARCH.md`)

- Bangladesh logs about 27,000 fires a year (2024: 26,659, 140 deaths; 2025: about 27,059, 85 deaths),
  but electrical faults, cigarettes and stoves start most of them. A plan check cannot see ignition.
  **Pitch DrawFix as "can people get out", not "prevents fires".**
- The deadliest recent cases failed on the drawing-level basics: Bailey Road 2024 (46 dead: one stair
  where two are required, no fire exits, blocked stair); Mirpur Oct 2025 (16 dead: padlocked roof door);
  Tazreen 2012 (112+ dead: locked exits).
- Enforcement is thin and split: RAJUK, city corporations and the Fire Service share the job; the
  authority meant to enforce BNBC 2020 (BBRA) was reported not yet set up.
- Hard limit: padlocks and changes of use happen after approval. A drawing check only sees the drawing
  plus what a reviewer ticks in the Review step. Say so before a judge does.
- Do **not** cite the 66% / 60% / 40% / 37.39% non-compliance figures: originals not found.
- Open questions that change the product: do Bangladeshi architects submit DXF/DWG to RAJUK (ECPS)?
  Exact BNBC Part 4 Ch. 3 text? See `RESEARCH.md` section 8.

## Run it

```bash
npm install
cp .env.example .env         # optional: add GEMINI_API_KEY (server reads .env only)
npm run dev                  # http://localhost:3000
npx tsc --noEmit             # type-check
npm test                     # vitest: 116 tests in tests/ (engine, hand-checked plan, permits, server, Bangla)
npx vite build               # production build
```

Env vars (all optional): `GEMINI_API_KEY`, `GEMINI_MODEL` (default `gemini-4-hydrogen`),
`GEMINI_FALLBACK_MODEL` (default `gemini-2.5-flash`), `GEMINI_EMBEDDING_MODEL`, `PORT`.
`GET /api/health` reports whether Gemini is configured; the header shows "Gemini on/off".

`package.json` change: `esbuild` bumped `^0.25.0` → `^0.27.0` (npm install failed otherwise).

## Layout

```
server.ts                    Express + Vite. /api/* Gemini endpoints, model fallback,
                             rate limit (40 req/min/IP), /api/health. Strict prompts.
src/types/plan.ts            All types. Violation has basis, basisNote, blocked.
src/engine/
  dxfParser.ts               DXF -> ParsedFloorPlan. Units, wall-layer fallback, doors,
                             exits, stairs, rooms (polyline OR wall-enclosure).
  geometry.ts       (new)    detectWallOpenings(), segmentEnclosedRegions(), polygon utils.
  rules.ts          (new)    RULES registry: name, citation, basis, note per rule id.
  ruleEngine.ts              runBuildingAudit(), applyBuildingRemediationFixes().
  pathfinding.ts             A* nav grid, multi-floor escape, narrow-passage detection.
  aiFallback.ts              Fixed EN/BN explanations, client calls to /api, bn() digits.
  bnbcCorpus.ts              Reference notes for the question box, each with basis.
  sampleDxf.ts               4 synthetic demo buildings written as real DXF text.
src/components/
  shared.tsx        (new)    useAiStatus(), BasisBadge, measuredText().
  LandingPage.tsx            Rewritten: live plan as hero, rules-and-limits table.
  StepUpload / StepReview / StepReport / StepCompare / Viewport3D / StepExport
  Blueprint2D.tsx            SVG plan view.
test-fixtures/               Unfamiliar-convention DXFs used to test the parser (all 3 come from one
                             script, make_fixtures.py, so they are one case, not three).
tests/                       Vitest: engine.test.ts (sample baselines), handchecked.test.ts (arithmetic
                             check), permit.test.ts (classifier + checklist honesty), server.test.ts (rate limit).
render.yaml                  Render Blueprint (free web service). Dockerfile is unused/untested.
RESEARCH.md                  Sourced problem research with confidence tags. Keep it updated.
src/engine/permitEngine.ts   Permit checklist + correction-letter handling, used by StepPermits.tsx.
                             Audited 2026-11-19 (see Not done #9); procedural items are marked not verified.
src/engine/localIntelligence.ts  Local (non-LLM) room classification, question box, triage.
src/engine/numberGuard.ts    Rejects AI text (EN/BN) with a number not in the source data.
src/engine/layoutEdits.ts    AI feature core: LayoutEdit language, normalizeEdit (validation), applyLayoutEdits
                             (copy only), verifyCandidate (re-audit; accept only if targets clear, nothing new).
src/engine/aiLayoutProposer.ts  Gemini candidates -> validate -> verify; 2 rounds with the engine's reasons.
src/engine/fixAgent.ts       Agent loop (run_audit, get_floor, try_edits, stage, finish); applyApprovedChanges.
src/engine/visionPlan.ts     Plan image/PDF trace (0-1000 units) -> ParsedFloorPlan, scaled by reviewer width;
                             scoreReading, planToSvg. Ported from the parallel thread's branch.
src/engine/fixBenchmark.ts   56 benchmark cases (sets A/B/C) from the demo buildings + searchBaseline (no AI).
src/engine/aiApi.ts          Client fetch helpers; setApiBase() for scripts.
aiDesignRoutes.ts            /api/ai/propose-layout-fixes, /api/ai/agent-step, /api/ai/read-plan-image.
src/components/AiFixAgentPanel.tsx  Fixes step: agent trace, options for one finding, approval list.
src/components/VisionUpload.tsx     Upload step: read a plan image/PDF (needs Gemini).
scripts/eval-ai.ts (+ eval-vision.ts)  Measures the three features; results in eval/. Fixture PNGs from
                             scripts/render-vision-fixtures.ts (needs Playwright).
tests/aiDesign.test.ts, tests/visionPlan.test.ts  Verifier, validation, agent gate (stubbed Gemini), vision.
src/engine/banglaText.ts     DXF \U+ decoding, MTEXT cleanup, Bangla room words, Bangla query synonyms.
src/i18n/                    index.tsx (LangProvider, useLang, Bi, LanguageSwitch), en.ts, bn.ts
                             (typed: missing Bangla key fails tsc), digits.ts, glossary.ts.
src/components/PrintReport.tsx   Printable EN/BN/both report (browser print dialog).
src/engine/resubmission.ts   compareVersions(): earlier audit vs revised audit (cleared / new / still open). VersionCompare.tsx shows it.
tests/bangla.test.ts         Bangla steps 1-7; tests/fixtures-bangla.ts builds a 2-room DXF.
```

## What was changed from the AI Studio version (and why)

### Functionality
1. **Parser works on drawings it was not written for.** Original needed helper layers
   (`A-AREA-POLY` room polygons, `EXIT` in block names). Now:
   - Rooms found from the areas the walls enclose when there are no room polylines.
   - Door widths measured from the wall gap, not trusted from the block name.
   - Doors drawn as an arc beside a gap (no block) are detected.
   - With no named exits, ground-floor doors in the outer wall are taken as exits (and
     the parser says so in `parseNotes`).
   - Wall layer: falls back to layers named like walls, then to the layer with most line work.
   - `$INSUNITS` honoured (mm, cm, m, inches, feet). Bad files get a clear error.
   - Tested on 3 synthetic "foreign" DXFs in `test-fixtures/`: all 8 rooms and the exit read.
2. **No invented data.**
   - Old app made up plot area (`footprint / 0.54`), road width 12.2 m and setbacks for any
     upload, then screened zoning on them. Now plot data is empty until a person enters it;
     zoning is listed under "Not checked" otherwise.
   - Stair headroom/handrail/riser/tread defaults are never checked. Only values written in
     the drawing (`HEADROOM=… HANDRAIL=…` text) are checked; the rest go to "Not checked".
   - Blocked rooms were reported as a fake `99.9 m`. Now `blocked: true`, shown as "No route".
3. **Honest citations.** Every rule goes through `rules.ts`. Corrected wrong references
   (bedroom area is Sec 1.13.2.2: 9.5 m² and 2.9 m wide; added the width check). Part 4
   items are labelled screening.
4. **`notChecked` list** in the audit: what could not be assessed and why.
5. Narrow-passage detection now also finds vertical corridors; wall-move fixes work both ways.
   Pinches under 0.4 m are ignored (double-line walls).
6. Single uploaded upper floor: travel is measured to its stairs.
7. Gemini replies are validated (unknown room ids or room types dropped). Model is
   configurable with fallback; the hard-coded `gemini-4-hydrogen` broke silently before.
8. Review screen: reviewer can tick Exit / Locked per door (`handleUpdateDoor` in App.tsx).
9. Share link only offered for demo plans (uploads are not stored anywhere).
10. PDF export rewritten: trust level per finding, "Not checked" section, Bangla text
    replaced with "[Bangla label]" instead of garbled glyphs (jsPDF font has no Bangla).
11. Review note / memo no longer imitates a RAJUK/FSCD document; starts with "DRAFT".

### UI
- Landing: real parsed plan as hero (stock photos removed), "Gemini on/off" status,
  plain "how it works", every rule with its trust badge, honest limits.
- Review: plan preview beside the room table (hover row → highlight room), exits table,
  parser notes on top, plot-data inputs empty by default.
- Report: trust badge on each finding, "How far to trust this report" + "Not checked" panel.
- Plan view keeps aspect ratio; Ctrl+scroll zooms (plain scroll scrolls the page);
  legend moved under the plan; door labels never upside down.
- Copy rewritten everywhere to plain language; no "Gemini 4 Hydrogen" claims when off.

## Current results (demo plans, computed live)

| Demo | Before | After fixes | Slowest escape |
|---|---|---|---|
| Gazipur 3-story RMG | 9 fail, 7 warn | 0 / 0 | 54.7 s → 36.7 s |
| Gazipur multi-wing L2 | 7 fail, 4 warn | 0 / 0 | 31.3 s → 12.7 s |
| Mirpur RMG floor 4 | 6 fail, 2 warn | 0 / 0 | 24.7 s → 16.7 s |
| Dhanmondi residential L3 | 5 fail, 4 warn | 0 / 0 | 26.7 s → 12.1 s |

23 rules in `rules.ts`: 9 verified, 12 screening, 2 drawing checks. Type-check, build and
94 tests pass (checked 2026-11-19, after the Bangla work).

**Caveat on these numbers:** the sample-building baselines in `tests/engine.test.ts` were recorded
from the engine's own output, so they catch regressions but do not prove the numbers are right
(circular). Only `tests/handchecked.test.ts` is checked against arithmetic done by hand.

## Bangla readiness plan (written 2026-11-19; steps 1-7 done the same day, see each step)

Goal: a Bangla-speaking reviewer can use the whole flow in Bangla, upload plans with Bangla labels,
and take away a Bangla report, without any number changing between languages.

### What was true before the work (audit of 2026-11-19, kept for context; now fixed unless a step says otherwise)
- Bangla is **generated but never shown**. `aiFallback.ts` has Bangla templates and the server asks
  Gemini for `bn` / `actionBn` / `answerBn` / `headlineBn` / `memoBodyBn`, but components only render
  the English fields (`StepReport.tsx:648-652`, `StepExport.tsx:194`). No language toggle exists.
- All UI copy is hard-coded English; `<html lang="en">`; no i18n layer. Noto Sans Bengali is already
  loaded (`index.css`), and `bn()` converts digits.
- PDF: `StepExport.tsx:112-119` strips every non-Latin character. jsPDF has no Bangla font and, even
  with one, does not shape Bangla conjuncts/vowel signs, so embedding a TTF alone will render broken
  text (verify with a test page before committing to an approach).
- DXF input: UTF-8 Bangla labels work (`শয়নকক্ষ` -> bedroom). AutoCAD-style `\U+09B6...` escapes are
  **not decoded**: the label stays as `\U+09B6\U+09DF\U+09A8` and the room was classed **cabin**.
  Legacy Bijoy/SutonnyMJ text (ASCII bytes drawn with a Bangla font) is not handled either; how common
  it is in real submissions is unconfirmed until we see real DXFs.
- Question box without Gemini: an English question scores 67.5; the Bangla question
  "বের হওয়ার পথের সর্বোচ্চ দূরত্ব কত?" scores **0** on every note yet still returns an answer.
- `server.ts:76-99` Bangla synonym regexes use `/g` with `.test()` (stateful; misses on repeat calls).

### Steps (in order; each ends with tests + md update + push)
1. **DONE 2026-11-19.** `src/i18n/` (LangProvider, `useLang()`, `<Bi>`, `LanguageSwitch` in the header,
   choice stored in localStorage `drawfix.lang`, sets `<html lang>`). Report, Compare, question box and
   review note show Bangla. Fix summaries carry `summaryBn`; the fixed review note and offline answers
   now have Bangla text; reference notes have `titleBn`/`textBn`/`keywordsBn`. Tests: `tests/bangla.test.ts`.
   Original plan: **Show what already exists (biggest demo win, smallest change).** Language switch EN / বাংলা /
   both in the header, stored per viewer. Report shows `bn` + `actionBn`; Compare shows the Bangla
   narration; question box shows `answerBn`; review note shows `memoBodyBn`. Fixed (non-AI) Bangla
   templates cover the no-key case.
2. **DONE 2026-11-19.** `src/engine/numberGuard.ts` (`checkNumbers`, `guardText`), applied in
   `aiFallback.ts` to Gemini explanations, fix narration, question answers and review note, in English
   and Bangla, field by field (a rejected field falls back to the fixed template). Rounding to fewer
   decimals is allowed; dotted clause numbers must match exactly. Numbers written as words are not caught.
   Original plan: **Number guard for Bangla AI text.** Before showing any Gemini Bangla, convert Bangla digits to
   Latin, extract every number, and reject the text (fall back to the fixed template) if a number is
   not in the finding's own data. Keeps the "AI never changes a measurement" rule true in Bangla.
3. **DONE 2026-11-19.** `src/i18n/en.ts` + `bn.ts` (bn typed `Record<MsgKey,string>`, so a missing
   Bangla key fails `tsc`), `t(key, vars)` with Bangla digits for numeric vars, `num()` for engine
   numbers, `ruleName()` + `nameBn` in `rules.ts`. Covered: Header, Landing, Review, Report, Fixes, plan
   view, Upload, 3D overlay, Export, Permit desk chrome. Still English: parser notes, "Not checked"
   reasons, room/floor names from the DXF, sample-plan descriptions, permit checklist item text,
   correction-letter analysis, PDF. Also fixed two landing sentences that called screening limits
   "confirmed by a licensed reviewer". Original plan: **UI strings.** Small in-house `t(key)` dictionary (`src/i18n/en.ts`, `bn.ts`), no library.
   Translate the demo path first: Header, Landing, Review, Report, Compare; then Upload, Permits,
   3D, Export. Set `<html lang>` on switch; Bangla digits for measurements via `bn()`. Keep clause
   names (e.g. "BNBC 2012, Part 3, Sec 1.13.8.2") in the original form next to the Bangla.
4. **DONE (code part) 2026-11-19; native review still needed.** `src/i18n/glossary.ts` (37 terms,
   `avoid` variants, `GLOSSARY_STATUS = 'machine-draft'`), used in the Gemini prompts (`BN_STYLE` in
   `server.ts`), enforced by tests (no avoided variant in any of our Bangla; Bangla rule names and
   reference notes keep the English numbers). An amber notice under the header (`BanglaNotice.tsx`)
   says the Bangla is a machine draft and shows the glossary whenever Bangla is on screen.
   Original plan: **Glossary + native review.** One `bn` glossary for code terms (travel distance, exit, stair,
   setback, FAR...) used by templates, UI and the Gemini prompt so wording is consistent. A native
   Bangla speaker with building-code context must review templates and glossary; do not ship
   machine-only Bangla as "official".
5. **DONE 2026-11-19.** Export has "Printable report (English / বাংলা)": `PrintReport.tsx` is portalled
   into `<body>`, `@media print` CSS in `index.css` hides the app, and `window.print()` opens the dialog
   (user saves as PDF). Follows the language switch. Checked in headless Chromium: Bangla conjuncts
   shape correctly. The jsPDF button is now labelled "(English only)".
   Original plan: **Bangla report.** Recommended: a print-friendly HTML report and `window.print()` (the browser
   shapes Bangla correctly; user saves as PDF). Alternatives to test: html2canvas image of the
   Bangla section inside the jsPDF file (not selectable), or a jsPDF Bangla font after a shaping test.
6. **DONE 2026-11-19 (Bijoy part not started).** `src/engine/banglaText.ts`: `decodeDxfUnicode`
   (`\U+XXXX`), `cleanDxfText` (MTEXT codes incl. toggles, stacked fractions, `%%c/%%d/%%p`),
   `BANGLA_ROOM_WORDS` + `matchBanglaRoom` (NFC-normalised, longest word wins), used by the parser and
   the geometry classifier. `\U+` Bangla now classifies correctly (bedroom, not cabin). Test DXF builder:
   `tests/fixtures-bangla.ts`. Bijoy/SutonnyMJ still waits for a real DXF.
   Original plan: **Bangla in drawings.** Decode `\U+XXXX` escapes in TEXT/MTEXT (and strip MTEXT formatting codes);
   widen the Bangla room dictionary (রান্নাঘর, টয়লেট/শৌচাগার, বাথরুম, ডাইনিং, ড্রয়িং, লিফট...); add a
   Bijoy/SutonnyMJ-to-Unicode converter **only after** a real DXF shows that encoding.
7. **DONE 2026-11-19.** `BANGLA_QUERY_SYNONYMS` + `expandBanglaQuery` + `banglaNoteScore` in
   `banglaText.ts`, used by the server and `queryLocalCorpus`. Stateful `/g` regexes removed (server
   map and `LOCAL_SYNONYMS`). Zero score now returns "no reference note matched" with no citations,
   offline and on the server. Also fixed `tests/server.test.ts` leaking the spawned server (killing npx
   left tsx running, so later runs silently tested stale code). Original plan: **Bangla questions offline.** Bangla keyword map for `queryLocalCorpus` (reuse the server synonym
   list, without `/g`), and return "no matching note" instead of an answer when the best score is 0.
8. **DONE 2026-11-19** (except Bijoy, not added). All in `tests/bangla.test.ts` plus two server tests;
   94 tests total. Original plan: **Tests:** `\U+` decoding, Bijoy sample (if added), number guard rejects a changed number,
   language switch renders Bangla fields, offline Bangla question finds Sec 1.13.8.2.

### Still open after steps 1-7
- Native Bangla review of `bn.ts`, `glossary.ts`, the Bangla templates in `aiFallback.ts`/`ruleEngine.ts`
  and `titleBn`/`textBn` in `bnbcCorpus.ts`. Until then the on-screen notice calls it a machine draft.
- Still English in Bangla mode: parser notes, "Not checked" reasons, basis notes, room/floor names from
  the DXF, sample-plan descriptions, permit checklist and correction-letter text, the jsPDF file.
- Bijoy/SutonnyMJ text in DXF: not handled; needs a real file first.
- Number guard does not catch numbers written as words.

### Needed from the team
- The competition's exact wording on Bangla (UI? output? input? voice?), to set what "ready" means.
- A native Bangla reviewer for step 4, and one real DXF with Bangla labels for step 6.

## Not done yet (next steps, in order)

1. **Screenshot-check** 3D escape and Export screens after the changes (Landing, Review,
   Report, Fixes were checked; 3D and Export were not re-checked).
2. Test with a **real** architect's DXF from Bangladesh. Synthetic fixtures are not proof.
   Expect trouble with: double-line walls, walls as blocks, curved walls, xrefs.
3. **Verify BNBC Part 4 Ch. 3** (exit width, exit count, travel distance table 4.3.x,
   occupant load, capacity factors) against the gazette. Then switch those rules in
   `rules.ts` from `screening` to `verified` with exact clause numbers. Do not guess.
4. Dhaka Imarat Nirman Bidhimala 2008 FAR/MGC/setback tables (currently simplified ladder).
5. ~~Bangla font in PDF~~ Replaced by the printable HTML report (Bangla step 5). The jsPDF file stays
   English only and is labelled so.
6. Mobile layout pass (desktop checked at 1440 px only). Done 2026-11-20 for 360-414 px, see update log.
7. ~~Commit and push~~ Done: work is on `main` and pushed (auto-push is the standing rule).
8. ~~Rate limiter bug~~ Fixed 2026-11-19. `server.ts` now sets `trust proxy` (turn off with
   `TRUST_PROXY=0`) and prunes the `hits` map. `tests/server.test.ts` spawns the server and checks 45
   different client IPs get no 429 while one IP over 40/min is still blocked (fails if the fix is removed).
9. ~~Audit permitEngine~~ Done 2026-11-19. Found and fixed (covered by `tests/permit.test.ts`):
   - Correction-letter matcher used substrings: "farther than 16 m" was filed under Zoning (FAR) and
     "broad" matched "road". Now whole-word. A locked stair discharge is Fire & Egress, not stair geometry.
   - Checklist showed "pass" (and counted "ready") for checks that never ran (`audit.notChecked`) and
     for daylight, where the engine only checks a window exists, never the 15% area. Now "verify".
   - Trust labels inflated: dimension check labelled verified (it is a drawing check); 22.5 m sprinklered
     travel shown as verified (it is screening); high-rise item listed aviation/power NOCs and pressurised
     stairs as verified (only the >20 m definition is sourced). Extra clearances are now a separate
     `procedural` "not verified, confirm with authority" item. DIFE and professional-seal lists reworded
     as "typical, not verified".
   - Checklist rows now show a trust badge and the exported checklist includes the trust level.
   - Still open: `REGULATORY_CORPUS` clause text was not re-read against the gazette; the Gemini
     `/api/ai/interpret-corrections` output is only prompt-guarded, not validated against the audit.
10. ~~Lazy-load~~ Done 2026-11-19: Viewport3D, StepExport and StepPermits load on demand. Main chunk
    1,565 kB to 488 kB (gzip 444 to 141 kB). Still to do: screenshot-check these screens after lazy loading.
11. ~~Hand-calculated tests~~ Done 2026-11-19 (`tests/handchecked.test.ts`): a 36 x 4 m hall with one
    exit door measures 144 m2 and about 18 m travel, fails the 16 m limit, passes at 22.5 m if
    sprinklered. Sample-building baselines in `tests/engine.test.ts` are still circular (see caveat above).
12. Answer the open questions in `RESEARCH.md` section 8 (DXF vs PDF at RAJUK, BNBC Part 4 text).
13. Confirm Gemini works after deploy: `/api/health` must show `aiConfigured: true`. Model ids
    `gemini-4-hydrogen` / `gemini-embedding-2` are unconfirmed; failover to `gemini-2.5-flash`.

## Pitch notes

- Lead with the escape-time drop (e.g. 54.7 s → 36.7 s), then show a locked exit.
- Live demo: download a demo DXF, delete a door in AutoCAD, re-upload, findings change.
  This proves it is not hard-coded.
- Have one spare DXF tested end to end in case a judge asks "what if I upload mine".
- Say clearly: prototype, screening aid, not an approval; which limits are verified.
- "Where is the AI?" → labels and language, never the measurement. That is the design.

## Standing rule for the notes (set by Ismail, 2026-11-19)

- Keep `CLAUDE.md`, `RESEARCH.md` and `README.md` as separate files. Do not merge them.
- At the end of every work session, update each file that the work touched: a new line in the update log
  below, new findings in `RESEARCH.md` (with a confidence tag and source), and any changed behaviour in `README.md`.
- Never delete earlier content from these files. Add to them. If something turns out to be wrong, leave the old
  text and mark it corrected, with the date and the reason.
- Keep the same files in the local folder (`~/Work/Projects/Competition/drawfix-ai`). The repo on GitHub is the
  source of truth; when the local computer is linked, pull or copy the files there after each session.

## Update log (add a line every time work is done; newest first)

- 2026-12-25 (animated cover): `pitch-deck-v3/index.html` is a one-page animated cover (ivory and clay orange, product title). A scan line crosses the demo ground floor, red pen circles mark the 0.78 m exit and the locked exit, then the AI check arrow runs to the building; it repeats every 6.5 s (`r` replays, `f` full screen). The building is an AI-made picture. Slide 2 ("Has your plan ever been sent back?", static: AI-made photo of an architect with rejected plans, "about 6 months" = 45 days + 4 x 30 = 165 days, an example, not measured) is in the same file; arrow keys or click to move. `drawfix-deck.html` is the single-file copy. Slide 3 keeps the 46 and 16 deaths and news screenshots, plus a 25 s silent looping Bailey Road clip (`img/bailey.mp4`: Desh TV short QI18Eesz97U 0-11.2 s, Somoy TV short yJo4ZrN4Qt4 0-4.8 s and 21-30 s; credited on the slide; the clip and the one-file deck that contains it are kept out of the public repo). Slide 4 ("Bangladesh is growing fast", ~95,000 buildings a year in the Dhaka area, RESEARCH.md section 14, a pre-2019 estimate; costs: 10,985 applications in 7 months, investor money, 142 killed in 4 fires with locked or missing exits, RESEARCH.md section 15, our own sum) uses an AI-made city photo. Slide 5 ("That is why we built DrawFix AI") plays a 7 s silent loop of the app on a monitor (`img/app-demo.mp4`: locked exit found, auto-fix to 1.10 m, then the fixed floor turning in 3D; first two parts from `public/find-mistakes.mp4`, 3D recorded with `video/scripts/rec-3d.mjs`) with three steps lit in time; no World Bank rules are claimed because the app has none. `python3 build.py` inside the folder rebuilds both HTML files. Local only, not committed. Slide 7 is only the team ("Our team"; with the QR code to the live app; the ask and tagline were removed at Ismail's request); photos are cut from `public/team/*-poster.jpg` by `team/crop.py`. Slide 6 ("Faster approval. Lower cost. Safer buildings.") is a text-only before/after table for the review officer, investor, homeowner and people in a fire; these are expected benefits, not measured results.
- 2026-12-25 (deck for live demo): `pitch-deck/index.html` is now 7 slides (how-it-works, video, 3D and AI-helps slides removed because the product is shown live; bottom texts kept only on slide 3). The 11-slide copy is `pitch-deck/index-11-slides.html`; the first version is `pitch-deck-v1/`. Local only, the Netlify site is older. Seen on the live app: "Search for changes" rejected 6 of 6 AI proposals ("No usable change was proposed."), cause not found.
- 2026-12-25 (on-site pitch deck): `pitch-deck/` is an 11-slide HTML deck (picture first, easy English), live at https://drawfix-ai-pitch.netlify.app. The 5½ months to 45 days slide is a goal (45 + 4 x 30 days), not a measured result. Not committed. No app code changed.
- 2026-12-14 (pitch film v2 render): built `pitch video/pitch-film-v2/` from the explainer source with the rev 3 script (team line removed), Kokoro af_heart voice (`scripts/make-voice.py`), new scenes in `src/explainer/Scenes2.tsx`, shots from `video/public/shots/`. Render: `pitch video/renders/drawfix-pitch-v2.mp4`, about 2:56. Not pushed.
- 2026-12-14 (pitch script rev 3): `pitch video/PITCH-FILM-V2-SCRIPT.md` revised at Ismail's request: padlock-limit line removed, N3 now covers growth data (about 95,000 structures a year in the RAJUK area, 10,985 online applications in 7 months) and why investors face slow approvals, team line no longer names Robyte Labs. `RESEARCH.md` section 14 added. About 450 words, about 2:53. No code changed.
- 2026-12-14 (pitch film v2 plan): added `pitch video/PITCH-FILM-V2-PLAN.md` and `PITCH-FILM-V2-SCRIPT.md`: explainer v3 flow (X01 to X20) kept in order, with new problems (Mirpur, 2025 deaths and cost, time cost, investors), features (completeness check, AI assistant), before/after and team added; about 456 words, about 2:55, Kokoro `af_heart` voice, shots from `video/public/shots/`. Nothing rendered yet. No code changed.
- 2026-12-14 (final docs): rewrote `README.md` as a detailed technical summary for reviewers (facts table, rule catalogue with clauses, AI layer table, retrieval, security, evaluation, honest limits, roadmap, team); the earlier README is kept unchanged as `docs/README-2026-12-10.md`. Rewrote `src/docs/content.ts` (the /docs page: rule catalogue, evaluation section, full API table, security, changelog; 28 rules replaces the stale 23) and the feature-matrix rule line in `features.ts`. Demo warn counts corrected to the engine's current output (Gazipur 9/2, complex 7/1, Mirpur 6/1, Dhanmondi 5/2; slowest-escape numbers unchanged). "Permits in days, not months" is a goal, not a measured result. Other drawings tested by the team: 10 to 15, a smoke test, no accuracy figure. Current figures: 28 rules (16 verified, 10 screening, 2 drawing) on BNBC 2020. 182 tests and tsc pass.
- 2026-12-14 (pitch script): wrote `docs/PITCH-SCRIPT.md`, a YC-style 3-minute spoken script (about 2:50) built on `docs/RESEARCH-PAPER.md`. No code changed.
- 2026-12-14 (research paper): wrote `docs/RESEARCH-PAPER.md` for the 3-minute video: problem, users (officers and architects nationwide), investment and urbanisation context, deaths (Bailey Road 46, Mirpur 16, 2025 national 85), time cost with a labelled estimate (45 days + 30 per correction round), before/after (end-to-end days is a target, not measured), team. Added FDI and construction facts (CPD, Bonik Barta, Financial Express). No code changed.
- 2026-12-14 (pitch research): added `RESEARCH.md` section 13 (fire loss in taka, approval times, ECPS outage, outside-Dhaka evidence, architect count) for the 3-minute video. No code changed. Still not found: reviewer hours per plan and correction-round cost.
- 2026-12-14 (chat speed + team): the rule chat (`/api/rag/query`) took 15 to 90+ s on new questions. Cause: after every restart (Render wipes `data/`) `ensureCorpusEmbeddings` embedded all clauses one by one before answering, and my import had grown the corpus from 144 to 412. Now `warmCorpusEmbeddings` embeds in batches of 32 in the background (started at boot); until it finishes, questions use lexical search. The query embedding has a 4 s limit, the answer uses the light model with a 12 s limit, and either failure falls back to the retrieved clause text. After a failed warm-up it waits 90 seconds before retrying; embedding calls are paced (about 85 a minute). Found on the live site: the embedding API returns 429 (quota) when 412 calls are made at once, so the live server may stay on lexical search; `/api/health` shows `embeddings: {ready, total, warming, error}`. Lexical search now drops filler words, stems (staircase/stairs to stair) and weights rare words, so the right clause ranks first for common questions. Not run against real Gemini locally (no key): check the live site after deploy. Docs team section now lists 5 members with photos (`public/team/`, cropped from the team posters) and the roles from the posters.
- 2026-12-12 (CI fix): the CI type-check step had been failing since the `video/` Remotion project was added (commit 99f3d7f): root `tsc` checked `video/`, which has its own dependencies. `tsconfig.json` now excludes `video` and `pitch video`. Reproduced in a clean clone (`npm ci`, `npm run lint`); tests, eval and build already passed there.
- 2026-12-12 (BNBC corpus + setbacks): imported Part 3 Ch 1 sections 1.5-1.13 and 1.20-1.21 (plots, access, open spaces, height/area, parking, lifts) and Part 4 Ch 2, Ch 4, Ch 5 from the 2020 gazette PDF into `corpus/source/`; `npm run ingest` now gives 402 chunks (no AI context, no key). Tables in the extracted text are flattened and scrambled, so any limit read from a table must be checked against the page image first. Four new verified rules (the fourth, `bnbc_1.8.4_open_area`, is Sec 1.8.4: open area at least 33%, courtyards counted as built so it errs low): `bnbc_1.8.8_front_setback` (Sec 1.8.8.1), `bnbc_1.8.9_rear_setback` and `bnbc_1.8.9_side_setback` (Table 3.1.5, read from the page image, detached residential on plots over 134 m2; other cases keep the Dhaka screening values). Dhanmondi sample rear setback changed 1.8 to 3.0 m so its baseline holds (1.8 m failed the new rule). `tests/bnbcOpenSpace.test.ts` added; 182 tests pass. Not done: Part 2 Ch 3 (permit drawings), Part 3 Ch 2 (occupancy), height/area Table 3.1.7, parking, ventilation area.
- 2026-12-10: UI redesign for the officer-first positioning (local commits, not pushed). Hero: "Review building plans faster. Fix drawings by government rules."; default role is now the reviewing officer. Inner pages: soft cards, pill step bar, KPI tiles (Report, Fixes, Review), chips on Export. Flow is now three steps (Open the plan, See the verdict, Decide and send) with sub-tabs; kickers say "Step N of 3" (EN and BN; Bangla still unreviewed). Report: one-line verdict banner first, and the plan view shades rooms by how far their escape route is against the walking limit (blue within 75% of the limit, amber 75-100%, red over or no way out). Rule logic untouched; 131 tests pass.
- 2026-12-07: Plain-language pass for non-architects (step 1 of the UI plan, approved by Ismail). Trust badges now read "Checked against the law" / "Estimate: officer to confirm" / "Drawing mistake check"; FAIL/WARN are "MUST FIX"/"CHECK"; all 23 rule names, report, review, upload, 3D and landing wording simplified (EN and BN; Bangla still unreviewed). Landing headline is now "Can everyone get out? Check your plan before filing." (replaces "Faster government scrutiny. Validated before filing."). Rule IDs, limits and citations unchanged. 131 tests pass.
- 2026-12-10: Added `src/rag/` (clause chunker, clause cross-reference graph, answer cache, embeddings saved to `data/`), `npm run ingest` (reads `corpus/source/*.txt`, writes `corpus/imported.json`), per-task model routing (`GEMINI_MODEL_LIGHT/STANDARD/HEAVY`, `AI_CACHE=0` disables caching), and fixed the Dockerfile missing files. 131 tests and type-check pass; new modules have no tests of their own, ingest not run, Gemini paths not exercised (AI off locally), Docker not built. Not committed. Found: rule sources may be out of date (RESEARCH.md section 9). Open bug: with AI off, the question box answers uncovered questions with an unrelated note.
- 2026-12-10 (later): Tested a third-party house DXF (RESEARCH.md section 10). Added house-plan label rules to `dxfParser.ts`. 142 tests pass. Open: no doors detected, likely false narrow-passage findings. BNBC 2020 text not yet obtained (47 MB PDF); Gemini key is still the placeholder.
- 2026-12-10 (BNBC 2020): Moved citations and limits to the BNBC 2020 gazette (RESEARCH.md section 11): door 1 m, travel by occupancy (Table 4.3.8), high-rise 33 m, 12 verified / 9 screening. Fixed chunker dropping clause first lines; ingested Part 3 Ch 1 (1.14-1.19) and Part 4 Ch 3 into `corpus/imported.json` (144 chunks, no AI context: no key). 144 tests pass. Demo warn counts dropped.
- 2026-12-10 (doors): Drawings with no door blocks or swing arcs now get doorways from wall jambs (`detectJambOpenings` in `geometry.ts`, `tests/doorways.test.ts`). Third-party house DXF: 0 doors before, 3 after; some are still missed (e.g. the toilet door), no exterior exit found, narrow-passage findings still suspect, windows drawn as lines are not read. 147 tests pass.
- 2026-12-10 (AI doors): Added "Find doors with AI" in Review (`src/engine/aiDoors.ts`, `POST /api/ai/find-doors`): the plan is drawn with numbered wall gaps, Gemini labels each door/exit/window, the reviewer confirms. 150 tests pass; button and request checked locally with AI off. Not yet run against real Gemini: the key is only on Render (live is behind local), not committed or pushed.
- 2026-12-10 (completeness + markup): Review shows a drawing completeness check (`src/engine/completeness.ts`); Export has "Marked-up drawing (PDF)" with findings numbered on each floor (`src/engine/markup.ts`, English only). 153 tests pass, lint clean.
- 2026-12-10 (AI fallback): `src/ai/keyPool.ts`: backup keys in `GEMINI_API_KEYS` (comma-separated) are used on quota/rejected-key errors; busy (503) replies are retried after 1 s and 3 s. Not tested against real Gemini.
- 2026-12-10 (AI reviewer): Report step has "AI second opinion" (`src/engine/aiReview.ts`, `POST /api/ai/review-plan`): Gemini sees each floor picture plus findings and marks each real / likely misread / check by hand. Never changes the audit. Not tested against real Gemini.
- 2026-12-10 (accounts): `src/server/` adds SQLite (node:sqlite, Node >= 22.13) accounts with roles applicant/officer/admin, saved projects, submit, officer approve/reject/request changes, and a hash-chained audit log; UI in `AccountDialog.tsx`. Set `ADMIN_EMAIL` to make that sign-up an admin; set `DATA_DIR` to a persistent disk. Render free has a temporary disk, so accounts are lost on each deploy until a disk is attached. Temporary one-click demo sign-in (applicant/officer) when `DEMO_LOGIN=1`; remove after demos. 170 tests pass.
- 2026-12-10 (big files): A drawing whose unit header is wrong (feet over millimetres, 71 MB real file) made room finding build a billion-cell grid and fail with "Invalid array length". The parser now retries as millimetres when the extent passes 400 m, else refuses with a clear message (`MAX_EXTENT_M`); Upload shows a reading/analysing status (`StepUpload.tsx`). Both real files now load in about 2 s. 173 tests pass.
- 2026-12-11 (submit-readiness fixes): the live AI second opinion was slow (50 s) and hit 503 "high demand" on `gemini-4-hydrogen`, so `/api/ai/review-plan` now uses the light model with LOW thinking (`generateJson` takes an optional tier). README facts corrected (BNBC 2020, 12/9/1 rule split, 176 tests). Added MIT `LICENSE`. Still open: `bun.lock` next to `package-lock.json`, untracked product-overview PDF, real-plan eval, `npm run eval:ai` results, demo video.
- 2026-12-12 (film v3c): film logo draws in about 0.5 s (was 2 s) and the language chips and role cards enter while it animates; intro is 4 s.
- 2026-12-12 (default landing): `/` now opens the v2b landing page; `/?landing=v1` keeps the old one.
- 2026-12-12 (film v3b): film logo is the real SVG mark drawn on in code (walls, divider, route, scan sweep, green exit; `LogoMark` in `video/src/Landing.tsx`); first screen also shows English / বাংলা chips (Noto Sans Bengali).
- 2026-12-12 (film v3): film first screen has no text lines, only the animated logo (spring, glow) and two cards (Plan reviewer, Architect); Rule help scene says "Ask our AI assistant"; last screen shows the animated logo instead of the site URL. Film is 40 s.
- 2026-12-12 (logo, nav, film v2): the header logo always scrolls the landing page to the top (and goes back to it from other screens); section links in the header put the section's top edge right under the header. The landing film (`public/landing-demo.mp4`, 38.7 s, silent) was rebuilt: no logo, no window bar, no zoom, still full screenshots; 7 feature scenes (Upload, Review, Find mistakes, Rule help, Auto-fix, 3D view, Export), each with what it does and who it is for. Screenshots by `video/scripts/shots.mjs` (header hidden; includes the Rule help drawer).
- 2026-12-12 (landing v2 trim): on `?landing=v2*` the "Live example" card section and the "Quick tour" (three things to try) section are removed (the 3D is now followed directly by How it works). `/` (v1) keeps both.
- 2026-12-12 (find mistakes, sim): the film is now the real vector drawing at 2x, recorded frame by frame (`FindMistakesSim.tsx`, `?landing=v2b&fm=sim`, `video/scripts/fm-sim.mjs`, encode with `npx remotion ffmpeg`): pins appear, 3 findings each with drawn value, limit and BNBC clause in a caption, then the fixed plan with "Auto-fix applied" and the engine's fix summaries. 12.6 s, silent, `public/find-mistakes.mp4` (supersedes the screenshot version below).
- 2026-12-12 (find mistakes, update): the section after the cards now shows only the drawing as a silent video (`public/find-mistakes.mp4`, 10.5 s, 1330x828, no text or panels): the demo plan with the marker moving through 3 real findings. Remotion comp `FindMistakes` in `video/`; frames recorded by `video/scripts/fm-shots.mjs` from the interactive version, which still opens with `?landing=v2b&fm=live`.
- 2026-12-12 (find mistakes): v2b has a "Every mistake found, with the rule behind it" section after the cards (`FindMistakes.tsx`): the demo building plan (`Blueprint2D`, floor with most failures) beside up to 4 real findings that step on every 3.2 s (pause on hover, click to pick), each showing drawn value, limit, clause and trust badge. All from the audit, nothing typed in. Header nav on the landing page is now a pill.
- 2026-12-12 (hero variants): `/?landing=v2a` to `v2d` try four first sections (`HeroVariants.tsx`, `SilentVideo.tsx`). v2b keeps the CAD backdrop, text left, film right, tighter top/bottom space, then three proof cards (`Highlights`: rule count with verified/estimate split, "Permits in days, not months", "Safer buildings"). "Permits in days" is a goal, not a measured result.
- 2026-12-12 (landing v2, update): in v2 the film is inside the very first (dark hero) section: headline, lead and role buttons on the left, the film on the right at 1440x900 fully above the fold; the live plan is its own section further down.
- 2026-12-12 (landing v2): `/?landing=v2` opens a landing page whose first section under the headline is the product film (framed, full width); the interactive live plan follows in its own section. Default `/` is unchanged (card with Video / Live plan toggle). The film is now silent and not controllable on both: no controls, `pointer-events-none`, no picture-in-picture, no context menu (`SilentVideo` in `LandingPage.tsx`). `landing.view.*` / `landing.video.*` strings added.
- 2026-12-12 (video + headline): landing headline is now "Review building plans faster. Get permits sooner. Fix drawings by government rules." with a matching supporting line (EN and BN). New `video/` folder: a separate Remotion project that renders a 36 s silent product video from real screenshots of the running app (`npm run shots` uses the Chrome headless shell Remotion downloads, via puppeteer-core). The web render (1280x720, 3.8 MB) is `public/landing-demo.mp4`, shown in a new dark section under the hero. Rule help widget: chat-icon button on every screen including the home page, chips stay visible after an answer.
- 2026-12-12: one upload box takes .dxf, pictures and PDFs (old VisionUpload section removed; a building-width field shows for pictures); floor height is typed as text and clamped on blur (was impossible to type 2.8). Added `engine/jurisdiction.ts` (8 divisions, approving office, national BNBC 2020, local amendments listed only when loaded: none yet), `engine/auditRecord.ts` (engine version, rule set, plan fingerprint, approved fixes), `ReadinessCard` on Review (counts, floor height, office, completeness), `AuditRecordCard` on Verdict and Export plus a line in the PDF, and `RuleAssistant`, a right-side chat drawer on every screen (the Verdict question box is now a button that opens it). Competitor note: codecomply.ai is the US equivalent (ICC/NFPA/ADA, three products by stage, CivicPlus partner, SOC 2).
- 2026-12-11 (batch from the user): AI jobs now keep running across tabs: `src/ai/persist.ts` (`usePersist`, `persistFlag`) holds the AI second opinion and the fix agent state outside the screens, keyed by plan id; leaving the Verdict or Fixes tab no longer drops them (checked with a delayed fetch). No model names in the UI ("Gemini" removed from the progress text). The header button is hidden on the last step (no "Check another plan"). Review 3D now shows for officers too, with a heading "3D view of your building". The Fixes before/after 3D shows all floors with the chosen floor solid. Export page is a centred card grid: each card says what it is, who it is for, and the button says the action and file type. `vite.config.ts` pre-optimizes three/jspdf/dompurify so the dev server stops crashing on lazy screens.
- 2026-12-11 (before/after moved to Fixes): the Verdict page shows the plain current numbers again (flame icon on the escape-time card). The before to after cards ("9 -> 0, 9 fixed", warnings, checks passed, "Time to get out in a fire 54.7 s -> 36.7 s, 18.0 s faster", changes count, rooms with no way out) now lead the Fixes page (`StepCompare`), above the before/after 3D. `StepReport` no longer takes `fixedAudit`. If the dev server shows "504 Outdated Optimize Dep" or a crashed screen on a lazy 3D import, stop it, delete `node_modules/.vite`, and start again.
- 2026-12-11 (verdict redesign): the Verdict page shows before to after: "9 -> 0 (9 fixed)", warnings, checks passed, and "Time to get out in a fire" with a flame icon, "54.7 s -> 36.7 s, 18.0 s faster" (`StepReport` gets `fixedAudit` from `remediation.fixedAudit`; labelled as proposed fixes, drawing not changed). The AI second opinion shows a live progress list while it waits (drawing the floors, sending, comparing, dropping answers that match no finding) next to the findings under review; its answer now appears as a chip and reason on each finding row (no separate duplicate list). Local Gemini has no key, so the waiting view was checked with a delayed fetch.
- 2026-12-11 (3D look): `PlanPreview3D` now has soft shadows, sky/hemisphere light, a ground plane, drawn-in-code floor textures (wood, tile, concrete by room type) and door frames with a leaf and handle. `furniture3d.ts` adds illustrative furniture (beds, sofa, desks, kitchen, bath fittings, factory tables) by room name/type, checked to sit inside the room and away from doors; the 3D footer says it is illustrative (`hideFurniture` prop turns it off). Furniture shows only on the chosen floor. The separate "3D" step (`Viewport3D`, escape simulation) got the same floor textures (`floors3d.ts`) and furniture; it already had shadows and door frames.
- 2026-12-11 (officer 3D on Fixes): the officer now sees the before/after 3D panels on the Fixes step (`StepCompare` `hideSimulate` hides only the "Watch the escape in 3D" button). Review 3D hero, the separate 3D page and the Permit desk stay hidden for officers.
- 2026-12-10 (judge README): README has a "For judges" section (flow diagram, where-to-look table, honest comparison with other plan-review tools from their public pages). Client links expire after `SHARE_DAYS` (default 30; test added). CI also runs `npm run eval`. Rule: build only what is shown in the demo or clearly important; no more extras.
- 2026-12-10 (officer first): the challenge is government, so the review officer button comes first and is the main (white) card on the landing page, the header switch lists Officer before Architect, and the header "Start plan review" opens as officer. The account backend (`src/server/*`, `/api/auth/*`, `/api/projects`, audit log, tests) stays in place for the code review even though the screens are hidden.
- 2026-12-10 (login hidden): the sign-in button and dialog are no longer shown; the account code, routes and tests stay. Build with `VITE_SHOW_ACCOUNTS=1` to show them again. `DEMO_LOGIN` is not needed. Client links do not use accounts.
- 2026-12-10 (full review fixes): role switch in the header is now two buttons (Architect | Officer) that switch in place and keep the plan (`switchAudience` in `App.tsx`); the landing hero toggle only changes the live example (`heroRole`) and every landing button now sets the role through `chooseAudience`/`onOpenSample(…, role)`. Texts fixed: privacy answers (client link saves walls/doors/rooms on the server), "switch view in the report", Export lead per role, rule topic for bedroom area. Added `ErrorBoundary`, `npm run eval` (`scripts/eval-engine.ts`, writes `eval/engine-latest.md`), README "Status as of 2026-12-10".
- 2026-12-10 (client link, officer fixes): the officer sees the Fixes page again but no 3D anywhere (Review 3D, Fixes 3D, 3D escape page all hidden) and sends the objection sheet / marked-up PDF / report PDF. The architect gets "Create link" on Export: `POST /api/share` (`src/server/shareRoutes.ts`, table `shares`, no sign-in, random 24-char token, raw DXF dropped, 3.5 MB cap, 30 links/hour/IP) and the client opens `/?share=TOKEN`, which loads the plan on the Fixes page with the before/after 3D. Links live in the database file, so on Render free they vanish at each deploy (attach a disk via `DATA_DIR`). `tests/share.test.ts` added. Checked in the browser for both roles and by opening a real link.
- 2026-12-10 (what each role sends): officers no longer get the 3D escape page; they go Report to Export and send the objection sheet (.txt), marked-up drawing (PDF) and report PDF; the "Link to the 3D escape view" card is hidden for them. Architects get a "Save 3D picture" (PNG) button under every 3D view (Review, and before/after on Fixes) to send to the client. Checked in the browser.
- 2026-12-10 (two roles): the landing page has two buttons, "I am an architect" and "I am a review officer". Both open the app straight away, no sign-in (`audience` state in `App.tsx`, `stepsFor()` in `Header.tsx`). Architect sees Upload, Review, Report, Fixes, 3D, Export and the Permit desk (pre-filing checklist, objection reply). Officer sees Upload, Review, Report, 3D, Export; no Fixes page, no Permit desk, no "Fix" button on Report. The Architect/Officer switch on Report and Export is hidden once a role is picked; a "Switch" button in the header returns to the landing page. Checked in the browser for both roles.
- 2026-12-10 (fixes in 3D): the Fixes step (`StepCompare.tsx`) opens with two 3D views of the chosen floor, before and after. Doors and walls a fix changed get a glowing marker and a label with the numbers (red before, e.g. "0.78 m" or "Locked exit"; blue after, e.g. "0.78 → 1.10 m" or "Unlocked, 1.10 m"). Checked on the sample building.
- 2026-12-10 (3D on Review): Review opens with a wide 3D view of the whole building at the top (`PlanPreview3D.tsx`: all floors stacked, slow auto-turn, chosen floor solid, others see-through; walls, room floors, doors; follows the floor tab and highlighted room). One-floor buildings get cut-away walls (1.5 m), a steeper camera and room-name labels, so every room shows; checked with a 23x33 ft 1BHK house DXF (all entities on layer 0, units inches; read as 7.01 x 10.06 m, 6 rooms, 1 doorway). Checked in the browser on a sample. 173 tests pass.
- 2026-12-07: Review fixes (commit 62d06c3). `bnbc_3.16` note now says the engine only checks that a window exists, not the 15% area. High-rise note quotes the Sec 1.2 measurement basis (engine uses floors × storey height). Checked against the Part 3 PDF: 1.13.5.4, 1.13.5.6, 1.17.6 / Table 3.1.12, 1.2 are present. Bangla `/g` regex bug was already removed upstream by the banglaText.ts move. 131 tests pass. Still open: no auth or daily cap on `/api/ai/*` and `/api/rag/query` (Gemini cost risk); duplicate bedroom rule IDs; Part 4 Table 4.3.6 not found in any official copy checked.
- 2026-11-20: README: removed the "Known limits" section and the /docs access-control paragraphs (admin token, view key, curl example, modes) at Ismail's request. Same "Known limits" removal in the project-files copy. The limits themselves are still tracked in this file and RESEARCH.md. No code changed.
- 2026-11-20: Landing hero "Test Demo CAD Drawing" now loads the demo building and opens step 2 (Review) instead of the Report (Ismail's request). "Open demo in report view" and the review-officer button still open the Report. 131 tests pass.
- 2026-11-20: Removed the AI vendor name from the public `/docs` page (pitch line, roadmap, tech stack row, API table, privacy note, both diagrams, AI status tile); now "our AI" / "AI service". Checked the rendered page and `/api/docs/payload`: no vendor name left. The `features.ts` code comment keeps it. 131 tests pass.
- 2026-11-20: Mobile pass (360, 375, 414 px; EN, BN, both). Fixed: Review page was 612 px wide on phones (step pages are flex items with `mx-auto`, so they sized to the room table; now `w-full`, grid children `min-w-0`, tables scroll inside their card); landing hero title had no space between "scrutiny." and "Validated" (one unbreakable word, cut off on phones; also smaller on phones); Upload: loaded-plan row stacks, sample "Download" button no longer clipped, header rows wrap, tighter padding; Report: trust badge stacks above the clause text on phones; 3D view starts with controls folded on phones, and its control labels are now translated (new `v3d.*` keys in en/bn); Review sticky bar is compact on phones. Step pages use 16 px side padding on phones. No page scrolls sideways at 360 px on any screen. Desktop layout unchanged apart from the hero space. 131 tests pass.
- 2026-11-20: `/docs` is now public by default (Ismail's choice, "keep public"). The earlier line below said "off by default"; that was the first version and is corrected. Admin can still set off, scheduled or restricted with `DOCS_ADMIN_TOKEN`. Tests updated; the default test now checks public and off-stays-closed.
- 2026-11-20: Added the `/docs` module (`src/docs/`): pitch sections, technical documentation (stack, API, data, AI, performance, security, analytics, changelog), feature matrix with live counts from the rule registry and AI status, architecture and data-flow diagrams, team section with fallback initials, search, Markdown download, print-to-PDF, copy link. Access: off by default; `/api/docs/access`, `/api/docs/payload` (403 unless open) and admin `PUT /api/docs/config` (bearer `DOCS_ADMIN_TOKEN`) with history. Restricted mode uses `DOCS_VIEW_KEY` and fails closed. Not built: in-page WYSIWYG editor, drag reorder, versioned content, analytics. Team photos and emails are not published until supplied. 130 tests pass.
- 2026-11-20: Removed the AI vendor name from user-facing text (landing FAQ and file-privacy note EN/BN, image-reading and agent error messages, layout rationale) per Ismail's rule for public content; now "our AI" / "the AI". Code comments, env vars, server logs and `/api/health` keep the model id. 116 tests pass.
- 2026-11-20: Submission recheck: README and this file said 94 tests; corrected to 116 (tsc and all 116 tests pass on main 9519215).
- 2026-11-20: Dashboard usability pass at Ismail's request (all 7 items approved). Step bar shows ticks for opened steps and "Step N of 6"; header button is "Next: <step>" ("Check another plan" on Export); Permit desk moved out of the numbered steps (unnumbered link after a divider) and opens on the checklist tab. Report: plain summary card + "See how to fix them" first, version tracking/triage/capacity tiles moved under "More details" at the bottom; plain labels ("Ask about a rule", "Why it fails and what to do"). Fixes: KPIs and change list first, AI panel below and neutral (purple removed, blue buttons only), empty trace/approval columns hidden. Review: 3-point check line, confidence badge instead of long "Why" text (reason on hover), plot data moved down, sticky "Run the checks" bar. Upload/Permit/Export copy rewritten; each export button has a one-line note; role toggle explained. Mobile step bar now uses translated labels; header button hidden on phones (step bar covers it). Every new string has a Bangla entry (machine draft, still needs native review). 116 tests pass.
- 2026-11-20: Added a favicon from the DrawFix logo mark (static, no animation): `public/favicon.svg`, `favicon-32.png`, `apple-touch-icon.png` (180 px), linked in `index.html`.
- 2026-11-20: Removed the landing hero sentence "On the demo building below, fixing the locked exit and missing stair cuts the slowest escape from 55 s to 37 s" (EN and BN) at Ismail's request. The stat tile "Slowest escape, demo building" stays. 116 tests pass.
- 2026-11-19: Added `docs/PROJECT-HANDOFF.md`, a self-contained project summary to forward to people or other Claudes (no secrets). Note: code's default fallback model is `gemini-3.1-flash-lite`, not `gemini-2.5-flash` as written above; rules group as 15 fire/escape, 3 room standards, 3 zoning, 2 drawing.
- 2026-11-19: Story is now "fewer correction rounds, faster approval" (ECPS: 45-day committee approval, many reviewers, applicant clarifications; RESEARCH.md 5a). Added `resubmission.ts` + `VersionCompare.tsx` (Report step: save version 1, upload revised DXF, see cleared / new / still open; English only for now; tests/resubmission.test.ts). DWG upload now gets a clear "SAVEAS DXF" message (tests/dwg.test.ts). Fixed a real bug: the offline room classifier called unlabelled rooms (ARCHIVE-3, FIRE-CONTROL, SECURITY-DESK) bedrooms, so the demo showed 11 failures in the report vs 9 on the landing page; geometry alone no longer makes a bedroom (tests/labels.test.ts). 116 tests pass.
- 2026-11-19: Landing rewritten in plain language (architect first, review officers second). Showcase panels now use real engine output on the demo building (were hardcoded 23.4/15.7 m with a wrong clause). FAQ no longer claims air-gapped use (Gemini sends data). Hero headline unchanged; "Validated" still in it and flagged: 12 of 23 rules are screening.
- 2026-11-19: Removed overclaiming copy: invented "~N min manual check saved" stat (formula had no source), "100% Local" (false with Gemini on), "Pre-Check Certificate", "Objections Found — Revisions Required" (sounded official). "floor(s)" labels reworded. 110 tests pass.
- 2026-11-19: Ismail asked for a finished-product look: removed the on-screen Bangla machine-draft notice
  (BanglaNotice.tsx) and "beta"/"prototype"/"DRAFT" labels in the UI and print header. The Bangla is STILL
  unreviewed by a native speaker (internal fact, keep tracking it); the glossary remains in src/i18n/glossary.ts.
  Trust badges (verified/screening/drawing) stay: they are findings data, not a disclaimer.

- 2026-11-19: Real AI features. Design rule now "AI proposes, code verifies, a person approves". Gemini layout
  proposals + verifier, fix agent with approval gate (Fixes step), plan image reading (Upload step, ported from
  the parallel thread). No-AI search baseline solves 53/53 benchmark cases; hand-written fixes cover 26/53.
  Gemini numbers: see eval/ once measured. 110 tests pass.

- 2026-11-19: Language rules: homepage always English (`LangScope`), switch hidden there, no placeholder text when a Bangla string is missing, default English.
- 2026-11-19: Bangla step 8 and docs: README Bangla section, CLAUDE.md layout/limits updated; 94 tests pass.
- 2026-11-19: Bangla step 7: Bangla questions work offline and on the server; no-match answer; fixed stateful regexes and leaked test server.
- 2026-11-19: Bangla step 6: decode \U+ escapes and MTEXT codes in DXF text; Bangla room dictionary in both classifiers.
- 2026-11-19: Bangla step 5: printable HTML report (EN / BN / both) via the browser's print dialog.
- 2026-11-19: Bangla step 4: shared glossary (prompts, tests, on-screen machine-draft notice). Native review still needed.
- 2026-11-19: Bangla step 3: Bangla interface strings (typed dictionary), Bangla digits, Bangla rule names.
- 2026-11-19: Bangla step 2: number guard rejects AI text (EN or BN) containing a number not in the finding's data.
- 2026-11-19: Bangla step 1: language switch (EN / বাংলা / both) and Bangla shown in Report, Fixes, question box, review note.
- 2026-11-19: Fixed `CLAUDE.md`: env file is `.env` (dotenv ignores `.env.local`); restored the circular-test caveat.
- 2026-11-19: Bangla readiness audit and plan added (section "Bangla readiness plan"). No code changed.
- 2026-11-19: Fixed rate limiter behind proxy; audited and fixed permit checklist and correction-letter
  classifier (trust labels, false "pass", substring mis-routing); lazy-loaded heavy steps (main chunk
  488 kB); added 22 tests (62 total).
- 2026-11-18: Researched the problem; added `RESEARCH.md`; synced this file (rule count, permits step,
  tests, Render, rate-limit bug, circular-test caveat); rewrote README to match the design rule.
- 2026-11-18: Added Vitest suite (40 tests) and fixed esbuild peer conflict (`^0.27.0`); CI runs
  `npm ci` + `npm test`.
- 2026-11-18: Made Render-deployable (`render.yaml`, `npm start` via tsx, engines); removed the
  Cloud Run deploy workflow; renamed package to `drawfix-ai`.
- Earlier: author's AI Studio to DrawFix rewrite (see "What was changed" above).
