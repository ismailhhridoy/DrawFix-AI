import { describe, expect, it } from 'vitest';
import { heuristicRoomTaxonomy } from '../src/engine/dxfParser';

// Labels copied from a third-party house plan that the parser read as offices.
describe('house plan labels', () => {
  it.each([
    [`LIVING HALL 12'-0"X15'-0"`, 'habitable'],
    [`KIT./DING. 15'-10"X9'-0"`, 'habitable'],
    [`KIT./OTTA`, 'habitable'],
    [`STUDY ROOM 9'-0"X11'-3"`, 'habitable'],
    [`BED ROOM 10'-0"X11'-3"`, 'bedroom'],
    [`W.C. 3'-0"X4'-0"`, 'utility'],
    [`W.B.`, 'utility'],
    [`VARANDA 4'-11"X3'-6"`, 'utility'],
    [`OPEN DUCK 6'-0"X14'-7"`, 'utility'],
    [`TOILET 3'-9"X7'-4"`, 'utility'],
    [`UP`, 'stair'],
  ])('%s is %s', (label, expected) => {
    expect(heuristicRoomTaxonomy(label).taxonomy).toBe(expected);
  });
});
