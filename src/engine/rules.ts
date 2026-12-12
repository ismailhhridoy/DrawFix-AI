/**
 * Rule registry: one entry per check the engine can raise.
 *
 * `basis` tells the reader how far to trust the threshold:
 *  - 'verified'  : the number was read in the BNBC 2020 source text (gazetted copy published by HBRI).
 *  - 'screening' : a prototype threshold. The governing clause (mostly BNBC Part 4, Ch. 3 or the Dhaka
 *                  Imarat Nirman Bidhimala 2008 schedules) has NOT been checked against the gazette text.
 *  - 'drawing'   : not a code rule; an internal consistency check on the drawing itself.
 */
export type RuleBasis = 'verified' | 'screening' | 'drawing';

export interface RuleDef {
  name: string;
  /** Bangla name (machine draft, needs native review). Same limit as the English name. */
  nameBn?: string;
  citation: string;
  basis: RuleBasis;
  note: string;
}

export const BNBC_P3_SOURCE_URL =
  'https://www.hbrcbd.org/wp-content/uploads/2023/12/BNBC-2020-Gazetted-Enhanced-unlocked.pdf';

const P4_NOTE =
  'Advisory screening threshold. Confirm the governing BNBC Part 4, Ch. 3 (Means of Escape) clause against the gazette text.';
const IMARAT_NOTE =
  'Simplified screening schedule. Confirm FAR, ground coverage and setbacks against the Dhaka Imarat Nirman Bidhimala 2008 tables for the actual plot size and use.';

export const RULES: Record<string, RuleDef> = {
  'bnbc_1.13.8.2_travel_distance': {
    name: 'Office cabin is too far from an exit (over 16 m)',
    nameBn: 'কেবিন থেকে বহির্গমন ১৬ মিটারের বেশি দূরে',
    citation: 'BNBC 2020, Part 3, Ch. 1, Sec 1.14.8.2',
    basis: 'verified',
    note: 'Sec 1.14.8.2: the means of exit shall in no case be further than 16 m from any cabin.',
  },
  screen_travel_distance: {
    name: 'Too far to walk to an exit',
    nameBn: 'বহির্গমন অনেক দূরে',
    citation: 'BNBC 2020, Part 4, Ch. 3, Table 4.3.8',
    basis: 'verified',
    note: 'Table 4.3.8 maximum travel path, unsprinklered / sprinklered: residential 45 / 60 m, industrial 60 / 120 m. Mixed use takes the residential row.',
  },
  egress_no_route: {
    name: 'No way out from this room',
    nameBn: 'এই কক্ষ থেকে বের হওয়ার পথ নেই',
    citation: 'BNBC Part 4, Ch. 3 (Means of Escape), general requirement',
    basis: 'screening',
    note: 'Geometric finding: the path search found no route from this room to an unlocked exit. Clause number not individually verified.',
  },
  'bnbc_1.13.8.2_passage_width': {
    name: 'Walkway is too narrow (under 0.75 m)',
    nameBn: 'চলাচলের পথের খোলা প্রস্থ ০.৭৫ মিটারের কম',
    citation: 'BNBC 2020, Part 3, Ch. 1, Sec 1.14.8.2',
    basis: 'verified',
    note: 'Sec 1.14.8.2 requires clear passages at least 0.75 m wide between cabins. Applied here as the minimum for any escape passage.',
  },
  'bnbc_1.13.5_stair_headroom': {
    name: 'Stair ceiling is too low',
    nameBn: 'সিঁড়ির ওপরের উচ্চতা কম',
    citation: 'BNBC 2020, Part 3, Ch. 1, Sec 1.14.5.4',
    basis: 'verified',
    note: 'Minimum clear headroom between flights is 2.15 m (2.03 m is allowed for not more than three flights).',
  },
  'bnbc_1.13.5_stair_handrail': {
    name: 'Stair handrail is too low',
    nameBn: 'সিঁড়ির হাতল নিচু',
    citation: 'BNBC 2020, Part 3, Ch. 1, Sec 1.14.5.6',
    basis: 'verified',
    note: 'Handrail height is at least 0.9 m measured from the stair nosing.',
  },
  'bnbc_1.13.5_stair_proportion': {
    name: 'Stair steps are uncomfortable or unsafe',
    nameBn: 'সিঁড়ির ধাপের মাপ ঠিক নেই',
    citation: 'BNBC 2020, Part 3, Ch. 1, Sec 1.14.5.2',
    basis: 'verified',
    note: 'The sum of two risers and one tread shall be between 610 mm and 648 mm.',
  },
  'bnbc_3.12_habitable_area': {
    name: 'Bedroom is too small (under 9.5 m²)',
    nameBn: 'শয়নকক্ষ ৯.৫ বর্গমিটারের কম',
    citation: 'BNBC 2020, Part 3, Ch. 1, Sec 1.14.2.2',
    basis: 'verified',
    note: 'Sleeping room size shall not be less than 9.5 m² of net floor area with a minimum width of 2.9 m.',
  },
  bnbc_bedroom_width: {
    name: 'Bedroom is too narrow (under 2.9 m)',
    nameBn: 'শয়নকক্ষ ২.৯ মিটারের চেয়ে সরু',
    citation: 'BNBC 2020, Part 3, Ch. 1, Sec 1.14.2.2',
    basis: 'verified',
    note: 'Sleeping room size shall not be less than 9.5 m² of net floor area with a minimum width of 2.9 m.',
  },
  'bnbc_3.16_daylight_ventilation': {
    name: 'Room has no window',
    nameBn: 'কক্ষে জানালা নেই',
    citation: 'BNBC 2020, Part 3, Ch. 1, Sec 1.19.6 / Table 3.1.12',
    basis: 'verified',
    note: 'Habitable rooms need openings totalling 15% of net floor area (limit verified). The engine does not compute that area yet; it only checks whether a window touches the room. Raised as a warning for reviewer verification.',
  },
  'bnbc_4.4.1_highrise': {
    name: 'Tall building (over 33 m): extra fire rules',
    nameBn: 'উঁচু ভবন (৩৩ মিটারের বেশি): অতিরিক্ত অগ্নি-বিধি',
    citation: 'BNBC 2020, Part 3, Ch. 2, Sec 2.4.4',
    basis: 'verified',
    note: 'Sec 2.4.4: occupied floor more than 33 m above ground or the lowest fire-vehicle access. The engine uses floors × declared storey height, so confirm the true height. Sec 1.9.2.6 of Ch. 1 also asks for lifts and an escape stair above 20 m or six storeys.',
  },
  bnbc_p4_exit_unobstructed: {
    name: 'Exit door is locked or blocked',
    nameBn: 'তালাবদ্ধ বা অবরুদ্ধ বহির্গমন দরজা',
    citation: 'BNBC 2020, Part 4, Ch. 3, Sec 3.4.3',
    basis: 'verified',
    note: 'Sec 3.4.3: no part of an exit may be closed by a key-operated lock while the building is occupied.',
  },
  bnbc_p4_exit_door_width: {
    name: 'Exit door is too narrow',
    nameBn: 'বহির্গমন দরজা সরু',
    citation: 'BNBC 2020, Part 4, Ch. 3, Sec 3.9.3',
    basis: 'verified',
    note: 'Sec 3.9.3: a door shall not be narrower than 1 m. Sec 3.9.4 allows an exemption where the occupant load is under 10; the reviewer decides.',
  },
  bnbc_p4_dual_exit_count: {
    name: 'Only one way out: two are needed',
    nameBn: 'বের হওয়ার পথ মাত্র একটি: দুটি দরকার',
    citation: 'Screening threshold: 2 exits (BNBC Part 4, Ch. 3 not verified)',
    basis: 'screening',
    note: P4_NOTE,
  },
  bnbc_p4_stair_continuity: {
    name: 'Stair does not reach the ground floor',
    nameBn: 'সিঁড়ি নিচতলা পর্যন্ত নামেনি',
    citation: 'BNBC Part 4, Ch. 3 (Means of Escape), general requirement',
    basis: 'screening',
    note: 'Geometric finding: no stair on the floor below lines up with this stair. Clause number not individually verified.',
  },
  bnbc_p4_stair_discharge: {
    name: 'Stair does not lead out to the street',
    nameBn: 'সিঁড়ি থেকে রাস্তায় যাওয়ার খোলা পথ নেই',
    citation: 'BNBC Part 4, Ch. 3 (Means of Escape), general requirement',
    basis: 'screening',
    note: 'Geometric finding: from the foot of this stair no unlocked ground-floor exit can be reached. Clause number not individually verified.',
  },
  'bnbc_4.3.9_exit_capacity': {
    name: 'Exit doors are too narrow for this many people',
    nameBn: 'এত মানুষের জন্য বহির্গমন দরজা সরু',
    citation: 'Screening estimate (occupant-load and exit-capacity factors not verified)',
    basis: 'screening',
    note: 'Uses assumed factors: 2.8 m²/person workfloor, 9.3 office, 18.6 residential, 5 mm of door width per person. ' + P4_NOTE,
  },
  'bnbc_4.3.9_stair_capacity': {
    name: 'Stairs are too narrow for this many people',
    nameBn: 'এত মানুষের জন্য সিঁড়ি সরু',
    citation: 'Screening estimate (occupant-load and stair-capacity factors not verified)',
    basis: 'screening',
    note: 'Uses an assumed 7.5 mm of stair width per person. ' + P4_NOTE,
  },
  imarat_rule16_mgc: {
    name: 'Building covers too much of the land',
    nameBn: 'ভবন জমির অতিরিক্ত অংশ ঢেকেছে',
    citation: 'Dhaka Imarat Nirman Bidhimala 2008 (ground coverage), simplified',
    basis: 'screening',
    note: IMARAT_NOTE,
  },
  imarat_rule16_far: {
    name: 'Too much total floor area for this land',
    nameBn: 'জমির তুলনায় মোট ফ্লোর আয়তন বেশি',
    citation: 'Dhaka Imarat Nirman Bidhimala 2008 (FAR), simplified',
    basis: 'screening',
    note: IMARAT_NOTE,
  },
  'bnbc_1.8.8_front_setback': {
    name: 'Not enough open space in front of the building',
    nameBn: 'ভবনের সামনে যথেষ্ট খালি জায়গা নেই',
    citation: 'BNBC 2020, Part 3, Ch. 1, Sec 1.8.8.1',
    basis: 'verified',
    note: 'Sec 1.8.8.1: front open space at least 4.5 m from the centre of the street or 1.5 m from the street-front property line, whichever is larger. Assumes the street-front property line is at the road edge.',
  },
  'bnbc_1.8.9_rear_setback': {
    name: 'Not enough open space at the back of the building',
    nameBn: 'ভবনের পেছনে যথেষ্ট খালি জায়গা নেই',
    citation: 'BNBC 2020, Part 3, Ch. 1, Sec 1.8.9.1, Table 3.1.5',
    basis: 'verified',
    note: 'Table 3.1.5, detached residential: rear 2.5 m on plots of 134 to 268 m², 3.0 m over 268 m². Assumes a detached building; row and semi-detached houses have different values.',
  },
  'bnbc_1.8.9_side_setback': {
    name: 'Not enough open space at the side of the building',
    nameBn: 'ভবনের পাশে যথেষ্ট খালি জায়গা নেই',
    citation: 'BNBC 2020, Part 3, Ch. 1, Sec 1.8.9.1, Table 3.1.5',
    basis: 'verified',
    note: 'Table 3.1.5, detached residential: side 1.25 m (3.0 m for buildings over 10 stories or 33 m on plots over 268 m²). Assumes a detached building.',
  },
  'bnbc_1.8.4_open_area': {
    name: 'Not enough open land on the plot',
    nameBn: 'জমিতে যথেষ্ট খোলা জায়গা নেই',
    citation: 'BNBC 2020, Part 3, Ch. 1, Sec 1.8.4',
    basis: 'verified',
    note: 'Sec 1.8.4: total open area at least 33% of the plot (50% for educational, institutional and health care buildings, not modelled here). Courtyards count as open (Sec 1.8.5) but are treated as built here, so the figure errs low: confirm by hand.',
  },
  imarat_rule17_setback: {
    name: 'Not enough open space around the building',
    nameBn: 'ভবনের চারপাশে যথেষ্ট খালি জায়গা নেই',
    citation: 'Dhaka Imarat Nirman Bidhimala 2008 (setbacks), simplified',
    basis: 'screening',
    note: IMARAT_NOTE,
  },
  cad_dimension_override_mismatch: {
    name: 'A written size does not match the drawing',
    nameBn: 'লেখা মাপ নকশার সঙ্গে মেলে না',
    citation: 'Drawing consistency check (DIMENSION text vs. measured endpoints)',
    basis: 'drawing',
    note: 'Not a code clause. The typed dimension differs from the distance between the dimension points.',
  },
  input_exits_unidentified: {
    name: 'We could not find an exit on this floor',
    nameBn: 'এই তলায় কোনো বহির্গমন শনাক্ত করা যায়নি',
    citation: 'Reviewer input needed',
    basis: 'drawing',
    note: 'The parser found no door marked as an exit and none on the outer wall. Mark the exits in Review, then travel distances will be measured.',
  },
};

export function ruleDef(ruleId: string): RuleDef {
  return (
    RULES[ruleId] || {
      name: ruleId,
      citation: 'Unlisted rule',
      basis: 'screening',
      note: 'No registry entry.',
    }
  );
}

/** Rule name in the interface language; falls back to the English name. */
export function ruleName(ruleId: string, englishName: string, uiLang: 'en' | 'bn'): string {
  if (uiLang !== 'bn') return englishName;
  return RULES[ruleId]?.nameBn || englishName;
}
