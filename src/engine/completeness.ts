/**
 * Completeness check: does the submission contain what the rule checks need?
 * Runs before the audit, so the applicant can fix the drawing instead of getting a partial review.
 */
import type { BuildingProject } from '../types/plan';

export type CompletenessId =
  | 'walls'
  | 'rooms'
  | 'roomNames'
  | 'doors'
  | 'exits'
  | 'stairs'
  | 'windows'
  | 'dimensions'
  | 'site';

export interface CompletenessItem {
  id: CompletenessId;
  ok: boolean;
  /** Floors where the item is missing. Empty for building-wide items. */
  floors: string[];
}

export function checkCompleteness(project: BuildingProject): CompletenessItem[] {
  const label = (i: number) => project.floors[i].floorLabel || (i === 0 ? 'GF' : `L${i + 1}`);
  const perFloor = (id: CompletenessId, has: (f: BuildingProject['floors'][number]) => boolean) => {
    const floors = project.floors.flatMap((f, i) => (has(f) ? [] : [label(i)]));
    return { id, ok: floors.length === 0, floors };
  };

  const items: CompletenessItem[] = [
    perFloor('walls', (f) => f.walls.length > 0),
    perFloor('rooms', (f) => f.rooms.length > 0),
    perFloor('roomNames', (f) => f.rooms.every((r) => !/^UNLABELLED/i.test(r.originalLabel))),
    perFloor('doors', (f) => f.doors.length > 0),
  ];
  // A way out is needed on the ground floor; upper floors leave by stair.
  const ground = project.floors[0];
  const hasExit = Boolean(ground?.doors.some((d) => d.isExit));
  items.push({ id: 'exits', ok: hasExit, floors: hasExit || !ground ? [] : [label(0)] });
  if (project.floors.length > 1) items.push(perFloor('stairs', (f) => f.stairs.length > 0));
  items.push(
    perFloor('windows', (f) => f.windows.length > 0),
    perFloor('dimensions', (f) => f.dimensions.length > 0),
    { id: 'site', ok: Boolean(project.siteContext?.declared), floors: [] }
  );
  return items;
}
