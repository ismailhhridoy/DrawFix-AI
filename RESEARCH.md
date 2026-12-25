# Problem research

**Review building plans faster. Get permits sooner. Fix drawings by government rules.**

Officers review faster, architects get permits sooner, and drawings are fixed by government rules. DrawFix AI reads a floor plan, checks it against Bangladesh building rules and shows every problem with the rule behind it.

From public web sources. Every claim carries a confidence tag:
**[confirmed]** several independent sources agree; **[single-source]** one outlet or one report;
**[unverified]** repeated by secondary sources, original document not found.
Anything not found is listed under "Open questions", not guessed.

## 1. The problem

Deadly building fires in Bangladesh keep repeating the same plan-level failures: a single stair where two
are required, no protected exit, exit doors locked or blocked. Rules exist (BNBC), but checking a drawing
against them depends on overstretched people in several agencies, and the body meant to enforce the
current code has reportedly not been set up. DrawFix AI measures escape routes on a DXF plan and checks
them against the code, so a reviewer starts from evidence instead of a blank sheet.

## 2. Fire in Bangladesh

| Fact | Source | Confidence |
|---|---|---|
| 2024: 26,659 fires, 140 deaths, 341 injuries (about 73 fires/day) | [TBS](https://www.tbsnews.net/bangladesh/country-witnesses-26659-fire-incidents-140-deaths-2024-fscd-1054826), [UNB](https://unb.com.bd/category/Bangladesh/140-people-die-in-fire-incidents-in-2024-fscd/152199) | confirmed (FSCD figures) |
| 2025: about 27,059 fires, 85 deaths (FSCD), 88 in one TBS analysis | [bdnews24](https://bdnews24.com/bangladesh/c224c27c2bb9), [Financial Express](https://thefinancialexpress.com.bd/national/over-27000-fire-incidents-recorded-in-bangladesh-in-2025) | confirmed, death count differs by source |
| Top causes: electrical faults (~34%), discarded cigarettes/bidi (~16%), stoves (~11%) | [TBS](https://www.tbsnews.net/infograph/numbers/what-caused-most-fire-outbreaks-bangladesh-2025-1536716) | confirmed |
| Most deaths and injuries in houses/residential buildings, gas cylinders, restaurants | UNB, bdnews24 above | confirmed |

**What this means for the product:** most fires start from ignition causes (wiring, cigarettes, stoves) that
a floor-plan check cannot see. DrawFix addresses the part of the harm that depends on **whether people can
get out**, not how fires start. Pitch it that way; do not claim it reduces fires.

## 3. Case evidence

| Incident | What failed | Source | Confidence |
|---|---|---|---|
| **Bailey Road, Dhaka, 29 Feb 2024**, 46 dead | No fire exits; one staircase where buildings over five floors need two; stairs blocked by gas cylinders; no approval for commercial use; insufficient firefighting water. Fire Service blamed the owner; RAJUK's own probe blamed owner, city corporation and Fire Service; critics said RAJUK was the most negligent. | [Daily Star](https://www.thedailystar.net/node/3581596), [Prothom Alo](https://en.prothomalo.com/bangladesh/weuggu1j8f), [BenarNews](https://www.benarnews.org/english/news/bengali/no-fire-exits-in-shopping-mall-where-dozens-died-in-huge-fire-03012024153137.html) | confirmed |
| **Mirpur garment/chemical warehouse, 14 Oct 2025**, 16 dead | Roof exit door found padlocked; toxic gas; warehouse ran an illegal chemical trade with no licence; garment unit lacked required fire clearance. | [TBS](https://www.tbsnews.net/bangladesh/locked-roof-door-toxic-gas-caused-most-deaths-mirpur-fire-fire-service-1260761), [Dhaka Tribune](https://www.dhakatribune.com/bangladesh/393951/death-toll-rise-to-16-in-mirpur-garment-factory), [Daily Star](https://www.thedailystar.net/news/bangladesh/accidents-fires/news/mirpur-factory-fire-warehouse-owner-ran-illegal-chemical-trade) | confirmed |
| **Tazreen, 2012**, at least 112 dead | Workers trapped between locked exits and barred windows. | [Clean Clothes Campaign](https://cleanclothes.org/news/2018/tazreen-fashions-6-years) | confirmed |
| H&M supplier factories, 2015 analysis | About 61% lacked exits meeting Accord standards (enclosed stairwells, fire-rated doors). | [Quartz](https://qz.com/516038/report-most-of-hms-best-factories-in-bangladesh-still-dont-have-working-fire-exits) | single-source, 2015 data |

**Limit that matters:** in Bailey Road and Mirpur the building was used differently from what was approved
(unapproved commercial use, illegal chemical storage) and exits were locked **in operation**. A drawing check
cannot see use changes or padlocks. DrawFix only catches what is on the drawing or what a reviewer ticks in
the Review step (Exit / Locked per door). Say this on stage before a judge says it for you.

## 4. Enforcement today

| Fact | Source | Confidence |
|---|---|---|
| BNBC 2020 was gazetted, but the Bangladesh Building Regulatory Authority (BBRA) meant to enforce it had not been set up (article is "five years after" gazette; exact date not shown) | [Daily Star](https://www.thedailystar.net/news/bangladesh/news/revised-building-code-no-dedicated-body-yet-enforce-3253936) | single-source, check current status |
| Responsibility is split across RAJUK, city corporations and the Fire Service with no single accountable body | [Dhaka Tribune op-ed](https://www.dhakatribune.com/opinion/op-ed/421978/no-exit-why-bangladesh-s-cities-keep-burning) | single-source (opinion) |
| About 66% of Dhaka buildings violate the code (parliamentary disclosure, quoted in an op-ed) | same op-ed | **unverified** |
| "Over 60%" non-compliant (UN-Habitat, 2022) and "only 40% of new buildings fully comply with BNBC 2012" (MoHPW survey), both from a consultancy site | [Starpath](https://starpathholdings.com/construction-compliance-bangladesh/) | **unverified** |
| RAJUK once said 95% of structures in the capital were built without approval | [Daily Star](https://thedailystar.net/node/1808119) | single-source, older |
| FSCD: about 480 stations, about 13,000 staff, "major manpower shortage" (older report) | [TBS](https://www.tbsnews.net/node/478830), [Daily Star](https://www.thedailystar.net/opinion/editorial/news/time-equip-fire-service-properly-3308026) | single-source, dated |
| FSCD inspected 10,533 buildings in 2025; one outlet says 37.39% had deficiencies | [Observer](https://observerbd.com/news/587799) | **unverified** |

## 5. The approval workflow (where a tool would sit)

- RAJUK runs an online permit system (ECPS). Reported: 10,985 online planning and construction permit
  applications in seven months, 7,993 approved ([Financial Express](https://thefinancialexpress.com.bd/national/rajuk-gets-11000-applications-in-7-months-after-digitising-approval-process)).
  Applications with errors or missing documents are returned through the system ([Daily Star](https://www.thedailystar.net/city/news/rajuks-building-construction-approval-goes-online-1738060)).
- Stated deadlines conflict: 30 days for planning permits, 24 days to reach the Building Construction
  Committee, 45 days on ECPS's own page, 3 to 4 months overall on a consultancy blog. **[conflicting]**
- Some steps stay manual: site inspections during construction and no-objection certificates from other
  agencies; officials proposed a single-window platform ([Financial Express](https://thefinancialexpress.com.bd/national/rajuk-gets-11000-applications-in-7-months-after-digitising-approval-process)).
- One report says the permit system went offline after a hack. Its date is unclear. **[unverified]**
  ([Industry Insider](https://industryinsiderbd.com/rajuk-permit-system-offline-for-three-months-after-hack/))
- Drawing content is governed by the Dhaka Imarat Nirman Bidhimala 2008; a practitioner guide lists what
  sheets are expected ([Arch-Bangla](https://arch-bangla.com/rajuk-approval-drawing/)). Not an official source.

### 5a. The ECPS site

Source: official RAJUK portal pages ([construction permit FAQ](https://ecps.gov.bd/permits/construction-permit/),
[CP checklist](https://ecps.gov.bd/permits/construction-permit/cp-checklist/),
[CP process manual](https://ecps.gov.bd/permits/construction-permit/cp-process-manual/)). **[confirmed: official site]**
Note: the site disallows automated fetching, so these pages were read in a normal browser.

- Design approval: the general building construction committee "approves the design within 45 days of
  submission; however, the duration may vary depending on the frequency of meetings."
- Many hands: reviewers named are AO, AAO, Chief Inspector, Inspector and Tracer. The officer manual shows each
  application with Assignments, Attachments, **Applicants' Clarifications** and History tabs. This is where
  correction rounds happen.
- Rejection: a rejected plan can be appealed to the BC committee's appellate division.
- The CP checklist lists "Architectural, Structural, Electrical, Plumbing Plan/Drawing as per Rule" and offers
  **RAJUK's own DCQR checklists**: Means of Egress, Smoke and Heat Vents, Fire Fighting, Fire Detection and Alarm,
  Electrical Material and Equipment, and a 130-item blank checklist. So egress is an official review item.
  Mapping these to `rules.ts` is the next verification job (see section 8, item 7).
- Footer: "Urban Resilience Project: RAJUK Part" (consistent with the World Bank claim in a Facebook post;
  not stated outright on the pages read).
- The FAQ also asks for "nine (9) copies of the plan"; the FAQ may predate online filing. Do not rely on it.
- **Not stated anywhere public:** the drawing upload file type. The application form is behind login
  (`rajuk.ecps.gov.bd`). Not read.
- Informal input: one architect told the team that architects work in CAD files. This supports a CAD-based
  workflow for the person preparing the drawing. It does not say what RAJUK accepts at upload. **[single informal source]**
- A commercial firm's guide ([LVL7](https://www.lvl7arch.com/blogs/rajuk-building-approval-process-in-dhaka--a-complete-step-by-step-guide-2026))
  says the most common delay is land records, then drawings that exceed FAR/setback/MGC. **[single-source, commercial]**
  DrawFix does not touch land records.

## 6. What exists today

| Tool | What it does | Limits found | Source |
|---|---|---|---|
| **Archistar AI PreCheck** (AU/US/CA, 30+ councils; City of Austin contract Oct 2024) | Automated zoning/code check on PDF, CAD or BIM; sold to councils and applicants | Pricing not public; rules are for those countries' codes | [Archistar](https://archistar.ai/), [Austin](https://www.austintexas.gov/node/96266) |
| **CORENET e-PlanCheck** (Singapore) | Government automated checker | Described as a black box; rules are procedural code only software experts can change | [AEC Bytes](https://mail.aecbytes.com/feature/2005/CORENETePlanCheck.html) |
| **Solibri Model Checker** | Rule templates on BIM models | Hard-coded templates; custom checks need Java; needs a BIM model | research literature, see [Preidel & Borrmann](https://itcon.org/papers/2016_25.content.01707.pdf) |
| LLM-based compliance research | Early-stage | Still needs manual reading and formalising of the code | [W78 2024 paper](https://itc.scix.net/pdfs/w78-2024-paper_73.pdf) |

**Gap DrawFix targets (hypothesis, not proven):** a checker built for **BNBC and Dhaka rules, in Bangla,
working from 2D DXF** rather than BIM, with every limit labelled by how far it can be trusted. No source
found says Bangladeshi architects submit DXF/DWG, or whether ECPS runs any automated drawing check. See
open questions.

## 7. What this means for the product

1. **Keep the pitch on "can people get out", not "prevents fires".** Section 2 says ignition dominates.
2. **Keep the trust labels (verified / screening / drawing).** Section 4 shows citation errors would be
   costly in an environment where agencies already blame each other. Never show a screening limit as law.
3. **Lead with the repeated failure patterns from section 3:** second stair missing, locked exit, blocked
   stair. These match rules already in `rules.ts` (dual exit count, exit unobstructed).
4. **Scope:** the audit measures what is drawn. Use changes and locked doors in operation are captured through the reviewer's confirmations in the Review step (exit and locked toggles).
5. **Buyer framing:** approval offices and the Fire Service are capacity-constrained (section 4); the tool
   is a triage aid that gives a reviewer a first pass, not a replacement for sign-off.
6. **Do not cite the 66% / 60% / 40% / 37.39% figures on stage** until the original documents are found.

## 8. Research roadmap

1. Do architects in Bangladesh submit DXF/DWG to RAJUK, or only PDF? Does ECPS do any automated check?
   Ask RAJUK, an architect, or read the ECPS user manual. Decides whether DXF input fits real workflow.
2. Current status of BBRA (the Daily Star article is undated here).
3. The primary documents behind the 66%, 60%, 40% and 37.39% figures.
4. BNBC 2020 Part 4 Ch. 3 (travel distance Table 4.3.8, exit width, unobstructed exits) is read from the gazette and drives verified rules (sections 11 and 12). Exit count and capacity factors are the next clauses to read.
5. Outcome of the High Court committee on Dhaka fire safety and the Mirpur prosecution.
7. Download RAJUK's DCQR "Means of Egress" and 130-item checklists from the CP checklist page and map each item
   to a rule in `rules.ts`. Anything with a readable clause can move from screening to verified.
8. What file type does the ECPS application form accept for drawings? (behind login; ask an architect who files.)

## 9. Rule sources

- BNBC 2020 was gazetted on 11 February 2021 and repeals BNBC 2006
  ([TBS](https://www.tbsnews.net/bangladesh/infrastructure/updated-national-building-code-comes-effect-207469),
  [gazette copy, HBRC](https://www.hbrcbd.org/wp-content/uploads/2023/12/BNBC-2020-Gazetted-Enhanced-unlocked.pdf)).
  **[confirmed; gazette PDF opened 2026-12-10]** Every rule tagged `verified` cites the BNBC 2020 gazette text (sections 11 and 12).
- Dhaka Metropolitan Imarat Nirman Bidhimala 2025 (gazetted December 2025) replaces the 2008 rules that
  `rules.ts` uses for FAR, ground coverage and setbacks
  ([guide](https://architectureassociate.com/2026/07/building-construction-rules-2025/),
  [RAJUK laws page](https://rajuk.gov.bd/pages/static-pages/6922e0df933eb65569e28f3e)).
  **[secondary sources; gazette not opened]**
- Later the same day: the status of the 2025 rules is disputed. Search results report a government committee
  reviewing them (BSS, 30 July 2026) and industry groups asking for changes or cancellation (late 2026).
  **[search summary only]** Confirm what is in force before replacing the 2008 limits.

## 10. Test on a third-party drawing

A 25 x 60 ft house plan DXF (inches; layers WALL, WIN, TEXT, DIM; not made by this team; origin not recorded).

- Worked: units converted, size read as 7.62 x 18.29 m, 8 rooms found from walls.
- Failed: 0 doors found, so travel distance was not checked.
- Failed: 8 "narrow passage" findings (0.56 to 0.61 m), not checked by hand, likely false.
- Was failing, now fixed: kitchen, washbasin and stair marks were all read as offices (`tests/houseLabels.test.ts`).
- Still open: "SHOP" is treated as an office; one room has no label and was read as a workfloor.

## 11. BNBC 2020 rules

Read from the HBRI gazette PDF (`corpus/pdf/`, not committed), text extracted by script. A licensed reviewer
should still confirm.

| Rule | Before | BNBC 2020 |
|---|---|---|
| Cabin, passage, bedroom, stair, daylight | 2012 section numbers | same values, now Sec 1.14.x and 1.19.6 |
| Exit door width | 0.90 m screening | 1 m, Part 4 Sec 3.9.3 (exemption under 10 occupants, Sec 3.9.4) |
| Locked exit | unverified | Part 4 Sec 3.4.3 |
| Travel distance | 16 / 22.5 m screening | Table 4.3.8: residential 45 / 60, industrial 60 / 120 |
| High-rise | 20 m | 33 m, Part 3 Sec 2.4.4 (Sec 1.9.2.6 still uses 20 m for lifts and escape stair) |

Still screening, text now available: number of exits (Sec 3.14.2: 2 exits from 50 occupants), occupant load
(Table 4.3.1), width per person (Table 4.3.2), single-door rooms (Table 4.3.4), stair width (Table 4.3.6).
Zoning still uses the 2008 rules; the status of the 2025 rules is unconfirmed.

## 12. BNBC 2020 open space and fire chapters

Source: the BNBC 2020 gazette PDF (HBRI copy, `corpus/pdf/bnbc2020.pdf`, 2,499 pages). Confidence: high for the numbers below (read from the page image), medium for the searchable text (the PDF text of tables is flattened and scrambled).

- BNBC 2020 has 8 parts: I Scope and Definitions, II Administration and Enforcement, III General Building Requirements, IV Fire Protection, V Building Materials, VI Structural Design, VII Construction Practices and Safety, VIII Building Services. Only Parts III and IV carry limits a floor plan can show.
- Imported into `corpus/source/` (now 402 clauses): Part 3 Ch 1 Sec 1.5-1.13 and 1.20-1.21; Part 4 Ch 2, Ch 4, Ch 5. Earlier: Part 3 Ch 1 Sec 1.14-1.19, Part 4 Ch 3.
- Sec 1.8.8.1: front open space at least 4.5 m from the street centre or 1.5 m from the street-front property line, whichever is larger.
- Table 3.1.5 (detached residential): rear 2.5 m on 134 to 268 m2 plots, 3.0 m over 268 m2; side 1.25 m, or 3.0 m for buildings over 10 stories or 33 m on plots over 268 m2.
- Sec 1.8.4: total open area at least 33% of the plot (50% for educational, institutional, health care).
- Not used yet, and why: Table 3.1.7 height by road width depends on construction type (the app has no such input); window area (Sec 1.19.6) needs windows the parser does not read; parking (Sec 1.10) and ceiling height (Sec 1.14.2.1) need data the plan model lacks; Part 4 Ch 4 and 5 equipment is not drawn on a floor plan.

## 13. Size, frequency, cost

| Fact | Source |
|---|---|
| Fire loss: Tk 569.97 crore in 2025 (27,059 fires); Tk 446.27 crore in 2024 (26,659 fires). This is all fires, not only exit failures. | [TBS](https://www.tbsnews.net/bangladesh/over-27000-fires-2025-75-day-average-fire-service-report-1357271), [BSS](https://www.bssnews.net/others/359660) |
| About 75 fires a day in 2025; 85 deaths, 267 injured | same |
| RAJUK design approval: about 45 days once complete, plus about 30 more if errors are found | [Daily Star](https://www.thedailystar.net/news/bangladesh/news/server-hack-rajuk-services-halted-over-2-months-3947951) and others |
| World Bank Doing Business 2020: construction permits rank 135 of 190, 16 procedures, 274 days, cost 1.6% of warehouse value | [World Bank subnational PDF](https://subnational.doingbusiness.org/content/dam/doingBusiness/country/b/bangladesh/BGD.pdf) |
| ECPS suspended after a reported hack (2025): about 4,500 design applications and 500+ land-use applications pending; services halted over 2 months | [Daily Star](https://www.thedailystar.net/news/bangladesh/news/server-hack-rajuk-services-halted-over-2-months-3947951), [TBS](https://www.tbsnews.net/bangladesh/agonising-wait-rajuk-permits-lost-hacked-server-593170) |
| Outside Dhaka: Savar municipality has no count of unauthorised buildings, no staff to monitor; Barisal City Corporation took about a month per plan, about 300 plans in 3 months | [Dhaka Tribune](https://www.dhakatribune.com/bangladesh/nation/379522/savar-s-unchecked-urban-growth-sparks-fears-of), [Daily Star](https://www.thedailystar.net/city/barisal-landowners-tight-spot-1477978) |
| Bangladesh Building Regulatory Authority Act 2026: upazila committees approve designs up to 7 storeys, district committees above 7 storeys, outside development authorities, city corporations and municipalities | [UNB](https://unb.com.bd/category/Bangladesh/district-upazila-building-construction-committees-formed-to-regulate-building-approvals-outside-urban-authorities/189282) |
| About 5,000 architects in Bangladesh (IAB members or registered) | [Dhaka Tribune op-ed](https://www.dhakatribune.com/opinion/op-ed/422623/the-making-of-bangladesh%E2%80%99s-architectural), [Wikipedia](https://en.wikipedia.org/wiki/Institute_of_Architects_Bangladesh) |

## 14. Growth and investor delay

| Fact | Source |
|---|---|
| About 95,000 more structures a year, a decade average (9.5 lakh in ten years) in the RAJUK master-plan area, from the Detailed Area Plan survey. Daily Star article of 5 Oct 2019, so the figure is from before 2019. | [Daily Star](https://www.thedailystar.net/node/1809547) |
| RAJUK online system: 10,985 planning and construction permit applications in 7 months, 7,993 approved (about 1,570 applications a month) | [Financial Express](https://thefinancialexpress.com.bd/national/rajuk-gets-11000-applications-in-7-months-after-digitising-approval-process) |
| Investors often invest in land or take loans before approvals complete, so delays raise project costs; they deal with many agencies, duplicated procedures, unclear timelines | [Financial Express](https://thefinancialexpress.com.bd/opinions/what-foreign-investors-want-to-see-in-bangladesh), [Jagonews24](https://www.jagonews24.com/en/biz-econ/news/95874) |
| Government response: BIDA one-stop portal (142 services, 47 agencies); Invest Bangladesh Act 2026 targets 14-day business licensing; BIDA royalty approvals cut from 1.5 to 2 months to 7 to 10 working days | [Financial Express](https://today.thefinancialexpress.com.bd/print/bidas-royalty-payment-service-goes-fully-digital-approval-time-cut-to-7-days-1778171388), [Invest Bangladesh](https://investbangladesh.gov.bd/press-release/bidas-royalty-payment-service-now-fully-digital-approval-time-falls-from-two-months-to-seven-days) |

## 15. Claims in the pitch film

The film (`pitch video/renders/drawfix-pitch-v2.mp4`, 2:58.9) uses only the facts below. Sections 13 and 14 hold the sources.

| Claim in the film | Basis |
|---|---|
| Bailey Road, 29 Feb 2024: 46 dead, one staircase, two needed | Fire Service investigation (section 2) |
| Mirpur, Oct 2025: 16 dead, padlocked roof door | TBS, Fire Service (section 2) |
| Fires killed 85 people in 2025 | TBS / Fire Service (section 13) |
| About 95,000 new structures a year in the Dhaka (RAJUK) region | Daily Star, 5 Oct 2019, decade average (section 14) |
| RAJUK online: 10,985 applications in 7 months | Financial Express (section 14) |
| First review about 45 days, +30 days per correction round | Daily Star (section 13) |
| "Up to six months" | Our estimate: 45 + a few 30-day rounds. Shown on screen as an estimate |
| Investors buy land and take loans before approval, so delay raises cost; slow approvals are a top complaint | Financial Express, CPD (section 14) |
| Goal: get a permit in days, not months | Product goal |
| Sample plan: 3-storey factory in Gazipur, 9 failed checks become 0; slowest escape 54.7 s becomes 36.7 s | Engine output on the demo building (`CLAUDE.md` results table) |
| 28 rules checked on BNBC 2020 (16 verified, 10 screening, 2 drawing) | `rules.ts` |

## 16. Current product facts (2026-12-14)

These match `README.md` and the `/docs` page.

| Fact | Detail |
|---|---|
| Rules | 28 in `src/engine/rules.ts`: 16 verified against BNBC 2020, 10 screening estimates, 2 drawing-consistency checks |
| Code corpus | 402 BNBC 2020 clauses (Part 3 Ch 1 sections 1.5 to 1.19 and 1.20 to 1.21; Part 4 Ch 2, 3, 4, 5) plus 10 built-in notes = 412 chunks, searched by the rule help chat. Source: [BNBC 2020 gazette, HBRC copy](https://www.hbrcbd.org/wp-content/uploads/2023/12/BNBC-2020-Gazetted-Enhanced-unlocked.pdf) |
| Open-space rules | Front (Sec 1.8.8.1), rear and side (Sec 1.8.9.1, Table 3.1.5) and open area (Sec 1.8.4) are verified |
| Design | AI proposes, code verifies, a person approves; the AI never outputs a measurement or clause number |
| Rule help chat | Hybrid retrieval over the corpus, answers only from retrieved clauses, 2 to 4 s per new question |
| Custom model | The team built a custom-trained model service (`ml_service/`, pull request 1); paused while Bangladeshi drawing data is collected, to resume as it becomes available |
| Tests | 182 tests in 24 files; `npm run eval` deterministic engine evaluation; CI on every push |
| Hosting | Render; live at https://drawfix-ai.onrender.com |
| Team | Ismail H Hridoy, Alhin Arabia Tonu, Montasin Mamun, Barkat Ullah Shah Riyad, Arafat Islam |

Sources for the problem statement: sections 2, 3, 5 and 13 (fire statistics: [TBS](https://www.tbsnews.net/bangladesh/country-witnesses-26659-fire-incidents-140-deaths-2024-fscd-1054826); Mirpur: [TBS](https://www.tbsnews.net/bangladesh/locked-roof-door-toxic-gas-caused-most-deaths-mirpur-fire-fire-service-1260761); permits: [ECPS](https://ecps.gov.bd/permits/construction-permit/)).

## 15. Deaths in fires with bad exits, last 10 years (added 2026-12-25)

No source counts deaths "caused by drawing mistakes". This is our own sum of four large fires in 2016-2025 where reports say exits were locked or missing. It is not a complete list.

| Fire | Deaths | Exit problem | Source | Confidence |
|---|---|---|---|---|
| FR Tower, Banani, 28 Mar 2019 | 26 (25 in early reports) | Emergency exits locked; floors added beyond the approved plan (reports differ on the approved height) | [NPR](https://www.npr.org/2019/03/29/708068875/emergency-exits-were-locked-in-building-where-25-people-died-from-fire-officials), [Daily Star](https://www.thedailystar.net/frontpage/news/fr-tower-extention-rupayan-chief-15-rajuk-officials-responsible-2001141) | NPR read (25 dead, exits kept locked); 26 from search summary |
| Hashem Foods, Rupganj, July 2021 | 54 (52 in early reports) | Main exit locked | [Daily Star, final toll](https://www.thedailystar.net/news/bangladesh/news/fire-hashem-foods-factory-owner-his-sons-not-charged-3411436), [CBS News](https://www.cbsnews.com/news/bangladesh-factory-fire-dozens-dead) | CBS read; final toll from search summary |
| Bailey Road, 29 Feb 2024 | 46 | One stair, no fire exit | section 3 | confirmed |
| Mirpur, 14 Oct 2025 | 16 | Roof door padlocked | section 3 | confirmed |
| **Total** | **142** | | our sum | |

All fire deaths, 2015-2024: 1,192 according to [Netra News](https://interactive.netra.news/bangladesh-fire-incidents) (single source, all causes). Locked doors happen after approval; a drawing check sees them only if a reviewer marks the door as locked.
