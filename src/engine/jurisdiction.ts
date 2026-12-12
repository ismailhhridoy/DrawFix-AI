/**
 * Bangladesh divisions and the office that approves a building plan there.
 * The national code (BNBC 2020) is the rule set everywhere. Local amendments are listed per division only when they are
 * actually loaded; today none are, and the report says so instead of implying otherwise.
 */
import { useEffect } from 'react';
import { usePersist } from '../ai/persist';

export type DivisionId = 'dhaka' | 'chattogram' | 'rajshahi' | 'khulna' | 'barishal' | 'sylhet' | 'rangpur' | 'mymensingh';

export interface Division {
  id: DivisionId;
  en: string;
  bn: string;
  /** The body that approves building plans in the division's main city. */
  office: string;
  officeBn: string;
  /** Local amendments loaded into the rule engine for this division. */
  localAmendments: string[];
}

const CITY_DESK = 'City Corporation building desk';
const CITY_DESK_BN = 'সিটি কর্পোরেশনের ভবন শাখা';

export const DIVISIONS: Division[] = [
  { id: 'dhaka', en: 'Dhaka', bn: 'ঢাকা', office: 'RAJUK', officeBn: 'রাজউক', localAmendments: [] },
  { id: 'chattogram', en: 'Chattogram', bn: 'চট্টগ্রাম', office: 'CDA', officeBn: 'সিডিএ', localAmendments: [] },
  { id: 'rajshahi', en: 'Rajshahi', bn: 'রাজশাহী', office: 'RDA', officeBn: 'আরডিএ', localAmendments: [] },
  { id: 'khulna', en: 'Khulna', bn: 'খুলনা', office: 'KDA', officeBn: 'কেডিএ', localAmendments: [] },
  { id: 'barishal', en: 'Barishal', bn: 'বরিশাল', office: CITY_DESK, officeBn: CITY_DESK_BN, localAmendments: [] },
  { id: 'sylhet', en: 'Sylhet', bn: 'সিলেট', office: CITY_DESK, officeBn: CITY_DESK_BN, localAmendments: [] },
  { id: 'rangpur', en: 'Rangpur', bn: 'রংপুর', office: CITY_DESK, officeBn: CITY_DESK_BN, localAmendments: [] },
  { id: 'mymensingh', en: 'Mymensingh', bn: 'ময়মনসিংহ', office: CITY_DESK, officeBn: CITY_DESK_BN, localAmendments: [] },
];

export const RULE_SET = 'BNBC 2020';
const KEY = 'drawfix.division';

export function divisionById(id: string | null | undefined): Division {
  return DIVISIONS.find((d) => d.id === id) ?? DIVISIONS[0];
}

function stored(): DivisionId {
  try {
    return divisionById(typeof localStorage === 'undefined' ? null : localStorage.getItem(KEY)).id;
  } catch {
    return 'dhaka';
  }
}

/** The chosen division, shared by every screen and kept in this browser. */
export function useDivision(): [Division, (id: DivisionId) => void] {
  const [id, setId] = usePersist<DivisionId>('division', stored());
  useEffect(() => {
    try {
      localStorage.setItem(KEY, id);
    } catch {
      /* private mode: the choice just lasts for this visit */
    }
  }, [id]);
  return [divisionById(id), setId];
}
