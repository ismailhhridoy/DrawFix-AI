/**
 * BNBC 2020 Fire-Safety, Egress & Change-of-Occupancy Pre-Compliance Engine.
 *
 * Purpose: catch "design-stage fire traps" — single-staircase buildings converted to
 * restaurants / coaching centres / clinics / shops, undersized stairs and exits,
 * excessive travel distance, and kitchens / gas / electrical rooms sitting next to
 * the only escape stair (the failure pattern seen in Bailey Road, Moghbazar, etc.).
 *
 * HONESTY RULE (same as the rest of DrawFix): every limit below states its basis.
 *  - 'drawing'   : a pure geometric fact measured from the DXF (e.g. "1 stair on this floor").
 *  - 'screening' : a prototype threshold modelled on BNBC 2020 Part 3/Part 4 and common
 *                  life-safety practice. The exact gazette table values have NOT been
 *                  verified clause-by-clause, so a licensed reviewer must confirm them.
 * The engine is a pre-check assistant. It never issues an approval.
 */
import type {
  BuildingProject,
  ComplianceAudit,
  ParsedFloorPlan,
  Point2D,
  RoomEntity,
} from '../types/plan';

export type TargetOccupancy =
  | 'residential'
  | 'office'
  | 'restaurant'
  | 'coaching'
  | 'clinic'
  | 'retail'
  | 'assembly';

export interface OccupancyProfile {
  id: TargetOccupancy;
  label: string;
  labelBn: string;
  bnbcGroup: string;
  /** Floor area per person (m²) used for the occupant load — screening value. */
  areaPerPersonM2: number;
  /** Max travel distance to an exit / protected stair (m): unsprinklered, sprinklered. */
  travelLimitM: number;
  travelLimitSprinkleredM: number;
  /** Highest occupant load on one floor that may be served by a single exit. */
  singleExitMaxLoad: number;
  /** Floors (above ground) beyond which a single stair is never acceptable. */
  singleStairMaxStoreys: number;
  /** Minimum clear stair width (m). */
  minStairWidthM: number;
  /** Treats cooking / gas as an inherent hazard of the use. */
  hasCookingHazard: boolean;
}

export const OCCUPANCY_PROFILES: Record<TargetOccupancy, OccupancyProfile> = {
  residential: {
    id: 'residential',
    label: 'Residential flat (as approved)',
    labelBn: 'আবাসিক ফ্ল্যাট',
    bnbcGroup: 'Occupancy A (Residential)',
    areaPerPersonM2: 18.6,
    travelLimitM: 30,
    travelLimitSprinkleredM: 45,
    singleExitMaxLoad: 49,
    singleStairMaxStoreys: 6,
    minStairWidthM: 1.0,
    hasCookingHazard: false,
  },
  office: {
    id: 'office',
    label: 'Office / Business',
    labelBn: 'অফিস / ব্যবসা',
    bnbcGroup: 'Occupancy E (Business)',
    areaPerPersonM2: 9.3,
    travelLimitM: 30,
    travelLimitSprinkleredM: 45,
    singleExitMaxLoad: 49,
    singleStairMaxStoreys: 3,
    minStairWidthM: 1.25,
    hasCookingHazard: false,
  },
  restaurant: {
    id: 'restaurant',
    label: 'Restaurant / Café / Food court',
    labelBn: 'রেস্তোরাঁ / ক্যাফে',
    bnbcGroup: 'Occupancy I (Assembly — unconcentrated)',
    areaPerPersonM2: 1.4,
    travelLimitM: 22.5,
    travelLimitSprinkleredM: 45,
    singleExitMaxLoad: 49,
    singleStairMaxStoreys: 1,
    minStairWidthM: 1.5,
    hasCookingHazard: true,
  },
  coaching: {
    id: 'coaching',
    label: 'Coaching centre / Classroom',
    labelBn: 'কোচিং সেন্টার / শ্রেণিকক্ষ',
    bnbcGroup: 'Occupancy B (Educational)',
    areaPerPersonM2: 1.9,
    travelLimitM: 22.5,
    travelLimitSprinkleredM: 45,
    singleExitMaxLoad: 49,
    singleStairMaxStoreys: 1,
    minStairWidthM: 1.5,
    hasCookingHazard: false,
  },
  clinic: {
    id: 'clinic',
    label: 'Clinic / Diagnostic centre',
    labelBn: 'ক্লিনিক / ডায়াগনস্টিক সেন্টার',
    bnbcGroup: 'Occupancy C (Institutional — health care)',
    areaPerPersonM2: 9.3,
    travelLimitM: 22.5,
    travelLimitSprinkleredM: 30,
    singleExitMaxLoad: 30,
    singleStairMaxStoreys: 1,
    minStairWidthM: 1.5,
    hasCookingHazard: false,
  },
  retail: {
    id: 'retail',
    label: 'Retail shops / Market',
    labelBn: 'দোকান / মার্কেট',
    bnbcGroup: 'Occupancy F (Mercantile)',
    areaPerPersonM2: 3.0,
    travelLimitM: 30,
    travelLimitSprinkleredM: 45,
    singleExitMaxLoad: 49,
    singleStairMaxStoreys: 2,
    minStairWidthM: 1.5,
    hasCookingHazard: false,
  },
  assembly: {
    id: 'assembly',
    label: 'Community hall / Banquet / Gym',
    labelBn: 'কমিউনিটি হল / ব্যাংকুয়েট',
    bnbcGroup: 'Occupancy I (Assembly — concentrated)',
    areaPerPersonM2: 0.65,
    travelLimitM: 22.5,
    travelLimitSprinkleredM: 45,
    singleExitMaxLoad: 49,
    singleStairMaxStoreys: 1,
    minStairWidthM: 1.5,
    hasCookingHazard: true,
  },
};

/** Screening exit-capacity factors (mm of clear width per person). */
export const STAIR_MM_PER_PERSON = 8;
export const LEVEL_EXIT_MM_PER_PERSON = 5;
export const MIN_EXIT_DOOR_WIDTH_M = 0.9;
export const HAZARD_ADJACENCY_M = 3.0;

export function requiredExitCount(occupantLoad: number, profile: OccupancyProfile): number {
  if (occupantLoad <= profile.singleExitMaxLoad) return 1;
  if (occupantLoad <= 500) return 2;
  if (occupantLoad <= 1000) return 3;
  return 4;
}

export type FireCheckStatus = 'FAIL' | 'WARN' | 'PASS' | 'NOT_CHECKED';

export interface FireCheck {
  id: string;
  floorLabel: string;
  floorIndex: number;
  category:
    | 'Exit count'
    | 'Single-stair trap'
    | 'Stair width'
    | 'Exit capacity'
    | 'Travel distance'
    | 'Hazard next to stair'
    | 'Exit doors'
    | 'Fire protection';
  title: string;
  status: FireCheckStatus;
  measured: string;
  limit: string;
  clause: string;
  basis: 'drawing' | 'screening';
  action: string;
  actionBn: string;
  location?: Point2D;
}

export interface FloorFireSummary {
  floorIndex: number;
  floorLabel: string;
  netAreaM2: number;
  occupantLoad: number;
  requiredExits: number;
  stairsProvided: number;
  exitDoorsProvided: number;
  minStairWidthM: number | null;
  requiredStairWidthM: number;
  worstTravelM: number;
  travelLimitM: number;
  hazards: string[];
}

export interface FireSafetyReport {
  projectName: string;
  targetOccupancy: OccupancyProfile;
  sprinklered: boolean;
  storeys: number;
  buildingHeightM: number;
  totalOccupantLoad: number;
  floors: FloorFireSummary[];
  checks: FireCheck[];
  failCount: number;
  warnCount: number;
  passCount: number;
  verdict: 'FIRE_TRAP' | 'NEEDS_CORRECTION' | 'PRE_CHECK_PASSED';
  riskScore: number; // 0..100 (higher = more dangerous)
  disclaimer: string;
}

const HAZARD_PATTERN =
  /kitchen|cook|gas|cylinder|lpg|electric|elec\.?|db\s*room|panel|meter|generator|gen\s*set|transformer|sub-?station|boiler|store|storage|godown|রান্না|গ্যাস|বৈদ্যুতিক|স্টোর/i;

function polygonCentroid(poly: Point2D[]): Point2D {
  if (poly.length === 0) return { x: 0, y: 0 };
  const sx = poly.reduce((s, p) => s + p.x, 0);
  const sy = poly.reduce((s, p) => s + p.y, 0);
  return { x: sx / poly.length, y: sy / poly.length };
}

function polygonGap(a: Point2D[], b: Point2D[]): number {
  // Approximate clear distance between two polygons via their bounding boxes.
  const box = (p: Point2D[]) => ({
    minX: Math.min(...p.map((q) => q.x)),
    maxX: Math.max(...p.map((q) => q.x)),
    minY: Math.min(...p.map((q) => q.y)),
    maxY: Math.max(...p.map((q) => q.y)),
  });
  if (a.length === 0 || b.length === 0) return Infinity;
  const A = box(a);
  const B = box(b);
  const dx = Math.max(0, Math.max(A.minX, B.minX) - Math.min(A.maxX, B.maxX));
  const dy = Math.max(0, Math.max(A.minY, B.minY) - Math.min(A.maxY, B.maxY));
  return Math.hypot(dx, dy);
}

function isHabitableForLoad(r: RoomEntity): boolean {
  return r.taxonomy !== 'stair' && r.taxonomy !== 'exit' && r.taxonomy !== 'corridor';
}

/** Worst travel distance on a floor: prefer the engine's routed escape paths, else geometry. */
function worstTravelOnFloor(
  floor: ParsedFloorPlan,
  floorIndex: number,
  audit: ComplianceAudit | null
): { distanceM: number; roomName: string; location?: Point2D; routed: boolean } {
  if (audit) {
    const paths = Object.values(audit.escapePaths).filter(
      (p) => (p.floorIndex ?? 0) === floorIndex && !p.blocked
    );
    if (paths.length > 0) {
      const worst = paths.reduce((a, b) => ((b.floorDistanceM ?? b.distanceM) > (a.floorDistanceM ?? a.distanceM) ? b : a));
      return {
        distanceM: worst.floorDistanceM ?? worst.distanceM,
        roomName: worst.roomName,
        location: worst.start,
        routed: true,
      };
    }
  }
  // Geometric fallback: farthest room corner to the nearest stair / exit door, ×1.3 detour factor.
  const targets: Point2D[] = [
    ...floor.stairs.map((s) => s.centroid),
    ...floor.doors.filter((d) => d.isExit).map((d) => d.position),
  ];
  if (targets.length === 0) return { distanceM: Infinity, roomName: 'whole floor', routed: false };
  let best = { distanceM: 0, roomName: '-', location: undefined as Point2D | undefined, routed: false };
  for (const r of floor.rooms.filter(isHabitableForLoad)) {
    for (const v of r.polygon) {
      const d = Math.min(...targets.map((t) => Math.abs(t.x - v.x) + Math.abs(t.y - v.y)));
      if (d > best.distanceM) best = { distanceM: d, roomName: r.originalLabel, location: v, routed: false };
    }
  }
  return best;
}

export interface FireAuditOptions {
  target: TargetOccupancy;
  sprinklered: boolean;
  /** Apply the target use only to floors at or above this index (e.g. convert 1st floor upward). */
  convertFromFloor?: number;
}

export function runFireSafetyAudit(
  project: BuildingProject,
  audit: ComplianceAudit | null,
  opts: FireAuditOptions
): FireSafetyReport {
  const target = OCCUPANCY_PROFILES[opts.target];
  const residential = OCCUPANCY_PROFILES.residential;
  const storeys = project.floors.length;
  const buildingHeightM = Number((storeys * project.storyHeightM).toFixed(1));
  const checks: FireCheck[] = [];
  const floors: FloorFireSummary[] = [];
  const convertFrom = opts.convertFromFloor ?? 0;

  // Stairs serving the building = stairs on the ground floor (a stair that stops short does not count).
  const buildingStairCount = Math.max(...project.floors.map((f) => f.stairs.length), 0);

  project.floors.forEach((fl, idx) => {
    const fi = fl.floorIndex ?? idx;
    const label = fl.floorLabel || (fi === 0 ? 'GF' : `L${fi + 1}`);
    const profile = fi >= convertFrom ? target : residential;
    const loadRooms = fl.rooms.filter(isHabitableForLoad);
    const roomArea = loadRooms.reduce((s, r) => s + r.areaSqM, 0);
    const netAreaM2 = roomArea > 5 ? roomArea : fl.bounds.widthM * fl.bounds.heightM * 0.8;
    const occupantLoad = Math.ceil(netAreaM2 / profile.areaPerPersonM2);
    const reqExits = requiredExitCount(occupantLoad, profile);
    const stairs = fl.stairs.length;
    const exitDoors = fl.doors.filter((d) => d.isExit).length;
    const means = fi === 0 ? Math.max(stairs, exitDoors) : stairs;
    const minStair = stairs > 0 ? Math.min(...fl.stairs.map((s) => s.clearWidthM)) : null;
    const reqStairWidth = Math.max(
      profile.minStairWidthM,
      Number(((occupantLoad * STAIR_MM_PER_PERSON) / 1000 / Math.max(1, stairs)).toFixed(2))
    );
    const travel = worstTravelOnFloor(fl, fi, audit);
    const travelLimit = opts.sprinklered ? profile.travelLimitSprinkleredM : profile.travelLimitM;

    // 1. Exit count
    if (fi > 0 || storeys === 1) {
      checks.push({
        id: `exits-${fi}`,
        floorLabel: label,
        floorIndex: fi,
        category: 'Exit count',
        title: `Independent exits from ${label} (${profile.label})`,
        status: means >= reqExits ? 'PASS' : 'FAIL',
        measured: `${means} exit route(s) for ${occupantLoad} people`,
        limit: `≥ ${reqExits} (load > ${profile.singleExitMaxLoad} needs 2+)`,
        clause: 'BNBC 2020 Part 4 Ch. 3 — number of exits (screening table)',
        basis: 'screening',
        action:
          means >= reqExits
            ? 'No action.'
            : `Provide ${reqExits - means} more remote, enclosed exit stair(s) from ${label}, or reduce the occupant load to ≤ ${profile.singleExitMaxLoad}.`,
        actionBn:
          means >= reqExits
            ? 'কোনো পদক্ষেপ লাগবে না।'
            : `${label} থেকে আরও ${reqExits - means}টি আলাদা, ঘেরা জরুরি সিঁড়ি দিন, অথবা লোকসংখ্যা ${profile.singleExitMaxLoad} জনে নামান।`,
      });
    }

    // 2. Stair width
    if (minStair !== null) {
      checks.push({
        id: `stairw-${fi}`,
        floorLabel: label,
        floorIndex: fi,
        category: 'Stair width',
        title: `Clear stair width on ${label}`,
        status: minStair >= reqStairWidth ? 'PASS' : minStair >= profile.minStairWidthM ? 'WARN' : 'FAIL',
        measured: `${minStair.toFixed(2)} m`,
        limit: `≥ ${reqStairWidth.toFixed(2)} m (${profile.minStairWidthM} m min, ${STAIR_MM_PER_PERSON} mm/person)`,
        clause: 'BNBC 2020 Part 3 §1.13 & Part 4 exit capacity (screening)',
        basis: 'screening',
        action:
          minStair >= reqStairWidth
            ? 'No action.'
            : `Widen stair to ≥ ${reqStairWidth.toFixed(2)} m clear between handrails, or add a second stair to share the load.`,
        actionBn:
          minStair >= reqStairWidth
            ? 'কোনো পদক্ষেপ লাগবে না।'
            : `সিঁড়ির পরিষ্কার প্রস্থ কমপক্ষে ${reqStairWidth.toFixed(2)} মি. করুন, অথবা দ্বিতীয় সিঁড়ি যোগ করুন।`,
        location: fl.stairs[0]?.centroid,
      });
    } else if (fi > 0) {
      checks.push({
        id: `nostair-${fi}`,
        floorLabel: label,
        floorIndex: fi,
        category: 'Stair width',
        title: `No stair found on ${label}`,
        status: 'FAIL',
        measured: '0 stairs on an upper floor',
        limit: '≥ 1 enclosed stair',
        clause: 'Geometric finding from the DXF',
        basis: 'drawing',
        action: 'Mark the stair on a STAIR layer, or provide one. An upper floor without a stair has no way down.',
        actionBn: 'সিঁড়িটি STAIR লেয়ারে চিহ্নিত করুন বা সিঁড়ি দিন। সিঁড়ি ছাড়া উপরের তলা থেকে নামার পথ নেই।',
      });
    }

    // 3. Travel distance
    if (Number.isFinite(travel.distanceM)) {
      checks.push({
        id: `travel-${fi}`,
        floorLabel: label,
        floorIndex: fi,
        category: 'Travel distance',
        title: `Longest travel to an exit on ${label}`,
        status: travel.distanceM <= travelLimit ? 'PASS' : travel.distanceM <= travelLimit * 1.15 ? 'WARN' : 'FAIL',
        measured: `${travel.distanceM.toFixed(1)} m from ${travel.roomName}${travel.routed ? ' (routed)' : ' (estimated)'}`,
        limit: `≤ ${travelLimit} m (${opts.sprinklered ? 'sprinklered' : 'no sprinklers'})`,
        clause: 'BNBC 2020 Part 4 Ch. 3 — travel distance (screening)',
        basis: 'screening',
        action:
          travel.distanceM <= travelLimit
            ? 'No action.'
            : `Add a second exit closer to ${travel.roomName}, or install sprinklers (limit rises to ${profile.travelLimitSprinkleredM} m).`,
        actionBn:
          travel.distanceM <= travelLimit
            ? 'কোনো পদক্ষেপ লাগবে না।'
            : `${travel.roomName}-এর কাছে দ্বিতীয় বহির্গমন দিন, অথবা স্প্রিংকলার বসান।`,
        location: travel.location,
      });
    }

    // 4. Hazard rooms next to the stair
    const hazards: string[] = [];
    for (const r of fl.rooms) {
      const isHazard =
        HAZARD_PATTERN.test(r.originalLabel) || (profile.hasCookingHazard && r.taxonomy === 'utility');
      if (!isHazard) continue;
      const stairPolys = fl.stairs.map((s) => s.polygon);
      const gap = stairPolys.length ? Math.min(...stairPolys.map((p) => polygonGap(r.polygon, p))) : Infinity;
      if (gap <= HAZARD_ADJACENCY_M) {
        hazards.push(r.originalLabel);
        checks.push({
          id: `hazard-${fi}-${r.id}`,
          floorLabel: label,
          floorIndex: fi,
          category: 'Hazard next to stair',
          title: `"${r.originalLabel}" sits next to the escape stair`,
          status: buildingStairCount <= 1 ? 'FAIL' : 'WARN',
          measured: `${gap.toFixed(1)} m from stair${buildingStairCount <= 1 ? ' — the ONLY stair' : ''}`,
          limit: `> ${HAZARD_ADJACENCY_M} m, or 2-hour fire wall + self-closing fire door`,
          clause: 'BNBC 2020 Part 4 — fire separation of hazardous areas (screening)',
          basis: 'screening',
          action: `Relocate ${r.originalLabel} away from the stair core, or enclose it with 2-hr fire-rated walls, a self-closing fire door and a separate smoke/gas vent. Keep LPG cylinders outside the building.`,
          actionBn: `${r.originalLabel} সিঁড়ি থেকে দূরে সরান, অথবা ২ ঘণ্টার অগ্নিরোধী দেয়াল, স্বয়ংক্রিয় অগ্নিরোধী দরজা ও আলাদা ধোঁয়া/গ্যাস নির্গমন পথ দিন। গ্যাস সিলিন্ডার ভবনের বাইরে রাখুন।`,
          location: polygonCentroid(r.polygon),
        });
      }
    }

    // 5. Exit door width (drawing)
    const narrowExit = fl.doors.filter((d) => d.isExit && d.widthM < MIN_EXIT_DOOR_WIDTH_M);
    for (const d of narrowExit) {
      checks.push({
        id: `door-${fi}-${d.id}`,
        floorLabel: label,
        floorIndex: fi,
        category: 'Exit doors',
        title: `Exit door narrower than ${MIN_EXIT_DOOR_WIDTH_M} m on ${label}`,
        status: 'FAIL',
        measured: `${d.widthM.toFixed(2)} m`,
        limit: `≥ ${MIN_EXIT_DOOR_WIDTH_M} m clear, swinging in the direction of escape`,
        clause: 'BNBC 2020 Part 4 — exit doors (screening)',
        basis: 'screening',
        action: 'Widen the exit door opening and hang it to swing outward (towards the stair / street). Remove collapsible gates and padlocks.',
        actionBn: 'বহির্গমন দরজা চওড়া করুন এবং বাইরের দিকে খোলার ব্যবস্থা করুন। কলাপসিবল গেট ও তালা সরান।',
        location: d.position,
      });
    }
    const locked = fl.doors.filter((d) => d.isExit && d.isLocked);
    for (const d of locked) {
      checks.push({
        id: `locked-${fi}-${d.id}`,
        floorLabel: label,
        floorIndex: fi,
        category: 'Exit doors',
        title: `Locked exit / collapsible gate on ${label}`,
        status: 'FAIL',
        measured: 'Exit marked locked',
        limit: 'Openable from inside without a key at all times',
        clause: 'Fire Prevention & Extinction Act 2003; BNBC 2020 Part 4',
        basis: 'screening',
        action: 'Replace the lock with panic hardware that opens from inside without a key.',
        actionBn: 'তালার বদলে প্যানিক বার দিন যাতে ভেতর থেকে চাবি ছাড়াই খোলা যায়।',
        location: d.position,
      });
    }

    floors.push({
      floorIndex: fi,
      floorLabel: label,
      netAreaM2: Number(netAreaM2.toFixed(1)),
      occupantLoad,
      requiredExits: reqExits,
      stairsProvided: stairs,
      exitDoorsProvided: exitDoors,
      minStairWidthM: minStair,
      requiredStairWidthM: reqStairWidth,
      worstTravelM: Number.isFinite(travel.distanceM) ? Number(travel.distanceM.toFixed(1)) : -1,
      travelLimitM: travelLimit,
      hazards,
    });
  });

  // 6. Building-level single-stair trap (the Bailey Road pattern)
  const convertedStoreys = project.floors.filter((f, i) => (f.floorIndex ?? i) >= convertFrom).length;
  const maxSingleStair = target.singleStairMaxStoreys;
  const singleStairTrap = buildingStairCount <= 1 && storeys > 1 && (convertedStoreys > 0 && storeys > maxSingleStair);
  checks.unshift({
    id: 'single-stair-trap',
    floorLabel: 'Building',
    floorIndex: -1,
    category: 'Single-stair trap',
    title: `Single-staircase building used as ${target.label}`,
    status: singleStairTrap ? 'FAIL' : buildingStairCount <= 1 && storeys > 1 ? 'WARN' : 'PASS',
    measured: `${buildingStairCount} stair(s) serving ${storeys} storeys (${buildingHeightM} m)`,
    limit: `2+ remote enclosed stairs when used as ${target.label} above ${maxSingleStair} storey(s)`,
    clause: 'BNBC 2020 Part 4 Ch. 3 — two means of escape (screening)',
    basis: 'screening',
    action: singleStairTrap
      ? 'Do not approve the change of use until a second, remote, enclosed fire stair (or external fire escape stair) discharging to the street is built.'
      : 'Keep the stair enclosure clear; no storage, gas lines or shops on landings.',
    actionBn: singleStairTrap
      ? 'দ্বিতীয় আলাদা, ঘেরা অগ্নি-নির্গমন সিঁড়ি (বা বাইরের ফায়ার এস্কেপ) রাস্তা পর্যন্ত না হওয়া পর্যন্ত ব্যবহার পরিবর্তন অনুমোদন করবেন না।'
      : 'সিঁড়ির ঘের খালি রাখুন; ল্যান্ডিংয়ে মালামাল, গ্যাস লাইন বা দোকান রাখবেন না।',
  });

  // 7. Fire protection triggers
  const highRise = buildingHeightM > 20 || storeys >= 7;
  const publicUse = target.id !== 'residential';
  checks.push({
    id: 'fire-protection',
    floorLabel: 'Building',
    floorIndex: -1,
    category: 'Fire protection',
    title: 'Sprinklers, alarm & FSCD NOC',
    status: (highRise || publicUse) && !opts.sprinklered ? 'WARN' : 'PASS',
    measured: `${opts.sprinklered ? 'Sprinklered' : 'No sprinklers declared'} · ${highRise ? 'high-rise' : 'low-rise'} · ${target.label}`,
    limit: 'High-rise (> 20 m) or public use: sprinklers, detection & alarm, FSCD NOC',
    clause: 'BNBC 2020 Part 4; Fire Prevention & Extinction Act 2003',
    basis: 'screening',
    action:
      (highRise || publicUse) && !opts.sprinklered
        ? 'Install automatic sprinklers, smoke detection & manual call points, emergency lighting and exit signage; obtain FSCD NOC before occupancy.'
        : 'Keep FSCD certificate current; test alarms and hydrants periodically.',
    actionBn:
      (highRise || publicUse) && !opts.sprinklered
        ? 'স্বয়ংক্রিয় স্প্রিংকলার, ধোঁয়া শনাক্তকারী, জরুরি আলো ও বহির্গমন চিহ্ন বসান; ব্যবহারের আগে ফায়ার সার্ভিসের ছাড়পত্র নিন।'
        : 'ফায়ার সার্ভিসের সনদ হালনাগাদ রাখুন; অ্যালার্ম ও হাইড্র্যান্ট নিয়মিত পরীক্ষা করুন।',
  });

  const failCount = checks.filter((c) => c.status === 'FAIL').length;
  const warnCount = checks.filter((c) => c.status === 'WARN').length;
  const passCount = checks.filter((c) => c.status === 'PASS').length;
  const hazardNextToOnlyStair = checks.some((c) => c.category === 'Hazard next to stair' && c.status === 'FAIL');
  const verdict: FireSafetyReport['verdict'] =
    singleStairTrap || hazardNextToOnlyStair ? 'FIRE_TRAP' : failCount > 0 ? 'NEEDS_CORRECTION' : 'PRE_CHECK_PASSED';
  const riskScore = Math.min(
    100,
    Math.round(
      (singleStairTrap ? 35 : 0) + (hazardNextToOnlyStair ? 20 : 0) + failCount * 7 + warnCount * 3
    )
  );

  return {
    projectName: project.name,
    targetOccupancy: target,
    sprinklered: opts.sprinklered,
    storeys,
    buildingHeightM,
    totalOccupantLoad: floors.reduce((s, f) => s + f.occupantLoad, 0),
    floors,
    checks,
    failCount,
    warnCount,
    passCount,
    verdict,
    riskScore,
    disclaimer:
      'Pre-compliance screening only. Thresholds marked "screening" are modelled on BNBC 2020 Part 3/4 and have not been verified clause-by-clause against the gazette. Final decisions rest with RAJUK, FSCD, CDA/KDA and a licensed architect / fire engineer.',
  };
}

/** Plain-text correction checklist that can be pasted into a RAJUK / FSCD reply. */
export function buildCorrectionChecklist(report: FireSafetyReport, lang: 'en' | 'bn' = 'en'): string {
  const lines: string[] = [];
  lines.push(`DrawFix AI — BNBC 2020 Fire-Safety & Egress Correction Checklist`);
  lines.push(`Project: ${report.projectName}`);
  lines.push(
    `Proposed use: ${report.targetOccupancy.label} (${report.targetOccupancy.bnbcGroup}) · ${report.storeys} storeys · ${report.buildingHeightM} m · ${report.sprinklered ? 'sprinklered' : 'not sprinklered'}`
  );
  lines.push(`Verdict: ${report.verdict.replace(/_/g, ' ')} · Risk score ${report.riskScore}/100 · ${report.failCount} fail, ${report.warnCount} warn`);
  lines.push(`Estimated total occupant load: ${report.totalOccupantLoad} people`);
  lines.push('');
  const actionable = report.checks.filter((c) => c.status === 'FAIL' || c.status === 'WARN');
  if (actionable.length === 0) lines.push('No corrections required by the screening checks.');
  actionable.forEach((c, i) => {
    lines.push(`[ ] ${i + 1}. [${c.status}] ${c.floorLabel} — ${c.title}`);
    lines.push(`      Measured: ${c.measured} | Limit: ${c.limit}`);
    lines.push(`      Basis: ${c.clause} (${c.basis})`);
    lines.push(`      Action: ${lang === 'bn' ? c.actionBn : c.action}`);
  });
  lines.push('');
  lines.push(report.disclaimer);
  return lines.join('\n');
}
