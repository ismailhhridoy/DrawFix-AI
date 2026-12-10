# Engine evaluation (no AI)

Run 2026-12-10T10:51Z. Command: `npm run eval`. Everything here is decided by plain TypeScript, so the numbers repeat exactly.

## 1. Defect detection, Gazipur 3-storey demo building

| Drawn defect | Found by the engine |
|---|---|
| Exit door narrower than 1 m (0.78 m) | yes |
| Locked exit door | yes |
| Office cabin more than 16 m from an exit | yes |

Recall on drawn defects: 3/3 (100%). Total failures reported: 9 (2 warnings).

## 2. Fix search without AI (every try is a full re-audit)

| Set | Cases | A fix the verifier accepts | Mean tries |
|---|---|---|---|
| A | 26 | 26/26 (100%) | 1.0 |
| B | 7 | 7/7 (100%) | 6.6 |
| C | 7 | 7/7 (100%) | 20.1 |
| all | 40 | 40/40 (100%) | 5.3 |

Set A: findings with a hand-written fix. Set B: findings with none (travel distance, exit count). Set C: an exit door removed from a fixed building.

## 3. A removed exit door is caught

Buildings where a ground-floor exit was walled up and the engine reported a failure: 7/7 (100%).

## 4. Reading drawings

| Drawing | Walls | Rooms | Doors | Size (m) | Parse (ms) |
|---|---|---|---|---|---|
| gazipur-3story (floor 0) | 45 | 15 | 18 | 38.0 x 22.0 | 6 |
| gazipur-complex (floor 0) | 51 | 17 | 21 | 38.0 x 22.0 | 4 |
| mirpur-rmg (floor 0) | 23 | 8 | 10 | 26.0 x 16.0 | 2 |
| dhanmondi-res (floor 0) | 17 | 6 | 7 | 20.0 x 14.0 | 2 |
| foreign_apartment.dxf (foreign CAD fixture) | 19 | 8 | 8 | 14.0 x 10.0 | 2 |
| foreign_arcs.dxf (foreign CAD fixture) | 19 | 8 | 8 | 14.0 x 10.0 | 2 |
| foreign_noname.dxf (foreign CAD fixture) | 19 | 8 | 8 | 14.0 x 10.0 | 2 |

## 5. Determinism

Same plan audited twice gives identical findings: yes.

## What this does not measure

- Accuracy on real, messy drawings from architects. The numbers above use drawings we generated, so they show the engine is consistent, not that it reads every real plan correctly. Real plans are the next test.
- The AI features (fix proposals, vision, door finder, second opinion). Run `npm run eval:ai` with a Gemini key.
- Whether the limits in the rules match the law for rules tagged Estimate.
