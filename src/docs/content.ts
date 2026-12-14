// /docs content. Plain data, so it can be edited, reordered, exported to Markdown and added to.
// Rules: only confirmed facts. Anything without data says so. No model names in this file.
export type Block =
  | { t: 'p'; text: string }
  | { t: 'ul'; items: string[] }
  | { t: 'table'; head: string[]; rows: string[][] }
  | { t: 'note'; text: string }
  | { t: 'live'; key: 'rules' | 'buildings' | 'ai' | 'steps' }
  | { t: 'features' }
  | { t: 'team' }
  | { t: 'diagram'; key: 'architecture' | 'dataflow' };

export type GroupId = 'pitch' | 'product' | 'engineering' | 'operations';

export interface Section {
  id: string;
  group: GroupId;
  title: string;
  blocks: Block[];
}

export const GROUPS: { id: GroupId; title: string }[] = [
  { id: 'pitch', title: 'Pitch' },
  { id: 'product', title: 'Product' },
  { id: 'engineering', title: 'Engineering' },
  { id: 'operations', title: 'Operations' },
];

export const SECTIONS: Section[] = [
  // ---------- PITCH ----------
  {
    id: 'problem', group: 'pitch', title: 'Problem',
    blocks: [
      { t: 'p', text: 'Building plans go back and forth between architects and RAJUK reviewers, and every correction round adds weeks.' },
      { t: 'ul', items: [
        'RAJUK\'s own site says the building construction committee approves a design within 45 days of submission, depending on how often it meets. (Official site.)',
        'A file passes through several officers. The workflow has an "Applicants\' Clarifications" step, where correction rounds happen. (Official site.)',
        'Egress is an official review item: RAJUK\'s review checklists include "Means of Egress". (Official checklist.)',
      ] },
      { t: 'p', text: 'Fire is the stake that matters most. Bangladesh records about 27,000 fires a year (2024: 26,659 fires, 140 deaths). Most fires start from electrical faults or cooking, which a plan check cannot see. So DrawFix asks one question only: can people get out?' },
      { t: 'ul', items: [
        'Sources: fire statistics, TBS (tbsnews.net/bangladesh/country-witnesses-26659-fire-incidents-140-deaths-2024-fscd-1054826) and bdnews24 (bdnews24.com/bangladesh/c224c27c2bb9).',
        'Sources: Bailey Road, BenarNews (benarnews.org, no-fire-exits-in-shopping-mall-where-dozens-died-in-huge-fire); Mirpur 2025, TBS (tbsnews.net/bangladesh/locked-roof-door-toxic-gas-caused-most-deaths-mirpur-fire-fire-service-1260761); Tazreen, Clean Clothes Campaign (cleanclothes.org/news/2018/tazreen-fashions-6-years).',
        'Sources: RAJUK permit process, ECPS (ecps.gov.bd/permits/construction-permit/); permit volume, Financial Express (thefinancialexpress.com.bd/national/rajuk-gets-11000-applications-in-7-months-after-digitising-approval-process).',
      ] },
      { t: 'note', text: 'Bailey Road, Dhaka, 2024: 46 dead. One staircase where two were required, and no fire exits. Mirpur, 2025: 16 dead, a padlocked roof door. Tazreen, 2012: 112 or more dead, locked exits. These are drawing-level and fit-out failures, and the drawing-level ones are what a plan check can catch.' },
    ],
  },
  {
    id: 'solution', group: 'pitch', title: 'Solution',
    blocks: [
      { t: 'p', text: 'DrawFix AI checks a floor plan against Bangladesh building rules before it is filed. A user opens an AutoCAD DXF (or a plan picture or PDF, which the AI traces and the reviewer confirms). The app finds the rooms, doors, exits and stairs, measures the walking route from every room to an exit, and runs 28 rule checks: 16 read from the BNBC 2020 text, 10 labelled estimates, and 2 drawing-consistency checks.' },
      { t: 'ul', items: [
        'AI proposes. Code verifies. A person approves. Every AI fix is applied to a copy of the plan and the whole audit re-runs; it is kept only if its findings clear and nothing new fails.',
        'Every finding shows its clause, the measured value, the limit and a trust level: verified, screening or drawing.',
        'Every limit the app cannot check is listed as "Not checked", with the reason. Nothing is guessed.',
        'Reports come in English and Bangla, and the numbers are identical in both.',
        'The app keeps working with no AI at all: fixed wording and hand-written fixes go through the same verifier.',
      ] },
    ],
  },
  {
    id: 'why-now', group: 'pitch', title: 'Why now',
    blocks: [
      { t: 'ul', items: [
        'Permit volume is high. The reported figure is 10,985 online permit applications in seven months, of which 7,993 were approved. This is a single source and needs confirming before it is quoted.',
        'AI can now read plan drawings and suggest layout fixes, and a rule engine can check every suggestion. A pure-AI answer is hard to audit; this combination is not.',
        'The enforcement authority for the 2020 building code (BBRA) is reported not yet set up. (Single source.)',
      ] },
    ],
  },
  {
    id: 'demo', group: 'pitch', title: 'Product demo',
    blocks: [
      { t: 'p', text: 'The demo uses built-in generated buildings. Opening one takes three steps: Open the plan, See the verdict, Decide and send. Fixes and the 3D view are inside those steps.' },
      { t: 'table', head: ['Sample plan', 'Before', 'After fixes', 'Slowest escape'], rows: [
        ['Gazipur 3-storey RMG factory', '9 fail, 2 warn', '0 fail, 0 warn', '54.7 s to 36.7 s'],
        ['Gazipur multi-wing L2', '7 fail, 1 warn', '0 fail, 0 warn', '31.3 s to 12.7 s'],
        ['Mirpur RMG floor 4', '6 fail, 1 warn', '0 fail, 0 warn', '24.7 s to 16.7 s'],
        ['Dhanmondi residential L3', '5 fail, 2 warn', '0 fail, 0 warn', '26.7 s to 12.1 s'],
      ] },
      { t: 'note', text: 'These figures are computed by the engine on 14 December 2026 on generated buildings. The tests guard them against regressions. The hand-checked test (a 36 by 4 m hall with one exit) verifies the arithmetic independently. They are not an accuracy figure on real approved or rejected plans, and none is claimed.' },
    ],
  },
  {
    id: 'market', group: 'pitch', title: 'Market opportunity',
    blocks: [
      { t: 'p', text: 'Market size has not been sourced yet, so no figure is shown here. Buyers identified so far:' },
      { t: 'ul', items: [
        'Approval offices (RAJUK, city corporations): a first-pass audit for reviewers.',
        'Architects and developers: a pre-check before filing.',
        'Insurers: a view of egress risk (not yet tested).',
      ] },
    ],
  },
  {
    id: 'business-model', group: 'pitch', title: 'Business model',
    blocks: [
      { t: 'p', text: 'A licence for approval offices, a subscription for architects and developers, and risk reports for insurers. The product goal is fewer correction rounds and faster permits, which will be measured in a pilot with an approval office.' },
    ],
  },
  {
    id: 'competition', group: 'pitch', title: 'Competition',
    blocks: [
      { t: 'p', text: 'Closest competitor: Archistar AI PreCheck (Australia, US and Canada; a City of Austin contract in 2024). Other plan-review tools exist for US codes. None covers Bangladesh. DrawFix differs in four ways:' },
      { t: 'table', head: ['', 'Archistar AI PreCheck', 'DrawFix AI'], rows: [
        ['Rules', 'Other jurisdictions', 'Bangladesh BNBC 2020, with clause and measured value on every finding'],
        ['Language', 'English', 'English and Bangla'],
        ['Input', 'BIM models and PDFs (per their public pages)', '2D AutoCAD DXF, plus plan pictures and PDFs read by AI and confirmed by a person'],
        ['Trust', 'Not shown per finding', 'Verified, screening or drawing on every finding; "Not checked" list'],
        ['Fixes', 'Flagged issues', 'Proposed fixes that are re-verified by the rule engine, shown in 3D before and after'],
      ] },
      { t: 'note', text: 'Where others are ahead: city pilots and customers, results on large sets of real plans, patents and portal integrations. DrawFix has no pilot yet.' },
    ],
  },
  {
    id: 'advantage', group: 'pitch', title: 'Unique advantage',
    blocks: [
      { t: 'ul', items: [
        'Fixed rule engine: every distance, width, area and pass/fail is calculated in code. Our AI never outputs a measurement or a clause number.',
        'Closed verification loop: AI proposals are applied to a copy and re-audited by the same engine, so a fix cannot silently create a new violation.',
        'Trust levels on every finding, and a "Not checked" list. Honest about limits.',
        'Works without AI: the app still runs with fixed wording and hand-written fixes.',
        'Number guard: an AI sentence with a number that is not in the data is rejected, in English and in Bangla.',
        'Audit record: every audit stores the engine version, rule set, plan fingerprint and approved fixes.',
      ] },
    ],
  },
  {
    id: 'gtm', group: 'pitch', title: 'Go-to-market',
    blocks: [
      { t: 'ul', items: [
        'Step 1: review officers use the first-pass audit, the objection sheet and the version compare.',
        'Step 2: architects check plans before filing and share a client link with the fixes and 3D.',
        'Step 3: pilot with an approval office on real plans, measure correction rounds and time to approval, and add RAJUK local amendments as separate rule packs.',
      ] },
    ],
  },
  { id: 'team', group: 'pitch', title: 'Team', blocks: [{ t: 'team' }] },
  {
    id: 'vision', group: 'pitch', title: 'Vision',
    blocks: [
      { t: 'p', text: 'Faster, auditable service delivery: every plan is checked before it is filed, and every reviewer starts from a measured first pass.' },
    ],
  },

  // ---------- PRODUCT ----------
  {
    id: 'overview', group: 'product', title: 'Product overview',
    blocks: [
      { t: 'p', text: 'DrawFix AI reads AutoCAD floor plans and checks them against Bangladesh building rules: fire egress, stair geometry, room standards, plot open space and coverage, and dimension accuracy. Two roles share one engine.' },
      { t: 'table', head: ['User', 'Use case'], rows: [
        ['Plan review officer', 'First-pass audit; objection sheet; marked-up drawing; compare a resubmitted drawing with the last one'],
        ['Architect', 'Check a plan before filing; see what to fix; before and after in 3D; share a client link; re-check after changes'],
        ['Permit desk (architect)', 'Pre-filing checklist; read a correction letter and sort its items'],
      ] },
      { t: 'ul', items: [
        'Open the plan: DXF upload (units, wall layer, Bangla labels), or a picture or PDF with the building width typed in. Built-in sample buildings.',
        'Review what was read: room types with confidence, exits and locked doors ticked by a person, plot data, a completeness check and the approving office.',
        'See the verdict: findings on the plan with clause, measured value, limit and trust badge; escape distance shading; optional AI second opinion.',
        'Decide and send: fixes verified by the engine, 3D before and after, marked-up PDF, objection sheet, report PDF, printable English and Bangla report, client link.',
      ] },
    ],
  },
  { id: 'features', group: 'product', title: 'Feature matrix', blocks: [{ t: 'features' }] },
  {
    id: 'rules', group: 'product', title: 'Rule catalogue',
    blocks: [
      { t: 'live', key: 'rules' },
      { t: 'p', text: 'Every rule lives in one registry (src/engine/rules.ts) with its name, citation, trust level and note. The limits below were read in the BNBC 2020 gazette text (HBRC copy: hbrcbd.org/wp-content/uploads/2023/12/BNBC-2020-Gazetted-Enhanced-unlocked.pdf).' },
      { t: 'table', head: ['Check', 'Limit', 'Source'], rows: [
        ['Exit door width', 'At least 1 m', 'Part 4, Ch 3, Sec 3.9.3'],
        ['Exit door locked or blocked', 'At least one open exit', 'Part 4, Ch 3, Sec 3.4.3'],
        ['Travel distance to an exit', 'Residential 45 m (60 m sprinklered); industrial 60 m (120 m sprinklered)', 'Part 4, Ch 3, Table 4.3.8'],
        ['Office cabin to an exit', 'At most 16 m', 'Part 3, Ch 1, Sec 1.14.8.2'],
        ['Passage width', 'At least 0.75 m', 'Part 3, Ch 1, Sec 1.14.8.2'],
        ['Stair headroom', 'At least 2.15 m', 'Part 3, Ch 1, Sec 1.14.5.4'],
        ['Stair handrail height', 'At least 0.9 m', 'Part 3, Ch 1, Sec 1.14.5.6'],
        ['Stair step proportion', '2 risers + 1 tread between 610 and 648 mm', 'Part 3, Ch 1, Sec 1.14.5.2'],
        ['Bedroom area and width', 'At least 9.5 m² and 2.9 m', 'Part 3, Ch 1, Sec 1.14.2.2'],
        ['Window in a habitable room', 'Must exist (area ratio not checked)', 'Part 3, Ch 1, Sec 1.19.6'],
        ['Tall building', 'Over 33 m: extra fire requirements flagged', 'Part 3, Ch 2, Sec 2.4.4'],
        ['Front open space', 'Larger of 1.5 m and 4.5 m minus half the road width', 'Part 3, Ch 1, Sec 1.8.8.1'],
        ['Rear open space (detached residential)', '2.5 m on 134 to 268 m² plots; 3.0 m above 268 m²', 'Part 3, Ch 1, Table 3.1.5'],
        ['Side open space (detached residential)', '1.25 m; 3.0 m above 10 storeys or 33 m', 'Part 3, Ch 1, Table 3.1.5'],
        ['Open area of the plot', 'At least 33 percent', 'Part 3, Ch 1, Sec 1.8.4'],
      ] },
      { t: 'note', text: 'Ten more rules are labelled screening estimates (exit count, stair continuity and discharge, occupant-load capacity, ground coverage, floor area ratio, simplified setbacks, no route from a room). Two are drawing-consistency checks. Estimates are marked "Estimate: officer to confirm" on every finding.' },
    ],
  },
  { id: 'architecture', group: 'product', title: 'Architecture', blocks: [{ t: 'diagram', key: 'architecture' }] },
  { id: 'dataflow', group: 'product', title: 'Data flow', blocks: [{ t: 'diagram', key: 'dataflow' }] },
  {
    id: 'roadmap', group: 'product', title: 'Roadmap',
    blocks: [
      { t: 'table', head: ['Horizon', 'Work'], rows: [
        ['Next', 'Build an evaluation set from real Bangladeshi plans (approved and rejected, with officer reasons), labelled by a licensed architect; report precision and recall per rule'],
        ['Next', 'Verify the remaining screening clauses against the gazette and move them to verified, with a named reviewer and date per rule'],
        ['Mid', 'Collect construction type, parking and ceiling height; read windows; add height by road width (Table 3.1.7); native Bangla review; persistent storage for accounts and client links'],
        ['Long', 'RAJUK local amendments as separate rule packs with effective dates; occupancy classes beyond RMG and residential; a pilot with an approval office measuring correction rounds and time to approval'],
      ] },
    ],
  },

  // ---------- ENGINEERING ----------
  {
    id: 'stack', group: 'engineering', title: 'Technology stack',
    blocks: [
      { t: 'table', head: ['Layer', 'Technology'], rows: [
        ['Frontend', 'React 19, Vite 8, Tailwind CSS 4, three.js (3D), motion, lucide-react, jsPDF'],
        ['Language', 'TypeScript 7 throughout, client and server'],
        ['Backend', 'Express 4 on Node 22.13 or newer, served by tsx; Vite middleware in development'],
        ['Database', 'SQLite through node:sqlite: accounts, saved projects, the audit chain and client links. The /docs settings are a JSON file'],
        ['AI', 'A hosted language and vision model called from the server only, with backup keys, tiered models and fallbacks'],
        ['Parsing', 'dxf-parser plus own geometry code (units, wall layer detection, enclosed regions, wall openings)'],
        ['Navigation', 'A* on a 0.2 m grid, multi-floor'],
        ['Testing', 'Vitest: 182 tests in 24 files, plus a deterministic engine evaluation; CI on every push'],
        ['Infrastructure', 'Render web service (free tier); health check at /api/health'],
      ] },
    ],
  },
  {
    id: 'api', group: 'engineering', title: 'API',
    blocks: [
      { t: 'table', head: ['Method', 'Path', 'Purpose', 'Auth'], rows: [
        ['GET', '/api/health', 'AI status, models, corpus size, embedding progress, last AI error, deployed commit', 'None'],
        ['POST', '/api/ai/propose-layout-fixes', 'AI layout proposals, each re-checked by the engine', 'None; rate limited'],
        ['POST', '/api/ai/agent-step', 'Fix agent step (tools: run audit, try edits, stage, finish)', 'None; rate limited'],
        ['POST', '/api/ai/read-plan-image', 'Trace a plan image or PDF into walls, doors, rooms, stairs', 'None; rate limited'],
        ['POST', '/api/ai/find-doors', 'Label numbered wall gaps as door, exit or window', 'None; rate limited'],
        ['POST', '/api/ai/review-plan', 'AI second opinion on each finding (never changes the audit)', 'None; rate limited'],
        ['POST', '/api/ai/explain-violations', 'Plain-language finding text in English and Bangla', 'None; rate limited'],
        ['POST', '/api/ai/narrate-fixes', 'Fix summary text', 'None; rate limited'],
        ['POST', '/api/ai/reconcile-labels, /api/ai/infer-conventions', 'Room label and drawing convention classification', 'None; rate limited'],
        ['POST', '/api/ai/interpret-corrections, /api/ai/deficiency-memo', 'Permit desk: correction letters and review note draft', 'None; rate limited'],
        ['POST', '/api/rag/query', 'Rule help: retrieves clauses, then answers from them only', 'None; rate limited'],
        ['POST', '/api/share', 'Create a client link (walls, doors, rooms only)', 'None; 30 per hour per IP'],
        ['GET', '/api/share/:token', 'Open a client link', 'Random token; expires after SHARE_DAYS'],
        ['POST', '/api/auth/register, /api/auth/login, /api/auth/logout; GET /api/auth/me', 'Accounts (screens hidden by default)', 'Session cookie'],
        ['GET/POST/DELETE', '/api/projects, /api/projects/:id, /api/projects/:id/submit, /api/projects/:id/decision', 'Saved projects; officer approve, reject, request changes', 'Signed-in role'],
        ['GET', '/api/audit, /api/audit/verify', 'Hash-chained audit log and its verification', 'Admin'],
        ['GET', '/api/docs/access, /api/docs/payload', 'Whether this visitor can open /docs; the /docs content and live status', 'Open only when access allows'],
        ['PUT', '/api/docs/config', 'Change /docs visibility (on, off, schedule, restricted)', 'Admin bearer token'],
      ] },
      { t: 'p', text: 'Public AI endpoints are rate limited to 40 requests per minute per IP (RATE_LIMIT_PER_MIN). /docs admin changes need the admin token set in the server environment; if it is not set, the endpoint is disabled.' },
    ],
  },
  {
    id: 'data', group: 'engineering', title: 'Data layer',
    blocks: [
      { t: 'ul', items: [
        'Sources: the uploaded DXF or plan image, the reviewer\'s entries, the rule registry, and 412 reference chunks (402 clauses imported from the BNBC 2020 gazette plus 10 built-in notes).',
        'Parsing and measuring: in the browser. Units come from the file header ($INSUNITS); a wrong header is retried as millimetres, and bad files get a clear error.',
        'Storage: the server keeps no uploaded DXF. A client link stores walls, doors and rooms only, under a random token, with an expiry. Accounts, projects and the audit chain use SQLite.',
        'Persistence note: the free hosting disk is temporary, so accounts, client links and cached embeddings reset on each deploy. A persistent DATA_DIR keeps them.',
        'Privacy: when AI is on, the relevant drawing data is sent to the AI service. Without a key, nothing is sent.',
      ] },
    ],
  },
  {
    id: 'ai', group: 'engineering', title: 'AI layer',
    blocks: [
      { t: 'table', head: ['Feature', 'What the model does', 'What code does'], rows: [
        ['Layout fix proposals', 'Suggests edits in a small edit language (move a door, add an exit, add a stair core)', 'Validates bounds and ids, applies each edit to a copy, re-runs the full audit, keeps only clean proposals'],
        ['Fix agent', 'Works through tools: run audit, get floor, try edits, stage, finish', 'Keeps only changes that pass; nothing applies until a person approves'],
        ['Plan reading', 'Traces walls, doors, rooms and stairs in image coordinates', 'Scales to metres from the width the reviewer enters; reviewer confirms'],
        ['Door finding', 'Labels numbered wall gaps as door, exit or window', 'Reviewer confirms every label'],
        ['Second opinion', 'Marks each finding real, likely misread, or check by hand', 'Never changes the audit; answers that match no finding are dropped'],
        ['Labels and explanations', 'Classifies room labels; rewrites findings in English and Bangla', 'Number guard; validation; falls back to keyword rules and fixed wording'],
        ['Rule help chat', 'Answers only from retrieved clauses and says so when the corpus does not cover a question', 'Retrieval with citations and trust level; answer time limit with fallback to the clause text'],
      ] },
      { t: 'ul', items: [
        'Retrieval: lexical scoring (filler words dropped, stemming, rare words weighted) combined with embeddings once the corpus is embedded in the background; related clauses are added through a clause graph; answers are cached.',
        'Reliability: backup keys rotate on quota or key errors, busy replies are retried, and light, standard and heavy model tiers fall back to each other.',
        'Explainability: each finding shows its clause citation, trust level and note.',
        'Number guard: AI text containing a number not in the finding\'s data is replaced with fixed wording.',
        'Custom model: the team built a custom-trained model service (ml_service, in the repository\'s pull request 1). It is paused because drawings from Bangladesh are hard to get as training data; the team will resume it as that data becomes available. The live product uses the rule engine plus the hosted model behind the verifier.',
        'Personalisation: none. Every user gets the same rules.',
      ] },
      { t: 'live', key: 'ai' },
    ],
  },
  {
    id: 'rule-chat', group: 'engineering', title: 'Rule help chat',
    blocks: [
      { t: 'p', text: 'A chat drawer on every screen answers questions about the building code in English or Bangla, for example "What is the minimum stair headroom?" or "How wide must an exit door be?". Endpoint: POST /api/rag/query.' },
      { t: 'ul', items: [
        'Grounded in clauses: it retrieves from 412 chunks (402 clauses of BNBC 2020, Part 3 Ch 1 sections 1.5 to 1.19 and 1.20 to 1.21 and Part 4 Ch 2 to 5, plus 10 built-in notes) and writes the answer only from the retrieved text. When the corpus does not cover a question it says so.',
        'Every answer cites its sources: the chat shows the part and clause number, and the API also returns the clause title, the source text and a trust label.',
        'Retrieval: lexical scoring (filler words dropped, stemming, rare words weighted) combined with embeddings once the corpus is embedded in the background, plus a clause graph that adds linked clauses. Until embeddings finish, lexical retrieval answers alone.',
        'Speed: new questions answer in about 2 to 4 seconds. The query embedding has a 4 second limit and the answer a 12 second limit, then the clause text is shown directly. Answers are cached.',
        'Works without a key (best matching clauses) and understands Bangla questions offline.',
        'Rebuild the corpus with npm run ingest (reads corpus/source/*.txt, writes corpus/imported.json).',
      ] },
    ],
  },
  {
    id: 'evaluation', group: 'engineering', title: 'Evaluation and testing',
    blocks: [
      { t: 'ul', items: [
        '182 tests in 24 files cover: the rule engine and sample baselines, a hand-checked arithmetic plan, parser edge cases (foreign CAD conventions, wrong units, jamb doorways, very large files, Bangla labels), the permit classifier, the AI verifier and agent gate with a stubbed model, plan reading, door finding, the second opinion, the key pool, client links, accounts and the audit chain, rate limiting, resubmission compare, markup export, the open-space rules, and /docs access.',
        'Engine evaluation (npm run eval, no AI, repeatable): 3 of 3 drawn defects found on the Gazipur demo; a verifier-accepted fix found for 40 of 40 benchmark cases without AI; 7 of 7 walled-up exits caught; 3 foreign-CAD fixtures read as 8 rooms and 8 doors; identical findings on repeated runs.',
        'AI evaluation (npm run eval:ai) measures proposals, the agent and image reading; it needs a key.',
        'CI runs type-check, tests, the evaluation and the build on every push.',
      ] },
      { t: 'note', text: 'Baselines on the built-in buildings come from the engine itself, so they catch regressions; they do not prove the rules are right. The team also opened 10 to 15 other drawings in the app as a smoke test. No accuracy figure on real approved or rejected plans is claimed.' },
    ],
  },

  // ---------- OPERATIONS ----------
  {
    id: 'performance', group: 'operations', title: 'Performance and scalability',
    blocks: [
      { t: 'ul', items: [
        'Parsing and measuring run in the browser; a typical plan parses in a few milliseconds and a 70 MB file loads in about 2 seconds.',
        'Heavy screens (3D, Export, Permits) load on demand, so the first screen stays small.',
        'Rule help answers new questions in a few seconds: lexical retrieval is instant, embeddings are prepared in the background, and the answer has a 12 second limit with a fallback to the clause text. Repeated questions are served from a cache.',
        'The /docs payload is cached privately for 60 seconds.',
        'Free hosting sleeps after about 15 minutes idle and takes about a minute to wake. A ping to /api/health every 10 minutes keeps it awake.',
        'Scaling is not tested beyond the free tier.',
      ] },
    ],
  },
  {
    id: 'security', group: 'operations', title: 'Security',
    blocks: [
      { t: 'ul', items: [
        'Drawings are parsed in the browser. The server keeps no uploaded DXF.',
        'Client links hold only walls, doors and rooms, use a random 24-character token, are size capped (3.5 MB), limited to 30 per hour per IP, and expire.',
        'Accounts (hidden in the interface by default): roles applicant, officer and admin; officer decisions are recorded in a hash-chained audit log that can be verified.',
        'Rate limit: 40 requests per minute per IP on AI endpoints, proxy aware.',
        'Response headers: nosniff, frame denial, referrer policy, and HSTS in production. No Content-Security-Policy header is set yet.',
        '/docs access: public by default; an admin can switch it off, schedule it, or key-protect it. Key checks run in constant time. Restricted mode fails closed when no key is set. The admin token lives only in the server environment.',
        'API keys are read from the server environment only; none are in the repository.',
      ] },
    ],
  },
  {
    id: 'analytics', group: 'operations', title: 'Analytics',
    blocks: [
      { t: 'p', text: 'Usage is not tracked. Each audit carries an audit record (engine version, rule set, plan fingerprint, jurisdiction, approved fixes). Planned measures once consent and storage are decided: plans checked, findings cleared after resubmission, correction rounds, and AI availability over time.' },
    ],
  },
  { id: 'contributors', group: 'operations', title: 'Contributors', blocks: [{ t: 'p', text: 'See Team above. The contributor list is maintained with the team section.' }] },
  {
    id: 'changelog', group: 'operations', title: 'Changelog',
    blocks: [
      { t: 'table', head: ['Date', 'Change'], rows: [
        ['2026-11-19', 'Version compare for resubmissions'],
        ['2026-11-19', 'Bangla throughout the interface and reports; printable bilingual report'],
        ['2026-11-19', 'Fix agent with approval gate; plan image reading'],
        ['2026-11-19', 'Number guard; works without AI'],
        ['2026-11-20', '/docs page: pitch, technical documentation, live status, access control'],
        ['2026-12-10', 'Rules moved to the BNBC 2020 gazette text; accounts with an audit chain; client links; AI door finding and second opinion; key pool; engine evaluation'],
        ['2026-12-11', '3D with furniture, floors and door frames; before and after on the Fixes step; AI jobs keep running across screens'],
        ['2026-12-12', 'Four new verified rules (front, rear and side open space, open area); 402 clauses of BNBC 2020 Part 3 and Part 4 in the search corpus; landing film; audit record and jurisdiction card'],
        ['2026-12-14', 'Faster rule help (background embeddings, time limits, better keyword search); team section with photos; documentation rewrite'],
      ] },
    ],
  },
];
