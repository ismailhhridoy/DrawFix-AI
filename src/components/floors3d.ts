/** Floor looks shared by the 3D views: pastel room tint and one-metre textures drawn in code (no image files). */
import * as THREE from 'three';
import type { RoomTaxonomy } from '../types/plan';

/** Pastel version of the room colour, so a floor texture still shows through it. */
export function soften(hex: number) {
  return new THREE.Color(hex).lerp(new THREE.Color(0xffffff), 0.55).getHex();
}

export type FloorKind = 'wood' | 'tile' | 'concrete';
export const FLOOR_KIND: Record<RoomTaxonomy, FloorKind> = {
  workfloor: 'concrete',
  cabin: 'wood',
  bedroom: 'wood',
  habitable: 'wood',
  corridor: 'tile',
  lobby: 'tile',
  stair: 'concrete',
  exit: 'concrete',
  utility: 'tile',
};

/** One-metre floor textures drawn in code (no image files): planks, tiles, concrete. */
function makeFloorTexture(kind: FloorKind): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  let seed = kind === 'wood' ? 7 : kind === 'tile' ? 13 : 29;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  if (kind === 'wood') {
    for (let i = 0; i < 5; i++) {
      const v = 200 + Math.floor(rnd() * 28);
      ctx.fillStyle = `rgb(${v},${v - 24},${v - 62})`;
      ctx.fillRect(0, (i * size) / 5, size, size / 5);
      ctx.strokeStyle = 'rgba(90,60,30,0.35)';
      ctx.lineWidth = 2;
      ctx.strokeRect(0, (i * size) / 5, size, size / 5);
      for (let k = 0; k < 6; k++) {
        ctx.strokeStyle = 'rgba(120,80,40,0.12)';
        ctx.beginPath();
        const y = (i * size) / 5 + rnd() * (size / 5);
        ctx.moveTo(0, y);
        ctx.lineTo(size, y + (rnd() - 0.5) * 4);
        ctx.stroke();
      }
    }
  } else if (kind === 'tile') {
    ctx.fillStyle = '#e7eaee';
    ctx.fillRect(0, 0, size, size);
    ctx.strokeStyle = 'rgba(100,116,139,0.55)';
    ctx.lineWidth = 3;
    for (let i = 0; i <= 2; i++) {
      ctx.beginPath();
      ctx.moveTo((i * size) / 2, 0);
      ctx.lineTo((i * size) / 2, size);
      ctx.moveTo(0, (i * size) / 2);
      ctx.lineTo(size, (i * size) / 2);
      ctx.stroke();
    }
  } else {
    ctx.fillStyle = '#d5d9de';
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 900; i++) {
      const v = 190 + Math.floor(rnd() * 50);
      ctx.fillStyle = `rgba(${v},${v},${v + 4},0.35)`;
      ctx.fillRect(rnd() * size, rnd() * size, 2, 2);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}


const cache: Partial<Record<FloorKind, THREE.CanvasTexture>> = {};
/** One shared texture per floor kind. */
export function floorTexture(taxonomy: RoomTaxonomy): THREE.CanvasTexture {
  const kind = FLOOR_KIND[taxonomy] ?? 'concrete';
  return (cache[kind] ??= makeFloorTexture(kind));
}
