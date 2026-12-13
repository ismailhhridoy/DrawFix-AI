/**
 * Integrated Bangladesh & RAJUK Uttara Policy Engine
 * Combines AI-BUILDER-BANGLADESH regulatory data with RAJUK Uttara Model Town
 * (Sectors 1–18 + Diabari 3rd Phase) policies for Shopping Malls, Markets,
 * Schools, Residential & Mixed-Use buildings, CAAB Airport height funnel checks,
 * BDT Cost Estimation, and Parametric CAD Building Generation.
 */
import { DEFAULT_CONVENTIONS } from './dxfParser';
import type {
  BuildingProject,
  DimensionEntity,
  DoorEntity,
  OccupancyClass,
  ParsedFloorPlan,
  Point2D,
  RoomEntity,
  RoomTaxonomy,
  SiteContext,
  StairEntity,
  WallSegment,
  WindowEntity,
} from '../types/plan';

export const KATHA_TO_SQM = 66.8902; // 1 Katha = 720 sq ft = 66.8902 sqm
export const SQM_TO_SQFT = 10.76391;
export const FT_TO_M = 0.3048;

export type RajukBuildingTypology = 'mall' | 'market' | 'school' | 'residential' | 'mixed';

export interface UttaraSectorProfile {
  sectorId: string;
  name: string;
  phase:
    | 'Phase 1 (Sectors 1–10)'
    | 'Phase 2 (Sectors 11–14)'
    | 'Phase 3 (Diabari Sectors 15–18)'
    | 'Dhaka North (DNCC Core)'
    | 'Dhaka South (DSCC Core)'
    | 'Dhaka Metro Expansion (DAP)';
  lat: number;
  lng: number;
  typicalRoadFt: number;
  arterialRoadFt: number;
  caabMaxHeightM: number; // Hazrat Shahjalal International Airport / RAJUK height cap
  caabMaxFloors: number;
  allowedTypologies: RajukBuildingTypology[];
  dapAreaFarCap: number;
  soilClass?: 'Madhupur Red Clay' | 'Medium Silty Clay' | 'Soft Reclaimed Alluvial Clay';
  notes: string;
}

/** Hazrat Shahjalal International Airport (DAC) runway reference point */
export const HSIA_AIRPORT_COORDS = { lat: 23.8433, lng: 90.3978 };

export const UTTARA_SECTORS: UttaraSectorProfile[] = [
  {
    sectorId: 'uttara-s1',
    name: 'Uttara Sector 1 (Jashimuddin Commercial)',
    phase: 'Phase 1 (Sectors 1–10)',
    lat: 23.8615,
    lng: 90.3996,
    typicalRoadFt: 40,
    arterialRoadFt: 100,
    caabMaxHeightM: 28,
    caabMaxFloors: 8,
    allowedTypologies: ['mall', 'market', 'mixed', 'residential'],
    dapAreaFarCap: 4.5,
    notes: 'Immediate airport approach funnel — strict CAAB NOC height cap (~28m / 8F). Prime Dhaka–Mymensingh Hwy commercial frontage.',
  },
  {
    sectorId: 'uttara-s3',
    name: 'Uttara Sector 3 (Rajlakshmi Commercial Hub)',
    phase: 'Phase 1 (Sectors 1–10)',
    lat: 23.8668,
    lng: 90.3982,
    typicalRoadFt: 40,
    arterialRoadFt: 100,
    caabMaxHeightM: 32,
    caabMaxFloors: 9,
    allowedTypologies: ['mall', 'market', 'mixed', 'school', 'residential'],
    dapAreaFarCap: 4.75,
    notes: 'Major commercial & shopping mall corridor along Jashimuddin / Rajlakshmi. Requires TIA & multi-basement parking for malls.',
  },
  {
    sectorId: 'uttara-s4',
    name: 'Uttara Sector 4 (Institutional & Residential)',
    phase: 'Phase 1 (Sectors 1–10)',
    lat: 23.8685,
    lng: 90.4048,
    typicalRoadFt: 30,
    arterialRoadFt: 60,
    caabMaxHeightM: 30,
    caabMaxFloors: 9,
    allowedTypologies: ['school', 'residential', 'mixed'],
    dapAreaFarCap: 3.75,
    notes: 'Planned residential & school plots near Uttara Park. Schools require 45% max MGC and dedicated student drop-off bay.',
  },
  {
    sectorId: 'uttara-s7',
    name: 'Uttara Sector 7 (Lake Drive & Mall Avenue)',
    phase: 'Phase 1 (Sectors 1–10)',
    lat: 23.8726,
    lng: 90.3985,
    typicalRoadFt: 40,
    arterialRoadFt: 100,
    caabMaxHeightM: 38,
    caabMaxFloors: 11,
    allowedTypologies: ['mall', 'market', 'mixed', 'school', 'residential'],
    dapAreaFarCap: 5.0,
    notes: 'High-value commercial avenue (Rabindra Sarani & Dhaka–Mymensingh Hwy). Ideal for flagship shopping malls & mixed towers.',
  },
  {
    sectorId: 'uttara-s9',
    name: 'Uttara Sector 9 (Sonargaon Janapath)',
    phase: 'Phase 1 (Sectors 1–10)',
    lat: 23.8772,
    lng: 90.3992,
    typicalRoadFt: 35,
    arterialRoadFt: 80,
    caabMaxHeightM: 42,
    caabMaxFloors: 12,
    allowedTypologies: ['mall', 'market', 'school', 'mixed', 'residential'],
    dapAreaFarCap: 4.5,
    notes: 'Mixed commercial-institutional spine along Sonargaon Janapath with wider CAAB height envelope.',
  },
  {
    sectorId: 'uttara-s11',
    name: 'Uttara Sector 11 (Garib-E-Newaz Market & Plaza)',
    phase: 'Phase 2 (Sectors 11–14)',
    lat: 23.8758,
    lng: 90.3886,
    typicalRoadFt: 30,
    arterialRoadFt: 80,
    caabMaxHeightM: 45,
    caabMaxFloors: 13,
    allowedTypologies: ['market', 'mall', 'school', 'residential', 'mixed'],
    dapAreaFarCap: 4.5,
    notes: 'Dense community commercial & supermarket belt along Garib-E-Newaz Ave. Market plots require loading bay & 2.4m aisles.',
  },
  {
    sectorId: 'uttara-s13',
    name: 'Uttara Sector 13 (Education & Residential Belt)',
    phase: 'Phase 2 (Sectors 11–14)',
    lat: 23.8722,
    lng: 90.3865,
    typicalRoadFt: 30,
    arterialRoadFt: 60,
    caabMaxHeightM: 45,
    caabMaxFloors: 13,
    allowedTypologies: ['school', 'residential', 'market', 'mixed'],
    dapAreaFarCap: 4.0,
    notes: 'Major school & college cluster (Milestone / Uttara High vicinity). Strict front setback (4.5m) and 25%+ open playground.',
  },
  {
    sectorId: 'uttara-s14',
    name: 'Uttara Sector 14 (Gausul Azam Avenue)',
    phase: 'Phase 2 (Sectors 11–14)',
    lat: 23.8685,
    lng: 90.3855,
    typicalRoadFt: 30,
    arterialRoadFt: 60,
    caabMaxHeightM: 42,
    caabMaxFloors: 12,
    allowedTypologies: ['residential', 'school', 'market', 'mixed'],
    dapAreaFarCap: 4.0,
    notes: 'Planned residential sector with designated corner commercial & community market plots.',
  },
  {
    sectorId: 'uttara-s15',
    name: 'Uttara Sector 15–18 (Diabari 3rd Phase & MRT-6)',
    phase: 'Phase 3 (Diabari Sectors 15–18)',
    lat: 23.8655,
    lng: 90.3652,
    typicalRoadFt: 40,
    arterialRoadFt: 120,
    caabMaxHeightM: 55,
    caabMaxFloors: 16,
    allowedTypologies: ['mall', 'market', 'school', 'residential', 'mixed'],
    dapAreaFarCap: 5.5,
    soilClass: 'Soft Reclaimed Alluvial Clay',
    notes: 'RAJUK Uttara 3rd Phase TOD (Transit-Oriented Development around Uttara North MRT-6). Supports mega-malls, schools, & high-FAR blocks.',
  },
  // === ALL DHAKA RAJUK ZONES (DNCC, DSCC & DAP EXPANSION) ===
  {
    sectorId: 'dhaka-gulshan',
    name: 'Gulshan 1 & 2 (Diplomatic & Commercial CBD)',
    phase: 'Dhaka North (DNCC Core)',
    lat: 23.7925,
    lng: 90.4078,
    typicalRoadFt: 40,
    arterialRoadFt: 100,
    caabMaxHeightM: 75,
    caabMaxFloors: 20,
    allowedTypologies: ['mall', 'mixed', 'residential', 'school'],
    dapAreaFarCap: 5.5,
    soilClass: 'Medium Silty Clay',
    notes: 'Premier RAJUK commercial & diplomatic hub. High commercial FAR along Gulshan Avenue with mandatory multi-basement parking & TIA.',
  },
  {
    sectorId: 'dhaka-banani',
    name: 'Banani (Kemal Ataturk Commercial & Residential)',
    phase: 'Dhaka North (DNCC Core)',
    lat: 23.7937,
    lng: 90.4005,
    typicalRoadFt: 35,
    arterialRoadFt: 100,
    caabMaxHeightM: 60,
    caabMaxFloors: 16,
    allowedTypologies: ['mall', 'market', 'mixed', 'school', 'residential'],
    dapAreaFarCap: 5.0,
    soilClass: 'Madhupur Red Clay',
    notes: 'Commercial corridor along Kemal Ataturk Ave & Airport Road; CAAB clearance required near Kurmitola approach.',
  },
  {
    sectorId: 'dhaka-baridhara',
    name: 'Baridhara & DOHS (Diplomatic & Planned Residential)',
    phase: 'Dhaka North (DNCC Core)',
    lat: 23.8065,
    lng: 90.4188,
    typicalRoadFt: 30,
    arterialRoadFt: 80,
    caabMaxHeightM: 48,
    caabMaxFloors: 14,
    allowedTypologies: ['residential', 'school', 'mixed'],
    dapAreaFarCap: 4.25,
    soilClass: 'Medium Silty Clay',
    notes: 'Low-density planned enclave with strict setbacks and Progoti Sarani commercial frontage.',
  },
  {
    sectorId: 'dhaka-bashundhara',
    name: 'Bashundhara R/A (Blocks A–N & Evercare/NSU Hub)',
    phase: 'Dhaka North (DNCC Core)',
    lat: 23.8191,
    lng: 90.4526,
    typicalRoadFt: 25,
    arterialRoadFt: 100,
    caabMaxHeightM: 62,
    caabMaxFloors: 18,
    allowedTypologies: ['residential', 'school', 'mall', 'market', 'mixed'],
    dapAreaFarCap: 4.75,
    soilClass: 'Soft Reclaimed Alluvial Clay',
    notes: 'Large private planned township under RAJUK DAP. Soft eastern clay requires deep cast-in-situ piling.',
  },
  {
    sectorId: 'dhaka-dhanmondi',
    name: 'Dhanmondi (Satmasjid & Mirpur Road Corridor)',
    phase: 'Dhaka South (DSCC Core)',
    lat: 23.7461,
    lng: 90.3742,
    typicalRoadFt: 30,
    arterialRoadFt: 100,
    caabMaxHeightM: 68,
    caabMaxFloors: 18,
    allowedTypologies: ['residential', 'school', 'mall', 'market', 'mixed'],
    dapAreaFarCap: 4.75,
    soilClass: 'Madhupur Red Clay',
    notes: 'High-density institutional, school, hospital & mixed-use district on stiff Madhupur Red Clay.',
  },
  {
    sectorId: 'dhaka-mirpur',
    name: 'Mirpur (Sectors 1–14, Pallabi & MRT-6 Spine)',
    phase: 'Dhaka North (DNCC Core)',
    lat: 23.8042,
    lng: 90.3667,
    typicalRoadFt: 25,
    arterialRoadFt: 100,
    caabMaxHeightM: 65,
    caabMaxFloors: 18,
    allowedTypologies: ['residential', 'market', 'mall', 'school', 'mixed'],
    dapAreaFarCap: 4.75,
    soilClass: 'Madhupur Red Clay',
    notes: 'Transit-Oriented Development (TOD) FAR incentives near Mirpur-10, Mirpur-11 & Pallabi MRT-6 stations.',
  },
  {
    sectorId: 'dhaka-mohammadpur',
    name: 'Mohammadpur, Lalmatia & Bosila',
    phase: 'Dhaka North (DNCC Core)',
    lat: 23.7655,
    lng: 90.3586,
    typicalRoadFt: 25,
    arterialRoadFt: 60,
    caabMaxHeightM: 60,
    caabMaxFloors: 16,
    allowedTypologies: ['residential', 'market', 'school', 'mixed'],
    dapAreaFarCap: 4.25,
    soilClass: 'Medium Silty Clay',
    notes: 'Lalmatia/Mohammadpur planned blocks vs. Bosila flood-fringe plots requiring elevated plinth & piling.',
  },
  {
    sectorId: 'dhaka-panthapath',
    name: 'Panthapath, Karwan Bazar & Farmgate CBD',
    phase: 'Dhaka South (DSCC Core)',
    lat: 23.7509,
    lng: 90.3906,
    typicalRoadFt: 40,
    arterialRoadFt: 100,
    caabMaxHeightM: 85,
    caabMaxFloors: 24,
    allowedTypologies: ['mall', 'market', 'mixed', 'school'],
    dapAreaFarCap: 5.75,
    soilClass: 'Madhupur Red Clay',
    notes: 'Central Dhaka commercial & mega-mall zone (Bashundhara City / Farmgate MRT-6 TOD). Strict FSCD & TIA clearances.',
  },
  {
    sectorId: 'dhaka-motijheel',
    name: 'Motijheel & Paltan Financial CBD',
    phase: 'Dhaka South (DSCC Core)',
    lat: 23.7330,
    lng: 90.4172,
    typicalRoadFt: 40,
    arterialRoadFt: 120,
    caabMaxHeightM: 95,
    caabMaxFloors: 28,
    allowedTypologies: ['mall', 'mixed', 'market'],
    dapAreaFarCap: 6.0,
    soilClass: 'Medium Silty Clay',
    notes: 'Highest permitted commercial FAR in RAJUK DAP with MRT-6 Motijheel hub TOD bonus.',
  },
  {
    sectorId: 'dhaka-badda',
    name: 'Badda, Aftabnagar & Rampura',
    phase: 'Dhaka North (DNCC Core)',
    lat: 23.7685,
    lng: 90.4325,
    typicalRoadFt: 25,
    arterialRoadFt: 80,
    caabMaxHeightM: 58,
    caabMaxFloors: 16,
    allowedTypologies: ['residential', 'school', 'market', 'mall', 'mixed'],
    dapAreaFarCap: 4.5,
    soilClass: 'Soft Reclaimed Alluvial Clay',
    notes: 'Rapidly developing eastern Dhaka housing, commercial (Progoti Sarani / Hatirjheel) & university belt; soft reclaimed clay requires SPT piling.',
  },
  {
    sectorId: 'dhaka-tejgaon',
    name: 'Tejgaon Industrial-to-Mixed Commercial Hub',
    phase: 'Dhaka North (DNCC Core)',
    lat: 23.7639,
    lng: 90.4024,
    typicalRoadFt: 40,
    arterialRoadFt: 100,
    caabMaxHeightM: 55,
    caabMaxFloors: 15,
    allowedTypologies: ['mall', 'market', 'mixed'],
    dapAreaFarCap: 5.0,
    soilClass: 'Madhupur Red Clay',
    notes: 'RAJUK-approved Industrial-to-Commercial Mixed transformation zone; Tejgaon old airfield height funnel applies.',
  },
  {
    sectorId: 'dhaka-olddhaka',
    name: 'Old Dhaka (Wari, Lalbagh & Sutrapur)',
    phase: 'Dhaka South (DSCC Core)',
    lat: 23.7155,
    lng: 90.4125,
    typicalRoadFt: 20,
    arterialRoadFt: 40,
    caabMaxHeightM: 45,
    caabMaxFloors: 12,
    allowedTypologies: ['market', 'residential', 'mixed', 'school'],
    dapAreaFarCap: 3.5,
    soilClass: 'Medium Silty Clay',
    notes: 'Block-based redevelopment incentives under RAJUK DAP 2022–2035; narrow roads restrict high-rise FAR unless plots merge.',
  },
  {
    sectorId: 'dhaka-purbachal',
    name: 'Purbachal New Town (RAJUK Sectors 1–30)',
    phase: 'Dhaka Metro Expansion (DAP)',
    lat: 23.8450,
    lng: 90.5010,
    typicalRoadFt: 30,
    arterialRoadFt: 300,
    caabMaxHeightM: 90,
    caabMaxFloors: 26,
    allowedTypologies: ['mall', 'market', 'school', 'residential', 'mixed'],
    dapAreaFarCap: 5.5,
    soilClass: 'Medium Silty Clay',
    notes: 'RAJUK flagship 6,227-acre planned satellite city along 300 ft Expressway with dedicated CBD, Mall & School plots.',
  },
];

export const DHAKA_RAJUK_ZONES = UTTARA_SECTORS;

export interface BangladeshZoneMarker {
  id: string;
  name: string;
  category: 'uttara' | 'mall' | 'market' | 'school' | 'residential' | 'project';
  district: string;
  area: string;
  lat: number;
  lng: number;
  authority: string;
  allowedTypes: string;
  roadRequirement: string;
  notes: string;
}

export const BANGLADESH_MAP_ZONES: BangladeshZoneMarker[] = [
  ...UTTARA_SECTORS.map((s) => ({
    id: s.sectorId,
    name: s.name,
    category: 'uttara' as const,
    district: 'Dhaka',
    area: s.name,
    lat: s.lat,
    lng: s.lng,
    authority: 'RAJUK (Uttara)',
    allowedTypes: s.allowedTypologies.map((t) => t.toUpperCase()).join(', '),
    roadRequirement: `${s.typicalRoadFt} ft – ${s.arterialRoadFt} ft`,
    notes: `${s.notes} | CAAB Cap: ${s.caabMaxHeightM}m (${s.caabMaxFloors}F)`,
  })),
  {
    id: 'zone-purbachal',
    name: 'Purbachal New Town Project',
    category: 'project',
    district: 'Dhaka',
    area: 'Purbachal',
    lat: 23.845,
    lng: 90.501,
    authority: 'RAJUK',
    allowedTypes: 'Planned Residential, Commercial Malls, Institutional Schools',
    roadRequirement: '30 ft – 300 ft Expressway',
    notes: 'Planned RAJUK township with sector-specific plot ratios and strict setback schedules.',
  },
  {
    id: 'mall-gulshan',
    name: 'Gulshan–Banani Commercial Avenue',
    category: 'mall',
    district: 'Dhaka',
    area: 'Gulshan',
    lat: 23.7925,
    lng: 90.4078,
    authority: 'RAJUK',
    allowedTypes: 'Shopping Malls, Corporate Towers, High-Rise Mixed',
    roadRequirement: '40 ft – 100 ft Commercial Roads',
    notes: 'Commercial FAR bonus requires wide frontage, multi-basement parking, FSCD NOC, and traffic clearance.',
  },
  {
    id: 'zone-bashundhara',
    name: 'Bashundhara R/A Building Zone',
    category: 'residential',
    district: 'Dhaka',
    area: 'Bashundhara R/A',
    lat: 23.8191,
    lng: 90.4526,
    authority: 'RAJUK',
    allowedTypes: 'Multi-Family Residential, Schools, Universities, Hospitals',
    roadRequirement: '25 ft – 100 ft Block Roads',
    notes: 'Soft-to-medium clay pockets in eastern blocks require SPT soil investigation before foundation sizing.',
  },
  {
    id: 'mall-panthapath',
    name: 'Panthapath / Bashundhara City Retail Hub',
    category: 'mall',
    district: 'Dhaka',
    area: 'Panthapath',
    lat: 23.7509,
    lng: 90.3906,
    authority: 'RAJUK',
    allowedTypes: 'Mega Shopping Malls, Multiplexes & Markets',
    roadRequirement: '60 ft+ Primary Arterial',
    notes: 'Assembly/Mercantile occupancy under BNBC 2020 Part 4 requires pressurized fire stairs, sprinklers, and dual exits.',
  },
  {
    id: 'zone-ctg',
    name: 'Chattogram Agrabad & Nasirabad (CDA)',
    category: 'market',
    district: 'Chattogram',
    area: 'Agrabad',
    lat: 22.3258,
    lng: 91.8124,
    authority: 'CDA',
    allowedTypes: 'Shopping Malls, Port Commercial, Markets & Residential',
    roadRequirement: '40 ft – 80 ft CDA Roads',
    notes: 'CDA Master Plan zoning + BNBC 2020 Seismic Zone 3 (Z=0.28). Elevated plinth recommended for monsoon drainage.',
  },
  {
    id: 'zone-sylhet',
    name: 'Sylhet Zindabazar & Upashahar (SCC)',
    category: 'school',
    district: 'Sylhet',
    area: 'Zindabazar',
    lat: 24.8949,
    lng: 91.8687,
    authority: 'CITY_CORP',
    allowedTypes: 'Commercial Plazas, Schools & Urban Housing',
    roadRequirement: '25 ft – 60 ft SCC Roads',
    notes: 'BNBC 2020 Seismic Zone 4 (Z=0.36 — highest seismic zone in Bangladesh). Strict ductile detailing mandatory.',
  },
];

export interface RajukPolicyRuleItem {
  id: string;
  typology: RajukBuildingTypology | 'all';
  category: 'FAR & Density' | 'Setback & Open Space' | 'Road & Access' | 'Fire & Egress' | 'Parking & Traffic' | 'CAAB & NOCs';
  title: string;
  requirement: string;
  clause: string;
  numericLimit?: string;
}

export const RAJUK_UTTARA_POLICY_CATALOG: RajukPolicyRuleItem[] = [
  // Shopping Malls
  {
    id: 'UTT-MALL-01',
    typology: 'mall',
    category: 'Road & Access',
    title: 'Minimum Abutting Road for Shopping Mall',
    requirement: 'Shopping malls in Uttara require at least a 40 ft (12.2 m) sector commercial road; mega-malls (> 3,000 sqm GFA) require a 60 ft (18.3 m) arterial road and separate entry/exit vehicular ramps.',
    clause: 'RAJUK DAP 2022–2035 Sec 4.3 & Dhaka Imarat Nirman Bidhimala 2025',
    numericLimit: '≥ 40 ft (12.2 m) / ≥ 60 ft (18.3 m) mega-mall',
  },
  {
    id: 'UTT-MALL-02',
    typology: 'mall',
    category: 'FAR & Density',
    title: 'Commercial Mall FAR & Ground Coverage (MGC)',
    requirement: 'Permissible FAR ranges 3.5 to 5.25 based on road width & plot Katha (up to 5.5 in Uttara 3rd Phase MRT-6 TOD). Maximum Ground Coverage (MGC) capped at 55% for plots ≥ 15 Katha (60% smaller commercial plots).',
    clause: 'RAJUK Dhaka Metropolitan Building Rules 2025 (S.R.O. 469-Law/2025)',
    numericLimit: 'FAR 3.5–5.5 · MGC ≤ 55–60%',
  },
  {
    id: 'UTT-MALL-03',
    typology: 'mall',
    category: 'Fire & Egress',
    title: 'Mall Atrium, Sprinklers & Dual Pressurized Fire Stairs',
    requirement: 'Mercantile Occupancy F2 requires at least 2 remote enclosed pressurized fire staircases (≥ 1.5 m clear width), automatic sprinkler system, smoke extraction in central atrium, and max 30 m travel distance (sprinklered).',
    clause: 'BNBC 2020 Part 4, Ch. 3 & Fire Prevention Act 2003 (FSCD NOC)',
    numericLimit: 'Stair ≥ 1.5 m · Corridor ≥ 2.4 m · Max travel 30 m',
  },
  {
    id: 'UTT-MALL-04',
    typology: 'mall',
    category: 'Parking & Traffic',
    title: 'Basement Car Parking & Traffic Impact Assessment (TIA)',
    requirement: 'Minimum 1 Equivalent Car Space (ECS) per 100 sqm of gross commercial floor area, plus dedicated delivery bay and DTCA/RAJUK Traffic Impact Assessment (TIA) clearance.',
    clause: 'RAJUK Parking Schedule & DTCA Guidelines',
    numericLimit: '1 ECS / 100 sqm GFA + TIA NOC',
  },
  // Markets & Supermarkets
  {
    id: 'UTT-MKT-01',
    typology: 'market',
    category: 'Road & Access',
    title: 'Community Market & Kacha Bazar Road Frontage',
    requirement: 'Neighborhood markets and supermarkets require ≥ 30 ft (9.1 m) abutting road, dedicated rear/side service loading bay, and separated pedestrian arcade frontage.',
    clause: 'RAJUK Uttara Sector Master Plan & DAP Commercial Rules',
    numericLimit: 'Road ≥ 30 ft (9.1 m) + Loading Bay',
  },
  {
    id: 'UTT-MKT-02',
    typology: 'market',
    category: 'Fire & Egress',
    title: 'Market Vendor Aisles, Ventilation & Fire Hydrants',
    requirement: 'Main shopping aisles must be ≥ 2.4 m clear width with zero vendor encroachment; wet/fresh sections require mechanical exhaust + grease trap drainage; fire hose reels every 30 m.',
    clause: 'BNBC 2020 Part 3 & Part 4 (Mercantile F1)',
    numericLimit: 'Aisle ≥ 2.4 m · Exit doors ≥ 1.2 m outward swing',
  },
  {
    id: 'UTT-MKT-03',
    typology: 'market',
    category: 'Setback & Open Space',
    title: 'Market Frontage Setback & Waste Holding Zone',
    requirement: 'Minimum 3.0 m front setback (4.5 m on 60 ft+ roads), 2.5 m rear setback for solid-waste holding & service dock, and 1.5–2.5 m side setbacks.',
    clause: 'Dhaka Metropolitan Building Rules 2025 Setback Schedule',
    numericLimit: 'Front 3.0–4.5 m · Rear 2.5 m · Side 1.8–2.5 m',
  },
  // Schools & Educational
  {
    id: 'UTT-SCH-01',
    typology: 'school',
    category: 'Setback & Open Space',
    title: 'School Mandatory Playground & Low MGC Cap',
    requirement: 'Institutional / School plots in Uttara are capped at 40%–45% Maximum Ground Coverage (MGC) with at least 25%–30% unobstructed contiguous open playground / assembly ground.',
    clause: 'RAJUK DAP 2022–2035 Institutional Zoning & BNBC 2020 Occupancy B',
    numericLimit: 'MGC ≤ 45% · Open Playground ≥ 25%',
  },
  {
    id: 'UTT-SCH-02',
    typology: 'school',
    category: 'Fire & Egress',
    title: 'School Corridor Width, Classrooms & Dual Stairs',
    requirement: 'Minimum classroom ceiling height 3.3 m, daylight glazing ≥ 20% of floor area, double-loaded corridor ≥ 2.4 m wide, minimum 2 independent staircases ≥ 1.5 m wide, and classroom doors swinging outward.',
    clause: 'BNBC 2020 Part 3 Ch. 1 & Part 4 (Educational Occupancy B)',
    numericLimit: 'Corridor ≥ 2.4 m · Stair ≥ 1.5 m · Glazing ≥ 20%',
  },
  {
    id: 'UTT-SCH-03',
    typology: 'school',
    category: 'Parking & Traffic',
    title: 'School Student Drop-Off Bay & Safety Setback',
    requirement: 'Minimum 4.5 m front setback to accommodate an internal student drop-off / pick-up bay off the public sector road so school buses do not block Uttara sector traffic.',
    clause: 'RAJUK Uttara Institutional Plot Conditions & DTCA',
    numericLimit: 'Front Setback ≥ 4.5 m · Internal Drop-Off Bay',
  },
  // Residential & All Uttara
  {
    id: 'UTT-ALL-01',
    typology: 'all',
    category: 'CAAB & NOCs',
    title: 'CAAB Hazrat Shahjalal Airport Height Funnel Clearance',
    requirement: 'All Uttara Sectors (especially Sectors 1, 3, 4, 5, 6, 7) lie within the Civil Aviation Authority of Bangladesh (CAAB) Obstacle Limitation Surface (OLS). Height clearance NOC is mandatory before RAJUK plan sanction.',
    clause: 'CAAB Aerodrome Safeguarding & RAJUK Uttara Circular',
    numericLimit: '28 m (Sector 1) up to 55 m (Diabari Sector 15–18)',
  },
  {
    id: 'UTT-ALL-02',
    typology: 'residential',
    category: 'FAR & Density',
    title: 'Uttara Residential FAR, Setbacks & Seismic Zone 2',
    requirement: 'Residential plots (3–10 Katha) follow RAJUK 2025 FAR (2.75–4.25 by road width), MGC 60%–62.5%, 50% unpaved permeable rear/side soil for rainwater recharge, and BNBC 2020 Seismic Zone 2 (Z = 0.20) ductile RCC detailing.',
    clause: 'Dhaka Metropolitan Building Rules 2025 & BNBC 2020 Part 6',
    numericLimit: 'FAR 2.75–4.25 · MGC 60–62.5% · Seismic Z = 0.20',
  },
];

export interface RajukPolicyInput {
  sectorId: string;
  typology: RajukBuildingTypology;
  plotKatha: number;
  roadWidthFt: number;
  proposedFloors: number;
  storyHeightM: number;
  proposedCoveragePct: number;
}

export interface RajukPolicyCheck {
  id: string;
  label: string;
  status: 'pass' | 'warn' | 'fail';
  measured: string;
  limit: string;
  clause: string;
}

export interface RajukPolicyEvaluation {
  sector: UttaraSectorProfile;
  plotAreaSqm: number;
  plotAreaSqft: number;
  roadWidthM: number;
  permissibleFar: number;
  proposedFar: number;
  maxMgcPct: number;
  mandatoryOpenSpacePct: number;
  maxFootprintSqm: number;
  maxAllowableGfaSqm: number;
  proposedGfaSqm: number;
  proposedHeightM: number;
  maxAllowedHeightM: number;
  maxAllowedFloors: number;
  requiredParkingEcs: number;
  setbacks: { frontM: number; rearM: number; sideM: number };
  requiredNocs: string[];
  checks: RajukPolicyCheck[];
  overallStatus: 'COMPLIANT' | 'CONDITIONAL' | 'NON_COMPLIANT';
  estimatedCostBdtCrore: number;
  costPerSqftBdt: number;
}

export function evaluateRajukUttaraPolicy(input: RajukPolicyInput): RajukPolicyEvaluation {
  const sector = UTTARA_SECTORS.find((s) => s.sectorId === input.sectorId) ?? UTTARA_SECTORS[3];
  const plotAreaSqm = Math.max(67, input.plotKatha * KATHA_TO_SQM);
  const plotAreaSqft = plotAreaSqm * SQM_TO_SQFT;
  const roadWidthM = input.roadWidthFt * FT_TO_M;

  // Permissible FAR by typology & road width, capped by Uttara sector DAP cap
  let rawFar = 3.0;
  let maxMgcPct = 60;
  let mandatoryOpenSpacePct = 40;
  let minRoadFt = 20;
  let setbacks = { frontM: 1.5, rearM: 1.5, sideM: 1.0 };
  let costPerSqftBdt = 3100;

  if (input.typology === 'mall') {
    rawFar = input.roadWidthFt >= 60 ? 5.25 : input.roadWidthFt >= 40 ? 4.25 : 3.25;
    maxMgcPct = input.plotKatha >= 15 ? 55 : 60;
    mandatoryOpenSpacePct = 100 - maxMgcPct;
    minRoadFt = 40;
    setbacks = { frontM: input.roadWidthFt >= 60 ? 4.5 : 3.0, rearM: 3.0, sideM: 2.5 };
    costPerSqftBdt = 4850;
  } else if (input.typology === 'market') {
    rawFar = input.roadWidthFt >= 60 ? 4.0 : input.roadWidthFt >= 40 ? 3.5 : 2.75;
    maxMgcPct = 60;
    mandatoryOpenSpacePct = 40;
    minRoadFt = 30;
    setbacks = { frontM: 3.0, rearM: 2.5, sideM: 1.8 };
    costPerSqftBdt = 3650;
  } else if (input.typology === 'school') {
    rawFar = input.roadWidthFt >= 40 ? 3.25 : 2.5;
    maxMgcPct = 45; // Mandatory 25-30% playground + setbacks
    mandatoryOpenSpacePct = 55;
    minRoadFt = 30;
    setbacks = { frontM: 4.5, rearM: 3.0, sideM: 2.5 };
    costPerSqftBdt = 3450;
  } else if (input.typology === 'mixed') {
    rawFar = input.roadWidthFt >= 60 ? 4.5 : input.roadWidthFt >= 40 ? 3.75 : 3.0;
    maxMgcPct = 60;
    mandatoryOpenSpacePct = 40;
    minRoadFt = 30;
    setbacks = { frontM: 2.5, rearM: 2.0, sideM: 1.5 };
    costPerSqftBdt = 3500;
  } else {
    rawFar = input.roadWidthFt >= 60 ? 4.25 : input.roadWidthFt >= 40 ? 3.75 : input.roadWidthFt >= 30 ? 3.25 : 2.75;
    maxMgcPct = input.plotKatha <= 5 ? 62.5 : 60;
    mandatoryOpenSpacePct = 100 - maxMgcPct;
    minRoadFt = 20;
    setbacks = {
      frontM: input.roadWidthFt >= 40 ? 2.5 : 1.5,
      rearM: input.plotKatha >= 5 ? 2.0 : 1.5,
      sideM: input.plotKatha >= 5 ? 1.25 : 1.0,
    };
    costPerSqftBdt = 3100;
  }

  const permissibleFar = Math.min(rawFar, sector.dapAreaFarCap);
  const maxFootprintSqm = plotAreaSqm * (maxMgcPct / 100);
  const maxAllowableGfaSqm = plotAreaSqm * permissibleFar;

  const proposedFootprintSqm = plotAreaSqm * (input.proposedCoveragePct / 100);
  const proposedGfaSqm = proposedFootprintSqm * input.proposedFloors;
  const proposedFar = Number((proposedGfaSqm / plotAreaSqm).toFixed(2));
  const proposedHeightM = Number((input.proposedFloors * input.storyHeightM).toFixed(1));
  const maxAllowedHeightM = sector.caabMaxHeightM;
  const maxAllowedFloors = Math.min(
    sector.caabMaxFloors,
    Math.max(1, Math.floor(maxAllowableGfaSqm / Math.max(1, maxFootprintSqm)) + 1)
  );

  // Parking ECS
  const ecsPerSqm =
    input.typology === 'mall'
      ? 100
      : input.typology === 'market'
        ? 125
        : input.typology === 'school'
          ? 200
          : 150;
  const requiredParkingEcs = Math.max(2, Math.ceil(proposedGfaSqm / ecsPerSqm));

  const isUttara = sector.sectorId.startsWith('uttara-');
  const rajukZonalOffice = isUttara
    ? 'RAJUK Zone 2 (Uttara Zonal Office)'
    : sector.sectorId === 'dhaka-gulshan' ||
        sector.sectorId === 'dhaka-banani' ||
        sector.sectorId === 'dhaka-baridhara' ||
        sector.sectorId === 'dhaka-bashundhara' ||
        sector.sectorId === 'dhaka-badda'
      ? 'RAJUK Zone 4 (Gulshan / Badda / Rampura Office)'
      : sector.sectorId === 'dhaka-mirpur' || sector.sectorId === 'dhaka-mohammadpur'
        ? 'RAJUK Zone 3 (Mirpur / Mohammadpur Office)'
        : sector.sectorId === 'dhaka-dhanmondi' ||
            sector.sectorId === 'dhaka-panthapath' ||
            sector.sectorId === 'dhaka-tejgaon'
          ? 'RAJUK Zone 5 (Dhanmondi / Tejgaon Office)'
          : sector.sectorId === 'dhaka-motijheel' || sector.sectorId === 'dhaka-olddhaka'
            ? 'RAJUK Zone 6 (Motijheel / Old Dhaka Office)'
            : 'RAJUK Zone 8 (Purbachal New Town Office)';

  const powerUtility =
    sector.phase === 'Dhaka South (DSCC Core)'
      ? 'DPDC (Power) & Dhaka WASA Utility Clearance'
      : 'DESCO (Power) & Dhaka WASA Utility Clearance';

  const requiredNocs: string[] = [
    `RAJUK Land Use Clearance (LUC) — ${rajukZonalOffice}`,
    isUttara || sector.sectorId === 'dhaka-banani' || sector.sectorId === 'dhaka-tejgaon'
      ? 'CAAB Aviation Height Clearance NOC (Airport Funnel)'
      : 'CAAB Height NOC (if building > 33m / 10+ floors)',
    powerUtility,
  ];
  if (proposedHeightM > 20 || input.typology === 'mall' || input.typology === 'market' || input.typology === 'school') {
    requiredNocs.push('FSCD (Fire Service & Civil Defence) Fire Safety NOC');
  }
  if (input.typology === 'mall' || (input.typology === 'market' && proposedGfaSqm > 2000) || input.typology === 'school') {
    requiredNocs.push('DTCA / RAJUK Traffic Impact Assessment (TIA) Clearance');
  }
  if (input.typology === 'mall' || proposedGfaSqm > 5000) {
    requiredNocs.push('DoE (Department of Environment) Environmental Clearance');
  }
  if (input.typology === 'school') {
    requiredNocs.push('Ministry of Education / DSHE Institutional Site Compliance');
  }

  const shortZoneName = sector.name.split('(')[0].trim();
  const checks: RajukPolicyCheck[] = [
    {
      id: 'chk-zone',
      label: `${shortZoneName} Land-Use Compatibility`,
      status: sector.allowedTypologies.includes(input.typology) ? 'pass' : 'fail',
      measured: `${input.typology.toUpperCase()} in ${shortZoneName}`,
      limit: `Permitted: ${sector.allowedTypologies.map((t) => t.toUpperCase()).join(', ')}`,
      clause: 'RAJUK DAP 2022–2035 Dhaka Zoning',
    },
    {
      id: 'chk-road',
      label: 'Minimum Abutting Road Width',
      status: input.roadWidthFt >= minRoadFt ? 'pass' : 'fail',
      measured: `${input.roadWidthFt} ft (${roadWidthM.toFixed(1)} m)`,
      limit: `≥ ${minRoadFt} ft (${(minRoadFt * FT_TO_M).toFixed(1)} m)`,
      clause: 'Dhaka Metropolitan Building Rules 2025',
    },
    {
      id: 'chk-far',
      label: 'Floor Area Ratio (FAR)',
      status: proposedFar <= permissibleFar ? 'pass' : 'fail',
      measured: `FAR ${proposedFar.toFixed(2)} (${Math.round(proposedGfaSqm)} m²)`,
      limit: `≤ FAR ${permissibleFar.toFixed(2)} (${Math.round(maxAllowableGfaSqm)} m²)`,
      clause: 'RAJUK DAP 2022–2035 & 2025 Rules',
    },
    {
      id: 'chk-mgc',
      label: 'Maximum Ground Coverage (MGC)',
      status: input.proposedCoveragePct <= maxMgcPct ? 'pass' : 'fail',
      measured: `${input.proposedCoveragePct}% (${Math.round(proposedFootprintSqm)} m²)`,
      limit: `≤ ${maxMgcPct}% (${Math.round(maxFootprintSqm)} m²)`,
      clause: input.typology === 'school' ? 'RAJUK Institutional 45% MGC + Playground' : 'Dhaka Building Rules 2025 MGC Table',
    },
    {
      id: 'chk-caab',
      label: isUttara ? 'CAAB Airport Funnel Height Cap' : 'RAJUK / CAAB Maximum Building Height Cap',
      status: proposedHeightM <= maxAllowedHeightM ? 'pass' : 'fail',
      measured: `${proposedHeightM} m (${input.proposedFloors} floors)`,
      limit: `≤ ${maxAllowedHeightM} m (${sector.caabMaxFloors} floors max)`,
      clause: isUttara ? 'CAAB HSIA Obstacle Limitation Surface (OLS)' : 'RAJUK DAP 2022–2035 & CAAB Height Envelope',
    },
    {
      id: 'chk-fscd',
      label: 'Fire Safety & High-Rise / Public Egress',
      status: proposedHeightM > 20 || input.typology !== 'residential' ? 'warn' : 'pass',
      measured: `${input.typology.toUpperCase()} · ${proposedHeightM} m`,
      limit: 'Dual stairs ≥ 1.5 m, sprinklers & FSCD NOC required',
      clause: 'BNBC 2020 Part 4 & Fire Prevention Act 2003',
    },
  ];

  const hasFail = checks.some((c) => c.status === 'fail');
  const hasWarn = checks.some((c) => c.status === 'warn');
  const overallStatus = hasFail ? 'NON_COMPLIANT' : hasWarn ? 'CONDITIONAL' : 'COMPLIANT';

  const totalCostBdt = proposedGfaSqm * SQM_TO_SQFT * costPerSqftBdt;
  const estimatedCostBdtCrore = Number((totalCostBdt / 10_000_000).toFixed(2));

  return {
    sector,
    plotAreaSqm: Number(plotAreaSqm.toFixed(1)),
    plotAreaSqft: Number(plotAreaSqft.toFixed(0)),
    roadWidthM: Number(roadWidthM.toFixed(1)),
    permissibleFar,
    proposedFar,
    maxMgcPct,
    mandatoryOpenSpacePct,
    maxFootprintSqm: Number(maxFootprintSqm.toFixed(1)),
    maxAllowableGfaSqm: Number(maxAllowableGfaSqm.toFixed(1)),
    proposedGfaSqm: Number(proposedGfaSqm.toFixed(1)),
    proposedHeightM,
    maxAllowedHeightM,
    maxAllowedFloors,
    requiredParkingEcs,
    setbacks,
    requiredNocs,
    checks,
    overallStatus,
    estimatedCostBdtCrore,
    costPerSqftBdt,
  };
}

/** Calculate great-circle distance in km between two lat/lng coordinates */
export function distanceKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

/** Estimate CAAB Airport Height Cap for any dropped map pin near Dhaka / Uttara */
export function estimateCaabCapAtPoint(lat: number, lng: number): {
  distanceToRunwayKm: number;
  maxHeightM: number;
  zoneLabel: string;
} {
  const dist = distanceKm(lat, lng, HSIA_AIRPORT_COORDS.lat, HSIA_AIRPORT_COORDS.lng);
  if (dist < 2.5) {
    return { distanceToRunwayKm: Number(dist.toFixed(2)), maxHeightM: 28, zoneLabel: 'CAAB Inner Approach Funnel (Strict)' };
  }
  if (dist < 4.5) {
    return { distanceToRunwayKm: Number(dist.toFixed(2)), maxHeightM: 42, zoneLabel: 'CAAB Conical / Transition Zone' };
  }
  if (dist < 8.0) {
    return { distanceToRunwayKm: Number(dist.toFixed(2)), maxHeightM: 58, zoneLabel: 'CAAB Outer Horizontal Zone' };
  }
  return { distanceToRunwayKm: Number(dist.toFixed(2)), maxHeightM: 90, zoneLabel: 'Outside Immediate HSIA Funnel (Standard RAJUK)' };
}

export interface ParametricDesignParams {
  typology: RajukBuildingTypology;
  sectorId: string;
  plotWidthM: number;
  plotDepthM: number;
  floors: number;
  storyHeightM: number;
  bayCountX: number;
  bayCountY: number;
  roadWidthFt: number;
  includeAtrium: boolean;
  enforceRajukSetbacks: boolean;
}

function rectPoly(x: number, y: number, w: number, h: number): Point2D[] {
  return [
    { x, y },
    { x: x + w, y },
    { x: x + w, y: y + h },
    { x, y: y + h },
  ];
}

/**
 * Grasshopper-style Parametric Building Generator
 * Produces a complete, compliance-ready DrawFix-AI BuildingProject
 * for Shopping Malls, Markets, Schools, Residential, or Mixed-Use buildings.
 */
export function generateParametricBuilding(params: ParametricDesignParams): BuildingProject {
  const sector = UTTARA_SECTORS.find((s) => s.sectorId === params.sectorId) ?? UTTARA_SECTORS[3];
  const plotAreaSqM = params.plotWidthM * params.plotDepthM;
  const plotKatha = plotAreaSqM / KATHA_TO_SQM;
  const policy = evaluateRajukUttaraPolicy({
    sectorId: params.sectorId,
    typology: params.typology,
    plotKatha,
    roadWidthFt: params.roadWidthFt,
    proposedFloors: params.floors,
    storyHeightM: params.storyHeightM,
    proposedCoveragePct: params.typology === 'school' ? 44 : 58,
  });

  const sbFront = params.enforceRajukSetbacks ? policy.setbacks.frontM : 1.0;
  const sbRear = params.enforceRajukSetbacks ? policy.setbacks.rearM : 1.0;
  const sbSide = params.enforceRajukSetbacks ? policy.setbacks.sideM : 1.0;

  const bldgW = Math.max(10, Number((params.plotWidthM - sbSide * 2).toFixed(2)));
  const bldgD = Math.max(9, Number((params.plotDepthM - sbFront - sbRear).toFixed(2)));

  const occMap: Record<RajukBuildingTypology, OccupancyClass> = {
    mall: 'mall',
    market: 'market',
    school: 'school',
    residential: 'residential',
    mixed: 'mixed',
  };

  const titleMap: Record<RajukBuildingTypology, string> = {
    mall: `Uttara Shopping Mall — ${sector.name.split('(')[0].trim()}`,
    market: `Uttara Community Market — ${sector.name.split('(')[0].trim()}`,
    school: `Uttara Modern School Campus — ${sector.name.split('(')[0].trim()}`,
    residential: `Uttara Residential Tower — ${sector.name.split('(')[0].trim()}`,
    mixed: `Uttara Mixed-Use Plaza — ${sector.name.split('(')[0].trim()}`,
  };

  const floors: ParsedFloorPlan[] = [];
  const bayX = Math.max(2, Math.min(6, Math.round(params.bayCountX)));
  const bayY = Math.max(2, Math.min(4, Math.round(params.bayCountY)));

  for (let fi = 0; fi < params.floors; fi++) {
    const floorLabel = fi === 0 ? 'GF' : `L${fi + 1}`;
    const floorName =
      fi === 0
        ? 'Ground Floor (0.0 m)'
        : `Level ${fi + 1} (+${(fi * params.storyHeightM).toFixed(1)} m)`;

    const walls: WallSegment[] = [];
    const doors: DoorEntity[] = [];
    const windows: WindowEntity[] = [];
    const stairs: StairEntity[] = [];
    const rooms: RoomEntity[] = [];
    const dimensions: DimensionEntity[] = [];

    let wId = 1;
    let dId = 1;
    let winId = 1;
    let rId = 1;

    // Exterior perimeter walls
    walls.push(
      { id: `f${fi}-w${wId++}`, start: { x: 0, y: 0 }, end: { x: bldgW, y: 0 }, thickness: 0.25, layer: 'A-WALL-EXT', isExterior: true },
      { id: `f${fi}-w${wId++}`, start: { x: bldgW, y: 0 }, end: { x: bldgW, y: bldgD }, thickness: 0.25, layer: 'A-WALL-EXT', isExterior: true },
      { id: `f${fi}-w${wId++}`, start: { x: bldgW, y: bldgD }, end: { x: 0, y: bldgD }, thickness: 0.25, layer: 'A-WALL-EXT', isExterior: true },
      { id: `f${fi}-w${wId++}`, start: { x: 0, y: bldgD }, end: { x: 0, y: 0 }, thickness: 0.25, layer: 'A-WALL-EXT', isExterior: true }
    );

    // Central spine corridor / atrium geometry
    const corrH = params.typology === 'mall' ? Math.max(3.2, bldgD * 0.26) : params.typology === 'school' || params.typology === 'market' ? 2.6 : 2.0;
    const corrY1 = Number(((bldgD - corrH) / 2).toFixed(2));
    const corrY2 = Number((corrY1 + corrH).toFixed(2));

    // Horizontal corridor partition walls
    walls.push(
      { id: `f${fi}-w${wId++}`, start: { x: 0, y: corrY1 }, end: { x: bldgW, y: corrY1 }, thickness: 0.15, layer: 'A-WALL-INT', isExterior: false },
      { id: `f${fi}-w${wId++}`, start: { x: 0, y: corrY2 }, end: { x: bldgW, y: corrY2 }, thickness: 0.15, layer: 'A-WALL-INT', isExterior: false }
    );

    // Corridor / Atrium Room
    const corrLabel =
      params.typology === 'mall' && params.includeAtrium
        ? 'Central Mall Atrium & Promenade'
        : params.typology === 'market'
          ? 'Main Market Aisle (2.6m Clear)'
          : params.typology === 'school'
            ? 'Double-Loaded School Corridor'
            : 'Central Circulation Lobby';
    rooms.push({
      id: `f${fi}-r${rId++}`,
      originalLabel: corrLabel,
      taxonomy: params.typology === 'mall' && params.includeAtrium ? 'lobby' : 'corridor',
      confidence: 0.99,
      mappingSource: 'manual',
      mappingReason: 'Generated by RAJUK Parametric Engine',
      polygon: rectPoly(0.2, corrY1, bldgW - 0.4, corrH),
      centroid: { x: bldgW / 2, y: (corrY1 + corrY2) / 2 },
      areaSqM: Number(((bldgW - 0.4) * corrH).toFixed(1)),
      occupantLoad: Math.ceil(((bldgW - 0.4) * corrH) / 9),
      floorIndex: fi,
      floorLabel,
      boundarySource: 'polyline',
      minWidthM: corrH,
    });

    // Subdivide north & south wings into bays
    const bayW = Number((bldgW / bayX).toFixed(2));
    for (let bx = 1; bx < bayX; bx++) {
      const x = Number((bx * bayW).toFixed(2));
      walls.push(
        { id: `f${fi}-w${wId++}`, start: { x, y: 0 }, end: { x, y: corrY1 }, thickness: 0.15, layer: 'A-WALL-INT', isExterior: false },
        { id: `f${fi}-w${wId++}`, start: { x, y: corrY2 }, end: { x, y: bldgD }, thickness: 0.15, layer: 'A-WALL-INT', isExterior: false }
      );
    }

    // Create rooms & doors for South Wing (y: 0 -> corrY1) and North Wing (y: corrY2 -> bldgD)
    const wingNames = (wing: 'south' | 'north', idx: number): { label: string; tax: RoomTaxonomy } => {
      if (params.typology === 'mall') {
        if (idx === 0 && wing === 'south') return { label: fi === 0 ? 'Anchor Retail Store' : 'Fashion Flagship', tax: 'workfloor' };
        if (idx === bayX - 1 && wing === 'north') return { label: fi === 0 ? 'Food Court / Cafe' : 'Multiplex / Lounge', tax: 'habitable' };
        return { label: `Retail Shop ${wing === 'south' ? 'S' : 'N'}${idx + 1}`, tax: 'workfloor' };
      }
      if (params.typology === 'market') {
        if (idx === bayX - 1 && wing === 'north') return { label: 'Loading & Cold Storage', tax: 'utility' };
        return { label: `Market Stall Bay ${wing === 'south' ? 'A' : 'B'}${idx + 1}`, tax: 'workfloor' };
      }
      if (params.typology === 'school') {
        if (idx === 0 && wing === 'south' && fi === 0) return { label: 'Principal & Admin Office', tax: 'cabin' };
        if (idx === bayX - 1 && wing === 'north') return { label: fi === 0 ? 'Science / Computer Lab' : 'Library & Resource Room', tax: 'habitable' };
        return { label: `Classroom ${floorLabel}-${wing === 'south' ? idx + 1 : bayX + idx + 1}`, tax: 'habitable' };
      }
      // Residential / Mixed
      if (idx === 0 && wing === 'south') return { label: 'Living & Dining', tax: 'habitable' };
      if (idx === bayX - 1 && wing === 'north') return { label: 'Kitchen & Utility', tax: 'utility' };
      return { label: `Bedroom ${wing === 'south' ? idx + 1 : idx + 2}`, tax: 'bedroom' };
    };

    for (let bx = 0; bx < bayX; bx++) {
      const x0 = Number((bx * bayW).toFixed(2));
      const cx = Number((x0 + bayW / 2).toFixed(2));
      const southMeta = wingNames('south', bx);
      const northMeta = wingNames('north', bx);

      // Reserve left-most north bay for Stair 1 and right-most south bay for Stair 2 (if > 1 floor or public)
      const isStair1 = bx === 0;
      const isStair2 = bx === bayX - 1 && (params.typology === 'mall' || params.typology === 'school' || params.typology === 'market' || params.floors >= 4);

      if (!isStair2) {
        rooms.push({
          id: `f${fi}-r${rId++}`,
          originalLabel: southMeta.label,
          taxonomy: southMeta.tax,
          confidence: 0.98,
          mappingSource: 'manual',
          mappingReason: 'Parametric bay room',
          polygon: rectPoly(x0, 0, bayW, corrY1),
          centroid: { x: cx, y: corrY1 / 2 },
          areaSqM: Number((bayW * corrY1).toFixed(1)),
          occupantLoad: Math.max(2, Math.ceil((bayW * corrY1) / (params.typology === 'school' ? 2.2 : 6))),
          floorIndex: fi,
          floorLabel,
          boundarySource: 'polyline',
          minWidthM: Math.min(bayW, corrY1),
        });
        doors.push({
          id: `f${fi}-d${dId++}`,
          position: { x: cx, y: corrY1 },
          widthM: params.typology === 'mall' || params.typology === 'school' ? 1.2 : 0.95,
          rotationDeg: 0,
          layer: 'A-DOOR',
          blockName: 'DOOR_INT',
          isExit: false,
          isLocked: false,
          widthSource: 'block-name',
        });
        windows.push({
          id: `f${fi}-win${winId++}`,
          position: { x: cx, y: 0 },
          widthM: Math.min(2.4, bayW * 0.45),
          rotationDeg: 0,
          layer: 'A-WINDOW',
        });
      } else {
        // Secondary Fire Stair (East/South)
        stairs.push({
          id: `f${fi}-st2`,
          polygon: rectPoly(x0 + 0.3, 0.3, Math.min(3.4, bayW - 0.6), Math.max(2.4, corrY1 - 0.6)),
          centroid: { x: cx, y: corrY1 / 2 },
          label: 'Fire Stair B (Pressurized)',
          clearWidthM: 1.5,
          headroomM: 2.3,
          handrailHeightM: 0.95,
          riserMm: 150,
          treadMm: 300,
          stated: { width: true, headroom: true, handrail: true, step: true },
        });
        rooms.push({
          id: `f${fi}-r${rId++}`,
          originalLabel: 'Fire Stair B',
          taxonomy: 'stair',
          confidence: 0.99,
          mappingSource: 'manual',
          mappingReason: 'RAJUK dual egress core',
          polygon: rectPoly(x0, 0, bayW, corrY1),
          centroid: { x: cx, y: corrY1 / 2 },
          areaSqM: Number((bayW * corrY1).toFixed(1)),
          occupantLoad: 0,
          floorIndex: fi,
          floorLabel,
          boundarySource: 'polyline',
          minWidthM: Math.min(bayW, corrY1),
        });
        doors.push({
          id: `f${fi}-d${dId++}`,
          position: { x: cx, y: corrY1 },
          widthM: 1.35,
          rotationDeg: 0,
          layer: 'A-DOOR-EXIT',
          blockName: 'FIRE_STAIR_DOOR',
          isExit: true,
          isLocked: false,
          exitSource: 'block-name',
          widthSource: 'block-name',
        });
      }

      if (!isStair1) {
        const northH = Number((bldgD - corrY2).toFixed(2));
        rooms.push({
          id: `f${fi}-r${rId++}`,
          originalLabel: northMeta.label,
          taxonomy: northMeta.tax,
          confidence: 0.98,
          mappingSource: 'manual',
          mappingReason: 'Parametric bay room',
          polygon: rectPoly(x0, corrY2, bayW, northH),
          centroid: { x: cx, y: corrY2 + northH / 2 },
          areaSqM: Number((bayW * northH).toFixed(1)),
          occupantLoad: Math.max(2, Math.ceil((bayW * northH) / (params.typology === 'school' ? 2.2 : 6))),
          floorIndex: fi,
          floorLabel,
          boundarySource: 'polyline',
          minWidthM: Math.min(bayW, northH),
        });
        doors.push({
          id: `f${fi}-d${dId++}`,
          position: { x: cx, y: corrY2 },
          widthM: params.typology === 'mall' || params.typology === 'school' ? 1.2 : 0.95,
          rotationDeg: 180,
          layer: 'A-DOOR',
          blockName: 'DOOR_INT',
          isExit: false,
          isLocked: false,
          widthSource: 'block-name',
        });
        windows.push({
          id: `f${fi}-win${winId++}`,
          position: { x: cx, y: bldgD },
          widthM: Math.min(2.4, bayW * 0.45),
          rotationDeg: 0,
          layer: 'A-WINDOW',
        });
      } else {
        // Primary Stair A (West/North)
        const northH = Number((bldgD - corrY2).toFixed(2));
        stairs.push({
          id: `f${fi}-st1`,
          polygon: rectPoly(x0 + 0.3, corrY2 + 0.3, Math.min(3.4, bayW - 0.6), Math.max(2.4, northH - 0.6)),
          centroid: { x: cx, y: corrY2 + northH / 2 },
          label: 'Primary Stair A (BNBC 1.5m)',
          clearWidthM: 1.5,
          headroomM: 2.3,
          handrailHeightM: 0.95,
          riserMm: 150,
          treadMm: 300,
          stated: { width: true, headroom: true, handrail: true, step: true },
        });
        rooms.push({
          id: `f${fi}-r${rId++}`,
          originalLabel: 'Primary Stair A',
          taxonomy: 'stair',
          confidence: 0.99,
          mappingSource: 'manual',
          mappingReason: 'RAJUK primary vertical core',
          polygon: rectPoly(x0, corrY2, bayW, northH),
          centroid: { x: cx, y: corrY2 + northH / 2 },
          areaSqM: Number((bayW * northH).toFixed(1)),
          occupantLoad: 0,
          floorIndex: fi,
          floorLabel,
          boundarySource: 'polyline',
          minWidthM: Math.min(bayW, northH),
        });
        doors.push({
          id: `f${fi}-d${dId++}`,
          position: { x: cx, y: corrY2 },
          widthM: 1.35,
          rotationDeg: 180,
          layer: 'A-DOOR-EXIT',
          blockName: 'STAIR_CORE_DOOR',
          isExit: true,
          isLocked: false,
          exitSource: 'block-name',
          widthSource: 'block-name',
        });
      }
    }

    // Ground floor exterior main & rear exits
    if (fi === 0) {
      doors.push(
        {
          id: `f${fi}-exit-west`,
          position: { x: 0, y: (corrY1 + corrY2) / 2 },
          widthM: params.typology === 'mall' ? 2.4 : 1.8,
          rotationDeg: 90,
          layer: 'A-DOOR-EXIT',
          blockName: 'MAIN_EXIT_ENTRANCE',
          isExit: true,
          isLocked: false,
          onExterior: true,
          exitSource: 'exterior-wall',
          widthSource: 'block-name',
        },
        {
          id: `f${fi}-exit-east`,
          position: { x: bldgW, y: (corrY1 + corrY2) / 2 },
          widthM: params.typology === 'mall' ? 2.0 : 1.5,
          rotationDeg: 90,
          layer: 'A-DOOR-EXIT',
          blockName: 'REAR_FIRE_EXIT',
          isExit: true,
          isLocked: false,
          onExterior: true,
          exitSource: 'exterior-wall',
          widthSource: 'block-name',
        }
      );
    }

    // Overall CAD dimensions
    dimensions.push(
      {
        id: `f${fi}-dim-w`,
        start: { x: 0, y: -1.0 },
        end: { x: bldgW, y: -1.0 },
        measuredValueM: bldgW,
        overrideText: null,
        parsedOverrideM: null,
        isStaleOverride: false,
        layer: 'A-DIMS',
      },
      {
        id: `f${fi}-dim-d`,
        start: { x: -1.0, y: 0 },
        end: { x: -1.0, y: bldgD },
        measuredValueM: bldgD,
        overrideText: null,
        parsedOverrideM: null,
        isStaleOverride: false,
        layer: 'A-DIMS',
      }
    );

    floors.push({
      id: `parametric-${params.typology}-f${fi}`,
      name: titleMap[params.typology],
      subtitle: `${sector.name} · ${plotKatha.toFixed(1)} Katha · ${params.floors}F · ${bayX}×${bayY} Structural Grid`,
      sourceFileName: `${params.typology}_${sector.sectorId}_${floorLabel}.dxf`,
      occupancyClass: occMap[params.typology],
      units: 'meters',
      floorIndex: fi,
      floorLabel,
      floorName,
      bounds: {
        minX: 0,
        minY: 0,
        maxX: bldgW,
        maxY: bldgD,
        widthM: bldgW,
        heightM: bldgD,
      },
      layersFound: ['A-WALL-EXT', 'A-WALL-INT', 'A-DOOR', 'A-DOOR-EXIT', 'A-WINDOW', 'A-STAIR', 'A-DIMS'],
      conventions: DEFAULT_CONVENTIONS,
      walls,
      doors,
      windows,
      stairs,
      dimensions,
      rooms,
      unmappedTexts: [],
      parseNotes: [`Parametrically generated via RAJUK Uttara ${params.typology.toUpperCase()} policy.`],
      exitDetection: 'block-name',
    });
  }

  const siteContext: SiteContext = {
    plotAreaSqM: Number(plotAreaSqM.toFixed(1)),
    abuttingRoadWidthM: Number((params.roadWidthFt * FT_TO_M).toFixed(1)),
    frontSetbackM: sbFront,
    rearSetbackM: sbRear,
    sideSetbackM: sbSide,
    sprinklered: params.typology === 'mall' || params.typology === 'market' || params.floors >= 7,
    zoneLabel: `${sector.name} — RAJUK DAP 2022–2035`,
    declared: true,
  };

  return {
    id: `rajuk-${params.typology}-${Date.now().toString(36)}`,
    name: titleMap[params.typology],
    subtitle: `${sector.name} · ${plotKatha.toFixed(1)} Katha · ${params.floors} Storeys · RAJUK Uttara Policy`,
    occupancyClass: occMap[params.typology],
    storyHeightM: params.storyHeightM,
    siteContext,
    geoPlacement: {
      lat: sector.lat,
      lng: sector.lng,
      rotationDeg: 0,
      scaleFactor: 1,
      sectorLabel: sector.name,
      district: 'Dhaka',
      plotLabel: `${plotKatha.toFixed(1)} Katha Plot`,
    },
    floors,
  };
}
