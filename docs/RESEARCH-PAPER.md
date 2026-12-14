# DrawFix AI: research paper

**Review building plans faster. Get permits sooner. Fix drawings by government rules.**

Officers review faster, architects get permits sooner, and drawings are fixed by government rules. DrawFix AI reads a floor plan, checks it against Bangladesh building rules and shows every problem with the rule behind it.

Research paper for the 3-minute pitch video. Written 2026-12-14. Every claim carries a source and a confidence tag.
**[confirmed]** several sources agree. **[single-source]** one outlet. **[estimate]** our arithmetic from sourced numbers.
**[target]** what we aim for, not measured. Full source notes: `RESEARCH.md` sections 2 to 13.

---

## 1. The problem

Bangladesh keeps building: new homes, offices and factories go up every day. Every one of them needs a drawing approved
before work starts. Approval is slow, so builders wait, investors lose patience, and some build without approval.
When plans are checked badly or not at all, the same mistakes repeat: one staircase where two are required, no
protected exit, locked doors. People die. DrawFix AI measures the escape routes on a plan, checks them against the
building code (BNBC 2020), and shows the reviewer what to fix, in minutes, before the plan is filed.

## 2. Who has this problem

| User | Problem | Scope |
|---|---|---|
| **Government review officers** (RAJUK, city corporations, pourashavas, and from 2026 upazila and district committees) | Many plans, many reviewers, no fast way to measure exits by hand | National |
| **Architects** (about 5,000; sources conflict) | Plans come back for correction; each round adds a month | National |

- Not only Dhaka. A 2026 law moves approval of buildings up to 7 storeys to upazila committees and higher ones to district
  committees, outside the big authorities ([UNB](https://unb.com.bd/category/Bangladesh/district-upazila-building-construction-committees-formed-to-regulate-building-approvals-outside-urban-authorities/189282)). **[single-source]**
  Many new, small reviewing bodies will need a first-pass tool.
- Savar municipality says it has no staff to monitor construction and no count of unauthorised buildings ([Dhaka Tribune](https://www.dhakatribune.com/bangladesh/nation/379522/savar-s-unchecked-urban-growth-sparks-fears-of)). **[single-source]**
- Barisal City Corporation took about a month per plan, about 300 plans in three months ([Daily Star](https://www.thedailystar.net/city/barisal-landowners-tight-spot-1477978)). **[single-source, older]**
- Architect count: 1,800, 3,000 and 5,000 appear in different sources ([Dhaka Tribune op-ed](https://www.dhakatribune.com/opinion/op-ed/422623/the-making-of-bangladesh%E2%80%99s-architectural), [Wikipedia](https://en.wikipedia.org/wiki/Institute_of_Architects_Bangladesh)). **[conflicting]** Say "around 5,000".

## 3. Why it matters now

- Urban Bangladesh produces more than 65% of national GDP ([UNDP](https://undp.org/node/149261)). **[single-source]**
- Construction contributed Tk 5.16 trillion to GDP in FY2025-26, up about 62% from FY2020-21 ([Financial Express](https://thefinancialexpress.com.bd/special-issues/high-costs-credit-shrinkage-stymie-construction-growth)). **[single-source, BBS data]**
- Investors name slow approvals as a main hurdle. CPD says greenfield investors face "complex licensing requirements" and "slow approvals" ([CPD](https://cpd.org.bd/licensing-complexity-and-delayed-approvals-stall-greenfield-investment/)). **[confirmed]**
  Delays and fragmented decisions act as hidden costs ([UNCTAD](https://unctad.org/news/bangladesh-investment-reforms-offer-lessons-developing-economies-facing-tougher-fdi-climate)). **[single-source]**
- Foreign investment is weak: Q1 2026 FDI fell 43.85% year on year to $447 million ([Bonik Barta](https://en.bonikbarta.com/business/hDybnQW1cYsmp99v/) and Financial Express summaries). **[single-source]**
  2025 as a whole rose about 39% to $1.77 billion, driven by existing foreign firms, not new entrants (CPD). **[single-source]**

**Say it carefully.** Slow permits are one reason among several (currency, energy, politics). Do not say building-drawing
approval alone causes the investment loss. Say: "approval delays are one of the top complaints investors name, and
building plans are where every new office and factory starts."

## 4. The human cost

| Year | Event | Deaths | What failed | Source |
|---|---|---|---|---|
| 2024 | **Bailey Road, Dhaka** | 46 | No fire exits; one staircase where buildings over five floors need two; stairs blocked by gas cylinders | [Daily Star](https://www.thedailystar.net/node/3581596), [Prothom Alo](https://en.prothomalo.com/bangladesh/weuggu1j8f) |
| 2025 | **Mirpur garment and chemical warehouse** | 16 | Roof exit door padlocked; unlicensed chemical storage | [TBS](https://www.tbsnews.net/bangladesh/locked-roof-door-toxic-gas-caused-most-deaths-mirpur-fire-fire-service-1260761) |
| 2025 | **All fires, national** | 85 (FSCD) or 88 (one TBS analysis) from 27,059 fires | | [TBS](https://www.tbsnews.net/bangladesh/over-27000-fires-2025-75-day-average-fire-service-report-1357271), [bdnews24](https://bdnews24.com/bangladesh/c224c27c2bb9) |
| 2024 | All fires, national | 140 from 26,659 fires | | [TBS](https://www.tbsnews.net/bangladesh/country-witnesses-26659-fire-incidents-140-deaths-2024-fscd-1054826) |

**[confirmed]** for all rows. Money: fires caused about Tk 569.97 crore of property loss in 2025 and Tk 446.27 crore in 2024
([BSS](https://www.bssnews.net/others/359660)). This is all fires, not only exit failures.

**Honest limit, say it before a judge does:** most fires start from wiring, cigarettes and stoves, which a floor plan
cannot show. Locked doors added after approval, and changes of use, are also invisible to a drawing. DrawFix addresses
one part: **can people get out**, based on what the drawing shows plus what a reviewer ticks.

## 5. The time cost

| Measure | Value | Source |
|---|---|---|
| RAJUK design approval, complete application | about **45 days** | [Daily Star](https://www.thedailystar.net/news/bangladesh/news/server-hack-rajuk-services-halted-over-2-months-3947951), RAJUK ECPS pages **[single-source]** |
| If errors are found | about **30 more days** | same **[single-source]** |
| Whole construction-permit process (World Bank, 2020) | **274 days**, 16 procedures, cost 1.6% of warehouse value | [World Bank](https://subnational.doingbusiness.org/content/dam/doingBusiness/country/b/bangladesh/BGD.pdf) **[confirmed, old data, series discontinued]** |
| Online system outage, 2025 | services halted over 2 months; about 4,500 design applications pending | [Daily Star](https://www.thedailystar.net/news/bangladesh/news/server-hack-rajuk-services-halted-over-2-months-3947951), [TBS](https://www.tbsnews.net/bangladesh/agonising-wait-rajuk-permits-lost-hacked-server-593170) **[single-source]** |

**How it adds up [estimate].** 45 days for the first review. Each correction round adds about 30 days. So:

| Correction rounds | Time to approval |
|---|---|
| 0 | 45 days (about 1.5 months) |
| 1 | 75 days (about 2.5 months) |
| 3 | 135 days (about 4.5 months) |
| 5 | 195 days (about 6.5 months) |

"About 6 months" is therefore a case with roughly 4 to 5 correction rounds, and it matches the World Bank's 274 days
in order of magnitude. **We did not find how many rounds a typical plan takes.** Say "can take up to 6 months" and not "takes
6 months".

## 6. The solution

Upload a floor plan. DrawFix finds every room, door and stair, measures every escape route, and checks them against
the building code. Each problem shows on the drawing with the rule, the clause and the measured number. It proposes a
fix, re-checks the fix, and a person approves. Works in English and Bangla.

**Why you can trust it: AI proposes, code verifies, a person approves.** Every distance and pass/fail is computed by
plain code, never by the AI. Every finding is labelled by how far to trust it (checked against the law, or an estimate
the officer must confirm).

## 7. Before and after

| | Before | After (DrawFix) |
|---|---|---|
| First check of a plan | Reviewer reads the drawing: part of a 45-day review | Pre-check in **minutes** before filing **[target; time not yet measured]** |
| Wrong plan filed | Returned, +30 days per round | Mistakes found and fixed before filing, so fewer rounds **[target]** |
| Reviewer starting point | Blank sheet | Findings with clause and measured number |
| Demo building (Gazipur 3-story factory) | 9 failures, slowest escape 54.7 s | 0 failures, slowest escape 36.7 s (engine output, sample plan) |

**Claim to make:** "We cut the checking step from weeks to minutes, so a plan can reach approval in days, not months."
**Claim not yet proven:** the end-to-end approval time. RAJUK decides, and committee meetings set part of the 45 days.
Say: "our goal is to remove correction rounds; we are measuring it with reviewers." Do not say "approval in days" as a result.

## 8. Team

- **Ismail H Hridoy**, founder of Robyte Labs, a technology agency from Bangladesh. About 4 to 5 years working with
  international clients: understanding their problems and solving them. Full stack developer and UI designer on DrawFix.
- **Alhin Arabia Tonu**, ML and deep learning. **Montasin Mamun**, AI/ML. **Barkat Ullah Shah Riyad**, researcher.
  **Arafat Islam**, backend developer.
- A team that is hungry to build.

**Why us:** we understand the problem and built for it. We read the BNBC 2020 gazette ourselves, label every rule
by how far it can be trusted, keep the AI away from measurements, and tell judges what the product cannot see.
The product runs today, with a rule engine tested by 182 automated tests and a Bangla interface.

**What we built, and what comes next.** Built: DXF reading, escape-route measurement, rule checks with clauses, fix
proposals with re-check, 3D before and after, marked-up PDF, Bangla report. Next: more BNBC clauses moved from estimate
to verified, native Bangla review, and a pilot with a real reviewer to measure time saved.

## 9. Sources

Fire statistics: TBS, bdnews24, BSS, UNB. Approval: Daily Star, TBS, Financial Express, World Bank subnational Doing
Business. Investment: CPD, UNCTAD, Bonik Barta, Financial Express. Urban: UNDP, Dhaka Tribune. Incidents: Daily Star,
Prothom Alo, TBS, BenarNews. All links appear in the sections above.
