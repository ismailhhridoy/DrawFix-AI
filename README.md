# DrawFix AI

**Automated pre-check of building plans against the Bangladesh National Building Code (BNBC 2020), with measured escape routes, clause-cited findings, AI-proposed fixes that are independently re-verified, and a human approval step.**

Live app: https://drawfix-ai.onrender.com · In-app documentation: https://drawfix-ai.onrender.com/docs · License: MIT

Built for the International AI Builders Congress 2026 (track: CivicSphere AI, GovCopilot: faster, auditable service delivery) by Team DrawFix AI.

## Summary for reviewers (read this first)

| Item | Fact |
|---|---|
| Problem | Building plans go back and forth between architects and approval offices (RAJUK, city corporations, Fire Service). Each correction round adds weeks, and deadly fires in Bangladesh repeat the same drawing-level failures: one stair where two are required, locked exits, blocked stairs. |
| Input | AutoCAD **DXF** floor plans (multi-floor), or a plan **image / PDF** that the AI traces into geometry (the reviewer confirms the result). |
| What it computes | Rooms, doors, exits and stairs; the walking route from every room to an exit on a 0.2 m navigation grid (A*); travel distance; passage widths; stair geometry; plot coverage and open space. |
| Rule set | **28 rules**: **16 verified** against the BNBC 2020 gazette text (clause number and limit read from the source), **10 screening** estimates (clearly labelled, need an officer to confirm), **2 drawing-consistency** checks. Every finding carries its trust level, clause, measured value and limit. |
| Searchable code corpus | **402 BNBC 2020 clauses** (Part 3 Ch 1 sections 1.5 to 1.19 and 1.20 to 1.21; Part 4 Ch 2, 3, 4, 5) plus 10 built-in reference notes = 412 chunks, used by the rule-help chat. |
| Where AI is used | Google Gemini proposes layout fixes, drives a fix agent, traces plan images, finds doors, classifies labels, writes plain-language explanations (English and Bangla), gives a second opinion on findings, and answers rule questions. |
| Where AI is **not** used | Every distance, width, area, limit and pass/fail is computed by plain TypeScript. The AI never outputs a measurement or a clause number. |
| Core guarantee | **AI proposes. Code verifies. A person approves.** Every AI proposal is applied to a copy of the plan and the full audit re-runs; it is kept only if its target findings clear and nothing new fails. Nothing changes the "after" plan until a reviewer ticks it. |
| Works without AI | Yes. With no Gemini key the app still parses, measures, checks, explains with fixed wording, and runs hand-written fixes through the same verifier. |
| Languages | English and Bangla (interface, findings, fixes, answers, review note, printable report). Numbers are identical in both. |
| Tests | **182 tests in 24 files** (Vitest) plus a deterministic engine evaluation (`npm run eval`). CI runs type-check, tests, eval and build on every push. |
| Stack | React 19, Vite 8, Tailwind CSS 4, three.js, TypeScript 7, Express 4, Node 22.13+, `dxf-parser`, SQLite (`node:sqlite`), `@google/genai`. |
| Custom-trained model | The team built a custom-trained model service (`ml_service/`, in the repository's pull request 1). It is paused for now because drawings from Bangladesh are hard to get as training data; the team will resume it as that data becomes available. The live product runs on the deterministic rule engine plus Gemini behind the verifier. |

## The problem, with sources

- Bangladesh logs about 27,000 fires a year: 2024 had 26,659 fires and 140 deaths ([TBS](https://www.tbsnews.net/bangladesh/country-witnesses-26659-fire-incidents-140-deaths-2024-fscd-1054826), [UNB](https://unb.com.bd/category/Bangladesh/140-people-die-in-fire-incidents-in-2024-fscd/152199)); 2025 had about 27,059 fires and 85 deaths ([bdnews24](https://bdnews24.com/bangladesh/c224c27c2bb9), [Financial Express](https://thefinancialexpress.com.bd/national/over-27000-fire-incidents-recorded-in-bangladesh-in-2025)). Most start from electrical faults, cigarettes and stoves ([TBS analysis](https://www.tbsnews.net/infograph/numbers/what-caused-most-fire-outbreaks-bangladesh-2025-1536716)), which a plan cannot show. DrawFix therefore asks one question: **can people get out?**
- The deadliest recent cases failed on drawing-level basics. Bailey Road, Dhaka, 2024, 46 dead: one staircase where two were required, no fire exits, a blocked stair ([BenarNews](https://www.benarnews.org/english/news/bengali/no-fire-exits-in-shopping-mall-where-dozens-died-in-huge-fire-03012024153137.html)). Mirpur, 2025, 16 dead: a padlocked roof door ([TBS](https://www.tbsnews.net/bangladesh/locked-roof-door-toxic-gas-caused-most-deaths-mirpur-fire-fire-service-1260761), [Dhaka Tribune](https://www.dhakatribune.com/bangladesh/393951/death-toll-rise-to-16-in-mirpur-garment-factory)). Tazreen, 2012, 112+ dead: locked exits ([Clean Clothes Campaign](https://cleanclothes.org/news/2018/tazreen-fashions-6-years)).
- RAJUK's online permit system (ECPS) reported 10,985 applications in seven months, 7,993 approved ([Financial Express](https://thefinancialexpress.com.bd/national/rajuk-gets-11000-applications-in-7-months-after-digitising-approval-process)); applications with errors or missing documents are returned ([Daily Star](https://www.thedailystar.net/city/news/rajuks-building-construction-approval-goes-online-1738060)). The construction committee approves a design within 45 days of submission ([ECPS construction permit process](https://ecps.gov.bd/permits/construction-permit/), [checklist](https://ecps.gov.bd/permits/construction-permit/cp-checklist/)).
- The authority meant to enforce BNBC 2020 was reported not yet set up ([Daily Star](https://www.thedailystar.net/news/bangladesh/news/revised-building-code-no-dedicated-body-yet-enforce-3253936)).
- BNBC 2020 was gazetted on 11 February 2021 ([TBS](https://www.tbsnews.net/bangladesh/infrastructure/updated-national-building-code-comes-effect-207469)); the gazette text used for every verified rule is the [HBRC copy](https://www.hbrcbd.org/wp-content/uploads/2023/12/BNBC-2020-Gazetted-Enhanced-unlocked.pdf).
- Closest comparable product: [Archistar](https://archistar.ai/), whose AI PreCheck is used by the [City of Austin](https://www.austintexas.gov/node/96266).
- All sources with confidence tags: [`RESEARCH.md`](RESEARCH.md).

## What the product does (end to end)

```mermaid
flowchart LR
  A[DXF plan / image / PDF] --> B[Parser: units, layers, walls, rooms, doors, exits, stairs]
  B --> C[Review: person confirms room types, exits, locked doors, plot data]
  C --> D[Rule engine: 28 rules, plain TypeScript]
  D --> E[Findings: clause, trust level, measured value, limit, location on plan]
  E --> F[Gemini proposes fixes / reads labels / second opinion / explanations]
  F --> G[Verifier: apply to a copy, re-run full audit, keep only clean proposals]
  G --> H[Person approves each change]
  H --> I[3D before/after, marked-up PDF, objection sheet, printable EN/BN report, client link]
```

1. **Open the plan.** Upload a DXF (units from `$INSUNITS`, wall layer detection, Bangla labels), or a picture/PDF with the building width typed in. Built-in sample buildings are provided.
2. **Review what was read.** The reviewer sees every room type with a confidence badge, ticks exits and locked doors, optionally enters plot data (area, road width, setbacks). A completeness check lists what the drawing contains and who approves it (division to approving office, e.g. Dhaka to RAJUK + FSCD, rule set BNBC 2020).
3. **See the verdict.** Findings are listed as *must fix* or *check*, each with the clause, the measured value in the plan, the allowed value and a trust badge. The plan view marks every finding and shades rooms by escape distance against the limit. An optional AI second opinion marks each finding real, likely misread, or check by hand; it never changes a result.
4. **Fixes.** Hand-written fixes and AI proposals are shown as before/after numbers and in 3D (changed doors glow, labelled with the numbers). The reviewer approves each change; the after-plan is re-audited.
5. **Decide and send.** Export a marked-up PDF with findings numbered on each floor, an objection sheet, a PDF report, a printable English/Bangla report, a 3D picture, or a client link (the client opens the fixes and 3D with no sign-in).

Two roles share the same engine: **review officer** (first-pass audit, objection sheet, version compare) and **architect** (pre-filing check, fixes, permit desk with checklist and correction-letter reader).

## Design principle: AI proposes, code verifies, a person approves

Large language models can misquote a clause or invent a number, and in fire safety a wrong citation is worse than less flexibility. DrawFix keeps the model out of every decision that matters:

- **Code computes.** `src/engine/ruleEngine.ts` produces every measurement and verdict from the parsed geometry.
- **AI proposes.** Layout edits are expressed in a small validated edit language (`src/engine/layoutEdits.ts`: unlock, widen or move a door, add an exit door, move a wall, add a stair core, set a stair value, fix a dimension text). Out-of-bounds values and unknown ids are rejected before anything runs.
- **Code verifies.** `verifyCandidate` applies the edits to a copy and re-runs the whole audit. A proposal is accepted only if its target findings are gone and nothing new fails or warns.
- **A person approves.** `applyApprovedChanges` re-applies only ticked changes and re-audits again.
- **Number guard.** `src/engine/numberGuard.ts` rejects any AI sentence (English or Bangla) that contains a number not present in the finding's own data and falls back to fixed wording. Clause numbers must match exactly.
- **Graceful degradation.** No key, quota exhausted, or model busy: the app keeps working with fixed wording and fixed fixes. Backup keys rotate automatically (`src/ai/keyPool.ts`), busy replies are retried, and model tiers (light, standard, heavy) fall back to each other.

### Trust levels on every finding

| Level | Meaning |
|---|---|
| `verified` | The limit and clause were read in the BNBC 2020 gazette text. Shown as "Checked against the law". |
| `screening` | A prototype threshold whose governing clause or table has not been verified against the gazette (for example occupant-load factors, Dhaka 2008 FAR and coverage ladder). Shown as "Estimate: officer to confirm". |
| `drawing` | A consistency check on the drawing itself, not a code rule (for example a dimension text that disagrees with its measured endpoints). |

The audit also returns a **"Not checked"** list: anything the engine could not assess and why (for example plot data not entered, stair values not written in the drawing). Nothing is guessed to fill a gap.

## Rule catalogue (28 rules, from `src/engine/rules.ts`)

### Verified against BNBC 2020 (16)

| Rule | What it checks | Source |
|---|---|---|
| `bnbc_p4_exit_door_width` | Exit door clear width at least 1 m | Part 4, Ch 3, Sec 3.9.3 |
| `bnbc_p4_exit_unobstructed` | Exit door not locked or blocked | Part 4, Ch 3, Sec 3.4.3 |
| `screen_travel_distance` | Walking distance to an exit within the maximum travel path by occupancy and sprinkler status (residential 45 m, or 60 m sprinklered; industrial 60 m, or 120 m sprinklered; mixed use takes the residential row) | Part 4, Ch 3, Table 4.3.8 |
| `bnbc_1.13.8.2_travel_distance` | Office cabin within 16 m of an exit | Part 3, Ch 1, Sec 1.14.8.2 |
| `bnbc_1.13.8.2_passage_width` | Clear passage at least 0.75 m | Part 3, Ch 1, Sec 1.14.8.2 |
| `bnbc_1.13.5_stair_headroom` | Stair headroom at least 2.15 m | Part 3, Ch 1, Sec 1.14.5.4 |
| `bnbc_1.13.5_stair_handrail` | Handrail at least 0.9 m above the nosing | Part 3, Ch 1, Sec 1.14.5.6 |
| `bnbc_1.13.5_stair_proportion` | Two risers plus one tread between 610 and 648 mm | Part 3, Ch 1, Sec 1.14.5.2 |
| `bnbc_3.12_habitable_area` | Bedroom area at least 9.5 m² | Part 3, Ch 1, Sec 1.14.2.2 |
| `bnbc_bedroom_width` | Bedroom width at least 2.9 m | Part 3, Ch 1, Sec 1.14.2.2 |
| `bnbc_3.16_daylight_ventilation` | Habitable room has a window (existence only; the area ratio is not checked) | Part 3, Ch 1, Sec 1.19.6, Table 3.1.12 |
| `bnbc_4.4.1_highrise` | Building over 33 m flags the extra high-rise fire requirements | Part 3, Ch 2, Sec 2.4.4 |
| `bnbc_1.8.8_front_setback` | Front open space at least the larger of 1.5 m and 4.5 m minus half the road width | Part 3, Ch 1, Sec 1.8.8.1 |
| `bnbc_1.8.9_rear_setback` | Rear open space 2.5 m (plots 134 to 268 m²) or 3.0 m (over 268 m²), detached residential | Part 3, Ch 1, Sec 1.8.9.1, Table 3.1.5 |
| `bnbc_1.8.9_side_setback` | Side open space 1.25 m (3.0 m above 10 storeys or 33 m on plots over 268 m²), detached residential | Part 3, Ch 1, Sec 1.8.9.1, Table 3.1.5 |
| `bnbc_1.8.4_open_area` | At least 33 percent of the plot left open (courtyards counted as built, so the figure errs low) | Part 3, Ch 1, Sec 1.8.4 |

### Screening estimates, clearly labelled (10)

`bnbc_p4_dual_exit_count` (two exits needed), `bnbc_p4_stair_continuity` (stair reaches ground), `bnbc_p4_stair_discharge` (stair leads out to the street), `egress_no_route` (no route from a room to an unlocked exit), `bnbc_4.3.9_exit_capacity` and `bnbc_4.3.9_stair_capacity` (width against estimated occupant load), `imarat_rule16_mgc` (ground coverage), `imarat_rule16_far` (floor area ratio), `imarat_rule17_setback` (setbacks for cases the BNBC table does not cover here). The Dhaka Imarat Nirman Bidhimala 2008 ladders are simplified.

### Drawing consistency (2)

`cad_dimension_override_mismatch` (typed dimension differs from measured endpoints) and `input_exits_unidentified` (no exit could be identified, so travel distances cannot be measured until the reviewer marks one).

## How the engine reads and measures a plan

- **Parser** (`src/engine/dxfParser.ts`, `geometry.ts`): honours `$INSUNITS` (mm, cm, m, inch, foot); retries as millimetres if the extent exceeds 400 m and refuses with a clear message otherwise (a 71 MB real file with wrong units once built a billion-cell grid; now handled). Finds the wall layer by name, then by most line work. Rooms come from room polylines or from the regions the walls enclose. Door widths are measured from the wall gap, never trusted from a block name. Doors drawn as an arc beside a gap, or only as wall jambs, are detected. Ground-floor doors in the outer wall are taken as exits when none are named (and the parser says so).
- **Labels** (`banglaText.ts`, `localIntelligence.ts`): Unicode Bangla labels and AutoCAD `\U+XXXX` escapes are decoded, MTEXT codes stripped, and rooms classified by a Bangla and English dictionary. Geometry alone never makes a bedroom.
- **Pathfinding** (`pathfinding.ts`): A* on a 0.2 m grid, multi-floor, per-room route to the nearest unlocked exit. Escape time uses 1.2 m/s on the level (0.92 m/s where a bottleneck forms) and 0.75 m/s on stairs; the 3D view states these assumptions and that it is not a certified evacuation analysis. Narrow passages under 0.75 m are detected in both directions; pinches under 0.4 m are ignored as double-line wall artefacts. A blocked room is reported as "No route", never as a fake distance.
- **No invented data.** Plot area, road width and setbacks stay empty until a person enters them; zoning is then listed under "Not checked". Stair values are checked only when written in the drawing.
- **Audit record** (`auditRecord.ts`): every audit records engine version, rule set, plan fingerprint, jurisdiction and the approved fixes, shown in the report, export and PDF.

## AI layer

| Feature | Endpoint | What the model does | What code does |
|---|---|---|---|
| Layout fix proposals | `POST /api/ai/propose-layout-fixes` | Suggests edits in the edit language, two rounds using the engine's reasons | Validates bounds and ids, applies to a copy, re-audits, keeps only clean proposals |
| Fix agent | `POST /api/ai/agent-step` | Works through tools: run audit, get floor, try edits, stage, finish | Stages nothing that fails the verifier; nothing applies until approved |
| Plan image reading | `POST /api/ai/read-plan-image` | Traces walls, doors, rooms, stairs in 0 to 1000 image units (never metres) | Scales to metres from the building width the reviewer types; reviewer confirms in Review |
| Door finding | `POST /api/ai/find-doors` | Labels numbered wall gaps as door, exit or window | Reviewer confirms every label |
| Second opinion | `POST /api/ai/review-plan` | Looks at each floor picture and marks each finding real, likely misread, or check by hand | Never changes the audit |
| Explanations | `POST /api/ai/explain-violations`, `narrate-fixes` | Plain-language text in English and Bangla | Number guard; fixed templates on rejection |
| Label reconciliation, conventions | `POST /api/ai/reconcile-labels`, `infer-conventions` | Classifies room labels and drawing conventions | Validates ids and room types, falls back to keyword rules |
| Permit desk | `POST /api/ai/interpret-corrections`, `deficiency-memo` | Sorts correction-letter items, drafts a review note | Whole-word classifier fallback; note labelled as a draft, not an approval |
| Rule help chat | `POST /api/rag/query` | Answers only from retrieved clauses; says so when the corpus does not cover a question | Retrieval, citations with trust level, 12 s answer limit with fallback to the clause text |

**Rule help retrieval** (`server.ts`): lexical scoring (clause, title, keywords, text; filler words dropped, simple stemming, rare words weighted higher) combined with embeddings once the corpus has been embedded. Embedding runs in the background after start-up, paced under the free-tier rate limit; until it finishes, lexical retrieval is used. Linked clauses (a clause graph) are added to the context. Answers are cached.

**Reliability**: `src/ai/keyPool.ts` rotates across `GEMINI_API_KEY` plus `GEMINI_API_KEYS` on quota or key errors and retries busy replies after 1 s and 3 s. Models are routed by tier (`GEMINI_MODEL_LIGHT`, `GEMINI_MODEL_STANDARD`, `GEMINI_MODEL_HEAVY`) with fallbacks. `GET /api/health` reports configured keys, models, corpus size, embedding progress, cache stats, last AI error and the deployed commit.

## Rule help chat

A chat drawer on every screen (including the home page) answers questions about the building code, in English or Bangla, for example "What is the minimum stair headroom?" or "How wide must an exit door be?".

- **Grounded in clauses.** It retrieves from 412 chunks: 402 clauses of BNBC 2020 (Part 3 Ch 1 sections 1.5 to 1.19 and 1.20 to 1.21; Part 4 Ch 2, 3, 4, 5) plus 10 built-in notes. The answer is written only from the retrieved text; when the corpus does not cover a question it says so and cites nothing.
- **Every answer cites its sources.** The chat shows the part and clause number of each source; the API also returns the clause title, the source text and a trust label. Imported clauses are marked as not yet checked by a reviewer; the 28 audit rules keep their own verified, screening and drawing labels.
- **Retrieval.** Lexical scoring (filler words dropped, stemming, rare words weighted higher) is combined with Gemini embeddings once the corpus has been embedded in the background; a clause graph adds the clauses a clause points to. Until embeddings finish, lexical retrieval answers on its own.
- **Speed and reliability.** New questions answer in about 2 to 4 seconds. The query embedding has a 4 second limit and the answer a 12 second limit, after which the retrieved clause text is shown directly. Answers are cached. With no Gemini key the chat still returns the best matching clauses.
- **Bangla.** Bangla questions are understood offline through a Bangla synonym map.
- **Endpoint.** `POST /api/rag/query`; embedding progress is reported by `GET /api/health`.
- **Corpus rebuild.** `npm run ingest` reads `corpus/source/*.txt` (text extracted from the gazette PDF) and writes `corpus/imported.json`.

## Bangla

Switch **EN**, **বাংলা** or **EN + বাংলা** in the header; the home page is always English. Interface, findings, rule names, fixes, answers and the review note are available in Bangla; digits change, numbers do not. Export includes a printable report in English, Bangla or both (the browser shapes Bangla correctly; save as PDF from the print dialog). The question box understands Bangla questions without AI. The Bangla wording is a machine draft pending native review (glossary in `src/i18n/glossary.ts`; the typed dictionary fails `tsc` if a key is missing).

## Backend, data and security

| Area | Detail |
|---|---|
| Server | Express 4 on Node 22.13+ (`server.ts`), Vite middleware in development, static build in production. |
| Parsing and measuring | In the browser. The server keeps no uploaded DXF. |
| AI calls | From the server only; when AI is on, the relevant drawing data is sent to the AI service. With no key nothing is sent. |
| Accounts (built, screens hidden) | `src/server/*`: applicant, officer, admin roles; saved projects; submit; officer approve, reject or request changes; **hash-chained audit log** with a verify endpoint (`GET /api/audit/verify`); `node:sqlite`. Build with `VITE_SHOW_ACCOUNTS=1` to show the screens. |
| Client link | `POST /api/share` stores only walls, doors and rooms (not DXF text) under a random 24-character token; 3.5 MB cap, 30 links per hour per IP, expires after `SHARE_DAYS` (default 30). `GET /api/share/:token`. |
| Rate limit | 40 requests per minute per IP by default (`RATE_LIMIT_PER_MIN`), proxy-aware (`trust proxy`). |
| Headers | `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Strict-Transport-Security` in production. |
| /docs access | Public by default; admin can switch off, schedule or key-protect it (`DOCS_ADMIN_TOKEN`, `DOCS_VIEW_KEY`, constant-time key checks, fails closed). |
| Persistence on free hosting | Render's free disk is temporary: accounts, client links and cached embeddings reset on each deploy. Set `DATA_DIR` to a persistent disk to keep them. |

## Evaluation and testing

- **182 tests, 24 files** (`npm test`): rule engine and sample-building baselines, a hand-checked arithmetic plan, parser edge cases (foreign CAD conventions, wrong units, jamb doorways, big files, Bangla labels), permit classifier honesty, AI verifier and agent gate with a stubbed model, vision readings, door finding, second opinion, key pool, share links, accounts and audit chain, server rate limit and headers, resubmission compare, markup export, the BNBC 2020 open-space rules, and docs access and Markdown export.
- **Deterministic engine evaluation** (`npm run eval`, writes `eval/engine-latest.md`, no AI, repeatable): drawn defects found 3/3 on the Gazipur demo (narrow exit, locked exit, over-long cabin route); the no-AI fix search finds a verifier-accepted fix for 40/40 benchmark cases; 7/7 walled-up exits are caught; three foreign-CAD fixtures read as 8 rooms, 8 doors; identical findings on repeated runs.
- **AI evaluation** (`npm run eval:ai`, needs a key): measures proposals, the agent and image reading against the demo buildings.
- **CI** (`.github/workflows/ci.yml`): `npm ci`, `npm run lint` (tsc), `npm test`, `npm run eval`, `npm run build`.
- **What the numbers mean.** Sample-building baselines are recorded from the engine's own output, so they catch regressions; the hand-checked test (a 36 x 4 m hall with one exit: 144 m², about 18 m travel, fails the 16 m limit, passes at 22.5 m sprinklered) checks the arithmetic independently. The demo buildings are generated drawings. During development the team also opened 10 to 15 other drawings in the app; that was a smoke test, not an accuracy study, and no accuracy figure on real approved or rejected plans is claimed.

| Demo building | Before fixes | After fixes | Slowest escape |
|---|---|---|---|
| Gazipur 3-storey RMG | 9 fail, 2 warn | 0 / 0 | 54.7 s to 36.7 s |
| Gazipur multi-wing L2 | 7 fail, 1 warn | 0 / 0 | 31.3 s to 12.7 s |
| Mirpur RMG floor 4 | 6 fail, 1 warn | 0 / 0 | 24.7 s to 16.7 s |
| Dhanmondi residential L3 | 5 fail, 2 warn | 0 / 0 | 26.7 s to 12.1 s |

These figures are computed by the engine on the built-in generated buildings (the same run `npm test` guards).

## Run locally

```bash
npm install
cp .env.example .env      # optional: add GEMINI_API_KEY (https://aistudio.google.com/apikey)
npm run dev               # http://localhost:3000
npm run lint              # type-check
npm test                  # 182 tests
npm run eval              # deterministic engine evaluation
npm run ingest            # rebuild corpus/imported.json from corpus/source/*.txt
npm run build && npm start
```

| Variable | Purpose |
|---|---|
| `GEMINI_API_KEY`, `GEMINI_API_KEYS` | Primary key and comma-separated backups (rotated on quota or key errors). Optional. |
| `GEMINI_MODEL_LIGHT`, `_STANDARD`, `_HEAVY`, `GEMINI_EMBEDDING_MODEL` | Per-task model routing. |
| `RATE_LIMIT_PER_MIN`, `TRUST_PROXY` | Rate limiting behind a proxy. |
| `DATA_DIR` | Persistent folder for accounts, client links and embeddings. |
| `SHARE_DAYS` | Client link lifetime (default 30). |
| `DOCS_ADMIN_TOKEN`, `DOCS_VIEW_KEY` | /docs administration and restricted mode. |
| `VITE_SHOW_ACCOUNTS=1` | Show the sign-in screens at build time. |
| `AI_CACHE=0` | Disable the AI answer cache. |

**Deploy:** `render.yaml` is a Render blueprint (Node 22, health check `/api/health`). Free instances sleep after about 15 minutes idle (about a minute to wake); ping `/api/health` every 10 minutes to keep the demo awake.

## Repository map

| Path | Contents |
|---|---|
| `server.ts`, `aiDesignRoutes.ts` | Express app, AI and retrieval endpoints, health, rate limit, model and key fallback |
| `src/engine/` | Parser, geometry, pathfinding, rule engine, rule registry, edit language and verifier, fix agent, vision reading, door finder, AI reviewer, permit engine, resubmission compare, markup export, audit record, jurisdiction, number guard, Bangla text |
| `src/ai/`, `src/rag/` | Key pool, persistence of AI jobs, clause chunker, clause graph, embeddings store, answer cache |
| `src/server/` | Accounts, projects, audit chain, share links, SQLite |
| `src/components/`, `src/i18n/` | React screens, 3D views, Bangla and English dictionaries, glossary |
| `src/docs/` | The /docs page: content, features, team, diagrams, access control |
| `corpus/` | BNBC 2020 source text (`source/`), the gazette PDF (`pdf/`), searchable chunks (`imported.json`) |
| `tests/`, `scripts/`, `eval/` | Vitest suites, evaluation and ingest scripts, evaluation output |
| `RESEARCH.md`, `CLAUDE.md`, `docs/` | Sourced research with confidence tags, full project handoff and update log |
| `video/` | Separate Remotion project that renders the landing film from real screenshots |

## Roadmap after the hackathon

1. Build an evaluation set from real Bangladeshi plans (approved and rejected, with officer reasons), labelled by a licensed architect, and report precision and recall per rule.
2. Read the remaining screening clauses against the gazette and move them to verified; add a named reviewer and date per rule.
3. Add inputs the verified rules need (construction type for height by road width, parking, ceiling height) and parse windows.
4. Load RAJUK local amendments as separate jurisdiction rule packs with effective dates.
5. Native Bangla review; persistent storage for accounts and client links; measured time-to-approval with a pilot office.

## Sources

| Topic | Source |
|---|---|
| Building code text | [BNBC 2020 gazette (HBRC copy)](https://www.hbrcbd.org/wp-content/uploads/2023/12/BNBC-2020-Gazetted-Enhanced-unlocked.pdf); [TBS on its commencement](https://www.tbsnews.net/bangladesh/infrastructure/updated-national-building-code-comes-effect-207469) |
| RAJUK rules and permits | [RAJUK laws page](https://rajuk.gov.bd/pages/static-pages/6922e0df933eb65569e28f3e); [ECPS construction permit](https://ecps.gov.bd/permits/construction-permit/), [checklist](https://ecps.gov.bd/permits/construction-permit/cp-checklist/), [process manual](https://ecps.gov.bd/permits/construction-permit/cp-process-manual/) |
| Fire statistics | [TBS 2024](https://www.tbsnews.net/bangladesh/country-witnesses-26659-fire-incidents-140-deaths-2024-fscd-1054826); [TBS 2025](https://www.tbsnews.net/bangladesh/over-27000-fires-2025-75-day-average-fire-service-report-1357271); [fire causes](https://www.tbsnews.net/infograph/numbers/what-caused-most-fire-outbreaks-bangladesh-2025-1536716) |
| Incidents | [Bailey Road](https://www.benarnews.org/english/news/bengali/no-fire-exits-in-shopping-mall-where-dozens-died-in-huge-fire-03012024153137.html); [Mirpur 2025](https://www.tbsnews.net/bangladesh/locked-roof-door-toxic-gas-caused-most-deaths-mirpur-fire-fire-service-1260761); [Tazreen](https://cleanclothes.org/news/2018/tazreen-fashions-6-years) |
| Permit delays | [Financial Express on RAJUK applications](https://thefinancialexpress.com.bd/national/rajuk-gets-11000-applications-in-7-months-after-digitising-approval-process); [Daily Star on the ECPS outage](https://www.thedailystar.net/news/bangladesh/news/server-hack-rajuk-services-halted-over-2-months-3947951) |
| Comparable tools | [Archistar](https://archistar.ai/); [City of Austin](https://www.austintexas.gov/node/96266) |
| Full list with confidence tags | [`RESEARCH.md`](RESEARCH.md) |

## Team

| Member | Role |
|---|---|
| Ismail H Hridoy | Founder, Full Stack Developer, UI Designer |
| Alhin Arabia Tonu | ML and Deep Learning Expert |
| Montasin Mamun | AI/ML Expert |
| Barkat Ullah Shah Riyad | Researcher |
| Arafat Islam | Backend Developer |

More: [`CLAUDE.md`](CLAUDE.md) (handoff and dated update log), [`RESEARCH.md`](RESEARCH.md) (sources), [`docs/PROJECT-HANDOFF.md`](docs/PROJECT-HANDOFF.md).
