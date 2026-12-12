/**
 * 3D view of the whole building for the Review step: every floor stacked, with walls, room floors and doors.
 * The floor chosen in the tabs is solid; the others are see-through. No findings or escape routes here
 * (those are in the 3D step). Drag to turn, scroll to zoom.
 */
import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { useLang } from '../i18n';
import type { ParsedFloorPlan, RoomTaxonomy } from '../types/plan';
import { buildFurniture } from './furniture3d';
import { floorTexture, soften } from './floors3d';

const ROOM_COLOR: Record<RoomTaxonomy, number> = {
  workfloor: 0xbfdbfe,
  cabin: 0xddd6fe,
  bedroom: 0xfbcfe8,
  habitable: 0xfde68a,
  corridor: 0xe2e8f0,
  lobby: 0xbbf7d0,
  stair: 0xfdba74,
  exit: 0x86efac,
  utility: 0xcbd5e1,
};
const SELECTED = 0x2563eb;

function makeLabel(text: string, bg = 'rgba(15,23,42,0.82)'): THREE.Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.font = '600 44px sans-serif';
  const w = Math.min(500, ctx.measureText(text).width + 40);
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.roundRect((512 - w) / 2, 28, w, 72, 16);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 256, 65, 480);
  const tex = new THREE.CanvasTexture(canvas);
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true }));
  sprite.scale.set(3.2, 0.8, 1);
  sprite.renderOrder = 10;
  return sprite;
}

export function PlanPreview3D({
  floors,
  activeIndex,
  storyHeightM,
  selectedRoomId,
  heightClass = 'h-[360px]',
  changedIds,
  changedColor = 0x2563eb,
  changedLabels,
  fileName = 'drawfix-3d',
  autoRotate = true,
  hint,
  hideFurniture = false,
  bare = false,
}: {
  floors: ParsedFloorPlan[];
  activeIndex: number;
  storyHeightM: number;
  selectedRoomId: string | null;
  heightClass?: string;
  /** Doors and walls a fix changed. Shown in blue. */
  changedIds?: Set<string>;
  changedColor?: number;
  /** Short text over a changed door, by door id (chosen floor only). */
  changedLabels?: Map<string, string>;
  autoRotate?: boolean;
  hint?: string;
  /** Leave out the illustrative furniture. */
  hideFurniture?: boolean;
  /** Only the 3D view: no hint line and no save button. */
  bare?: boolean;
  /** Name of the saved picture, without .png. */
  fileName?: string;
}) {
  const { t } = useLang();
  const mount = useRef<HTMLDivElement>(null);
  const snapshot = useRef<(() => string) | null>(null);
  const roomMeshes = useRef<Map<string, THREE.Mesh>>(new Map());
  const [error, setError] = useState<string | null>(null);
  const [hasFurniture, setHasFurniture] = useState(false);

  useEffect(() => {
    const el = mount.current;
    if (!el) return;
    let renderer: THREE.WebGLRenderer;
    try {
      // preserveDrawingBuffer lets "Save 3D picture" read the canvas.
      renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    } catch {
      setError(t('preview3d.noWebgl'));
      return;
    }
    setError(null);
    const w = () => el.clientWidth || 400;
    const h = () => el.clientHeight || 360;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(w(), h());
    el.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xdde7f1);
    scene.add(new THREE.HemisphereLight(0xeaf2ff, 0xb9b3a6, 0.95));
    scene.add(new THREE.AmbientLight(0xffffff, 0.35));
    const sun = new THREE.DirectionalLight(0xfff4e0, 1.7);
    sun.castShadow = true;
    scene.add(sun);
    let furnitureCount = 0;

    // All floors share the centre of the first one, so they line up when stacked.
    const base = floors[0].bounds;
    const cx = base.minX + base.widthM / 2;
    const cy = base.minY + base.heightM / 2;
    const pos = (x: number, y: number) => new THREE.Vector3(x - cx, 0, -(y - cy));
    const extentW = Math.max(...floors.map((f) => f.bounds.widthM));
    const extentH = Math.max(...floors.map((f) => f.bounds.heightM));

    // Sun and its shadow cover the whole building.
    const reach = Math.max(extentW, extentH) * 0.9 + 4;
    sun.position.set(-reach * 0.8, reach * 1.6 + floors.length * storyHeightM, reach * 0.9);
    sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 1, far: reach * 6 + floors.length * storyHeightM * 2 });
    sun.shadow.camera.updateProjectionMatrix();
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.03;

    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(extentW + 30, extentH + 30),
      new THREE.MeshStandardMaterial({ color: 0xcfd8cf, roughness: 1 })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.05;
    ground.receiveShadow = true;
    scene.add(ground);

    roomMeshes.current.clear();
    const unitBox = new THREE.BoxGeometry(1, 1, 1);
    // One floor: cut the walls at 1.5 m so every room can be seen from above. Several floors: full height.
    const wallH = floors.length === 1 ? Math.min(1.5, storyHeightM) : storyHeightM;
    const m = new THREE.Matrix4();
    floors.forEach((plan, fi) => {
      const y0 = fi * storyHeightM;
      const active = fi === activeIndex;

      const slab = new THREE.Mesh(
        new THREE.BoxGeometry(plan.bounds.widthM + 0.6, 0.18, plan.bounds.heightM + 0.6),
        new THREE.MeshStandardMaterial({ color: 0xe2e8f0, transparent: !active, opacity: active ? 1 : 0.55 })
      );
      const c = pos(plan.bounds.minX + plan.bounds.widthM / 2, plan.bounds.minY + plan.bounds.heightM / 2);
      slab.position.set(c.x, y0 - 0.09, c.z);
      slab.castShadow = true;
      slab.receiveShadow = true;
      scene.add(slab);

      for (const room of plan.rooms) {
        if (room.polygon.length < 3) continue;
        const shape = new THREE.Shape(room.polygon.map((p) => new THREE.Vector2(p.x - cx, p.y - cy)));
        const color = soften(ROOM_COLOR[room.taxonomy] ?? 0xe2e8f0);
        const map = floorTexture(room.taxonomy);
        const mesh = new THREE.Mesh(
          new THREE.ShapeGeometry(shape),
          new THREE.MeshStandardMaterial({ color, map, roughness: 0.8, side: THREE.DoubleSide, transparent: !active, opacity: active ? 1 : 0.6 })
        );
        mesh.receiveShadow = true;
        mesh.rotation.x = -Math.PI / 2;
        mesh.position.y = y0 + 0.02;
        mesh.userData.base = color;
        if (active) roomMeshes.current.set(room.id, mesh);
        scene.add(mesh);

        // Room name floating over its centre. Only on the chosen floor, and only when the room has a name.
        const name = (room.originalLabel || '').split(/\\P|\n/)[0].replace(/\s+\d+['’]?-?\d*["”']*\s*[xX×].*$/, '').replace(/\s+/g, ' ').trim();
        if (active && name && room.areaSqM > 2) {
          const sprite = makeLabel(name);
          const sw = Math.max(3.2, Math.max(extentW, extentH) * 0.1);
          sprite.scale.set(sw, sw / 4, 1);
          const c = pos(room.centroid.x, room.centroid.y);
          sprite.position.set(c.x, y0 + wallH + 0.4, c.z);
          scene.add(sprite);
        }
      }

      // One instanced mesh per floor keeps big drawings fast.
      const walls = new THREE.InstancedMesh(
        unitBox,
        new THREE.MeshStandardMaterial({ color: 0xf2f0eb, roughness: 0.9, transparent: !active, opacity: active ? 1 : 0.3 }),
        Math.max(1, plan.walls.length)
      );
      plan.walls.forEach((wall, i) => {
        const a = pos(wall.start.x, wall.start.y);
        const b = pos(wall.end.x, wall.end.y);
        const len = Math.max(0.05, a.distanceTo(b));
        const thick = Math.min(0.4, Math.max(0.1, wall.thickness || 0.2));
        m.compose(
          new THREE.Vector3((a.x + b.x) / 2, y0 + wallH / 2, (a.z + b.z) / 2),
          new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.atan2(-(b.z - a.z), b.x - a.x)),
          new THREE.Vector3(len, wallH, thick)
        );
        walls.setMatrixAt(i, m);
      });
      if (changedIds) {
        const normal = new THREE.Color(0xf2f0eb);
        const changed = new THREE.Color(changedColor);
        plan.walls.forEach((wall, i) => walls.setColorAt(i, changedIds.has(wall.id) ? changed : normal));
        if (walls.instanceColor) walls.instanceColor.needsUpdate = true;
      }
      walls.castShadow = true;
      walls.receiveShadow = true;
      walls.count = plan.walls.length;
      walls.instanceMatrix.needsUpdate = true;
      scene.add(walls);

      if (active && !hideFurniture) {
        const f = buildFurniture(plan, pos, y0);
        furnitureCount += f.count;
        scene.add(f.group);
      }

      for (const door of plan.doors) {
        const p = pos(door.position.x, door.position.y);
        const dh = Math.min(2.1, wallH);
        const dw = Math.max(0.6, door.widthM);
        const leafColor = changedIds?.has(door.id) ? changedColor : door.isExit ? 0x16a34a : door.isLocked ? 0xdc2626 : 0xc08a4a;
        const alpha = { transparent: !active, opacity: active ? 1 : 0.4 };
        const leafMat = new THREE.MeshStandardMaterial({ color: leafColor, roughness: 0.6, ...alpha });
        const frameMat = new THREE.MeshStandardMaterial({ color: 0x3b2a1a, roughness: 0.7, ...alpha });
        const door3 = new THREE.Group();
        const part = (w: number, h: number, d: number, x: number, y: number, mat: THREE.Material) => {
          const mesh = new THREE.Mesh(unitBox, mat);
          mesh.scale.set(w, h, d);
          mesh.position.set(x, y, 0);
          mesh.castShadow = true;
          door3.add(mesh);
        };
        part(dw - 0.12, dh - 0.08, 0.1, 0, dh / 2 - 0.04, leafMat); // the door leaf
        part(0.07, dh, 0.38, -dw / 2 + 0.035, dh / 2, frameMat); // frame, left
        part(0.07, dh, 0.38, dw / 2 - 0.035, dh / 2, frameMat); // frame, right
        part(dw, 0.07, 0.38, 0, dh - 0.035, frameMat); // frame, top
        part(0.05, 0.05, 0.16, dw / 2 - 0.22, dh * 0.45, frameMat); // handle
        door3.position.set(p.x, y0, p.z);
        door3.rotation.y = (door.rotationDeg * Math.PI) / 180;
        if (changedIds?.has(door.id)) {
          // A tall glowing marker, so a changed door is easy to find in the whole building.
          const pillar = new THREE.Mesh(
            new THREE.CylinderGeometry(0.3, 0.3, storyHeightM * 0.95, 16),
            new THREE.MeshBasicMaterial({ color: changedColor, transparent: true, opacity: 0.55, depthWrite: false })
          );
          pillar.position.set(p.x, y0 + storyHeightM * 0.475, p.z);
          scene.add(pillar);
          const text = active ? changedLabels?.get(door.id) : undefined;
          if (text) {
            const tag = makeLabel(text, '#' + changedColor.toString(16).padStart(6, '0'));
            tag.position.set(p.x, y0 + wallH + Math.max(1.3, Math.max(extentW, extentH) * 0.06), p.z);
            const tw = Math.max(5, Math.max(extentW, extentH) * 0.24);
            tag.scale.set(tw, tw / 4, 1);
            scene.add(tag);
          }
        }
        scene.add(door3);
      }
    });
    setHasFurniture(furnitureCount > 0);

    const totalH = floors.length * storyHeightM;
    const size = Math.max(extentW, extentH, totalH, 8) * (floors.length === 1 ? 0.95 : 1.15);
    const camera = new THREE.PerspectiveCamera(45, w() / h(), 0.1, size * 20);
    camera.position.set(size * 0.35, size * 0.95 + totalH * 0.3, size * 0.7);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, totalH / 3, 0);
    controls.enableDamping = true;
    controls.autoRotate = autoRotate;
    controls.autoRotateSpeed = 0.8;
    controls.maxPolarAngle = Math.PI / 2.05;
    // Stop spinning as soon as the person takes over.
    controls.addEventListener('start', () => { controls.autoRotate = false; });

    snapshot.current = () => {
      renderer.render(scene, camera);
      return renderer.domElement.toDataURL('image/png');
    };

    let raf = 0;
    const loop = () => {
      controls.update();
      renderer.render(scene, camera);
      raf = requestAnimationFrame(loop);
    };
    loop();
    const resize = new ResizeObserver(() => {
      renderer.setSize(w(), h());
      camera.aspect = w() / h();
      camera.updateProjectionMatrix();
    });
    resize.observe(el);

    return () => {
      cancelAnimationFrame(raf);
      resize.disconnect();
      controls.dispose();
      scene.traverse((o) => {
        const mesh = o as THREE.Mesh;
        mesh.geometry?.dispose?.();
        const mat = mesh.material as THREE.Material | THREE.Material[] | undefined;
        if (Array.isArray(mat)) mat.forEach((x) => x.dispose());
        else mat?.dispose?.();
      });
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, [floors, activeIndex, storyHeightM, changedIds, changedColor, changedLabels, autoRotate, hideFurniture, t]);

  // Highlight the room chosen in the table or on the 2D plan.
  useEffect(() => {
    roomMeshes.current.forEach((mesh, id) => {
      (mesh.material as THREE.MeshStandardMaterial).color.setHex(id === selectedRoomId ? SELECTED : (mesh.userData.base as number));
    });
  }, [selectedRoomId, floors, activeIndex]);

  return (
    <div className="relative">
      <div ref={mount} className={`w-full ${heightClass} ${bare ? '' : 'rounded-xl border border-slate-200'} overflow-hidden bg-slate-100`} />
      {error && <p role="status" className="absolute inset-0 flex items-center justify-center p-4 text-xs text-slate-600 text-center">{error}</p>}
      {!bare && (
      <div className="flex items-start justify-between gap-3 px-1 pt-1.5">
        <p className="text-[11px] text-slate-500">{hint ?? t('preview3d.hint')}{hasFurniture ? ` ${t('preview3d.furniture')}` : ''}</p>
        <button
          type="button"
          onClick={() => {
            const url = snapshot.current?.();
            if (!url) return;
            const a = document.createElement('a');
            a.href = url;
            a.download = `${fileName}.png`;
            a.click();
          }}
          className="shrink-0 text-[11px] font-semibold text-[#2563EB] hover:underline cursor-pointer whitespace-nowrap"
        >
          {t('preview3d.save')}
        </button>
      </div>
      )}
    </div>
  );
}
