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

export function PlanPreview3D({
  floors,
  activeIndex,
  storyHeightM,
  selectedRoomId,
  heightClass = 'h-[360px]',
}: {
  floors: ParsedFloorPlan[];
  activeIndex: number;
  storyHeightM: number;
  selectedRoomId: string | null;
  heightClass?: string;
}) {
  const { t } = useLang();
  const mount = useRef<HTMLDivElement>(null);
  const roomMeshes = useRef<Map<string, THREE.Mesh>>(new Map());
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const el = mount.current;
    if (!el) return;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true });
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
    scene.background = new THREE.Color(0xf1f5f9);
    scene.add(new THREE.AmbientLight(0xffffff, 1.1));
    const sun = new THREE.DirectionalLight(0xffffff, 1.4);
    sun.position.set(-20, 40, 25);
    scene.add(sun);

    // All floors share the centre of the first one, so they line up when stacked.
    const base = floors[0].bounds;
    const cx = base.minX + base.widthM / 2;
    const cy = base.minY + base.heightM / 2;
    const pos = (x: number, y: number) => new THREE.Vector3(x - cx, 0, -(y - cy));
    const extentW = Math.max(...floors.map((f) => f.bounds.widthM));
    const extentH = Math.max(...floors.map((f) => f.bounds.heightM));

    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(extentW + 6, extentH + 6),
      new THREE.MeshStandardMaterial({ color: 0xffffff })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.05;
    scene.add(ground);

    roomMeshes.current.clear();
    const unitBox = new THREE.BoxGeometry(1, 1, 1);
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
      scene.add(slab);

      for (const room of plan.rooms) {
        if (room.polygon.length < 3) continue;
        const shape = new THREE.Shape(room.polygon.map((p) => new THREE.Vector2(p.x - cx, p.y - cy)));
        const color = ROOM_COLOR[room.taxonomy] ?? 0xe2e8f0;
        const mesh = new THREE.Mesh(
          new THREE.ShapeGeometry(shape),
          new THREE.MeshStandardMaterial({ color, side: THREE.DoubleSide, transparent: !active, opacity: active ? 1 : 0.6 })
        );
        mesh.rotation.x = -Math.PI / 2;
        mesh.position.y = y0 + 0.02;
        mesh.userData.base = color;
        if (active) roomMeshes.current.set(room.id, mesh);
        scene.add(mesh);
      }

      // One instanced mesh per floor keeps big drawings fast.
      const walls = new THREE.InstancedMesh(
        unitBox,
        new THREE.MeshStandardMaterial({ color: 0x64748b, transparent: !active, opacity: active ? 1 : 0.3 }),
        Math.max(1, plan.walls.length)
      );
      plan.walls.forEach((wall, i) => {
        const a = pos(wall.start.x, wall.start.y);
        const b = pos(wall.end.x, wall.end.y);
        const len = Math.max(0.05, a.distanceTo(b));
        const thick = Math.min(0.4, Math.max(0.1, wall.thickness || 0.2));
        m.compose(
          new THREE.Vector3((a.x + b.x) / 2, y0 + storyHeightM / 2, (a.z + b.z) / 2),
          new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.atan2(-(b.z - a.z), b.x - a.x)),
          new THREE.Vector3(len, storyHeightM, thick)
        );
        walls.setMatrixAt(i, m);
      });
      walls.count = plan.walls.length;
      walls.instanceMatrix.needsUpdate = true;
      scene.add(walls);

      for (const door of plan.doors) {
        const p = pos(door.position.x, door.position.y);
        const box = new THREE.Mesh(
          new THREE.BoxGeometry(Math.max(0.6, door.widthM), 2.1, 0.35),
          new THREE.MeshStandardMaterial({
            color: door.isExit ? 0x16a34a : door.isLocked ? 0xdc2626 : 0xf59e0b,
            transparent: !active,
            opacity: active ? 1 : 0.4,
          })
        );
        box.position.set(p.x, y0 + 1.05, p.z);
        box.rotation.y = (door.rotationDeg * Math.PI) / 180;
        scene.add(box);
      }
    });

    const totalH = floors.length * storyHeightM;
    const size = Math.max(extentW, extentH, totalH, 8);
    const camera = new THREE.PerspectiveCamera(45, w() / h(), 0.1, size * 20);
    camera.position.set(size * 0.45, size * 0.6 + totalH * 0.3, size * 0.65);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, totalH / 3, 0);
    controls.enableDamping = true;
    controls.autoRotate = true;
    controls.autoRotateSpeed = 0.8;
    controls.maxPolarAngle = Math.PI / 2.05;
    // Stop spinning as soon as the person takes over.
    controls.addEventListener('start', () => { controls.autoRotate = false; });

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
  }, [floors, activeIndex, storyHeightM, t]);

  // Highlight the room chosen in the table or on the 2D plan.
  useEffect(() => {
    roomMeshes.current.forEach((mesh, id) => {
      (mesh.material as THREE.MeshStandardMaterial).color.setHex(id === selectedRoomId ? SELECTED : (mesh.userData.base as number));
    });
  }, [selectedRoomId, floors, activeIndex]);

  return (
    <div className="relative">
      <div ref={mount} className={`w-full ${heightClass} rounded-xl overflow-hidden border border-slate-200 bg-slate-100`} />
      {error && <p role="status" className="absolute inset-0 flex items-center justify-center p-4 text-xs text-slate-600 text-center">{error}</p>}
      <p className="text-[11px] text-slate-500 px-1 pt-1.5">{t('preview3d.hint')}</p>
    </div>
  );
}
