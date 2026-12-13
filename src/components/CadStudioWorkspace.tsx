import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import {
  AppWindow,
  Box,
  Building2,
  CheckCircle2,
  Columns2,
  DoorOpen,
  Download,
  Eraser,
  FileCheck2,
  GitBranch,
  GraduationCap,
  Grid3X3,
  Layers,
  LayoutGrid,
  MapPin,
  MousePointer,
  Pencil,
  Plus,
  Ruler,
  ShoppingBag,
  Sliders,
  Square,
  Store,
  Terminal,
  Undo2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  evaluateRajukUttaraPolicy,
  generateParametricBuilding,
  KATHA_TO_SQM,
  UTTARA_SECTORS,
  type ParametricDesignParams,
  type RajukBuildingTypology,
} from '../engine/rajukUttaraPolicy';
import type {
  BuildingProject,
  DoorEntity,
  ParsedFloorPlan,
  Point2D,
  StairEntity,
  WallSegment,
  WindowEntity,
} from '../types/plan';

interface CadStudioWorkspaceProps {
  project: BuildingProject | null;
  onUpdateProject: (project: BuildingProject) => void;
  onSendToMap: (project: BuildingProject) => void;
  onSendToAudit: (project: BuildingProject) => void;
}

type CadTool = 'select' | 'wall' | 'door' | 'window' | 'stair' | 'measure' | 'erase';
type ViewportLayout = 'split' | 'quad' | '2d' | '3d';
type RhinoShadingMode = 'shaded' | 'wireframe' | 'ghosted';

function snapVal(v: number, step: number, enabled: boolean): number {
  if (!enabled) return Number(v.toFixed(2));
  return Number((Math.round(v / step) * step).toFixed(2));
}

function buildDxfFromFloor(floor: ParsedFloorPlan): string {
  const lines: string[] = [
    '0', 'SECTION', '2', 'HEADER', '9', '$INSUNITS', '70', '6', '0', 'ENDSEC',
    '0', 'SECTION', '2', 'ENTITIES',
  ];
  for (const w of floor.walls) {
    lines.push(
      '0', 'LINE', '8', w.layer || 'A-WALL',
      '10', w.start.x.toFixed(3), '20', w.start.y.toFixed(3), '30', '0.0',
      '11', w.end.x.toFixed(3), '21', w.end.y.toFixed(3), '31', '0.0'
    );
  }
  for (const d of floor.doors) {
    lines.push(
      '0', 'INSERT', '8', d.layer || 'A-DOOR', '2', d.blockName || 'DOOR',
      '10', d.position.x.toFixed(3), '20', d.position.y.toFixed(3), '30', '0.0',
      '50', String(d.rotationDeg || 0)
    );
  }
  for (const r of floor.rooms) {
    lines.push(
      '0', 'TEXT', '8', 'A-ANNO-TEXT',
      '10', r.centroid.x.toFixed(3), '20', r.centroid.y.toFixed(3), '30', '0.0',
      '40', '0.35', '1', r.originalLabel
    );
  }
  lines.push('0', 'ENDSEC', '0', 'EOF');
  return lines.join('\n');
}

/** Embedded Three.js Rhino-style 3D Architectural Viewport */
function Rhino3DViewport({
  project,
  activeFloorIndex,
  shadingMode,
  showAllFloors,
}: {
  project: BuildingProject;
  activeFloorIndex: number;
  shadingMode: RhinoShadingMode;
  showAllFloors: boolean;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const width = Math.max(200, el.clientWidth);
    const height = Math.max(200, el.clientHeight);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#161B22');

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.2, 500);
    const baseFloor = project.floors[0];
    const bw = baseFloor?.bounds.widthM || 20;
    const bd = baseFloor?.bounds.heightM || 15;
    const totalH = project.floors.length * project.storyHeightM;
    const cx = bw / 2;
    const cz = bd / 2;

    camera.position.set(cx + Math.max(bw, bd) * 1.1, Math.max(14, totalH * 1.25), cz + Math.max(bw, bd) * 1.1);

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = true;
    el.innerHTML = '';
    el.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(cx, totalH * 0.35, cz);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.update();

    // Rhino-style studio lighting
    scene.add(new THREE.AmbientLight(0xdbeafe, 0.7));
    const sun = new THREE.DirectionalLight(0xffffff, 1.15);
    sun.position.set(cx + 28, totalH + 35, cz + 22);
    sun.castShadow = true;
    scene.add(sun);
    const fill = new THREE.DirectionalLight(0x93c5fd, 0.35);
    fill.position.set(cx - 25, 12, cz - 20);
    scene.add(fill);

    // Rhino CPlane Grid + RGB Axes
    const gridSize = Math.max(60, Math.ceil(Math.max(bw, bd) * 2.2));
    const grid = new THREE.GridHelper(gridSize, Math.min(60, gridSize), 0x3b82f6, 0x263042);
    grid.position.set(cx, -0.02, cz);
    scene.add(grid);
    const axes = new THREE.AxesHelper(4);
    axes.position.set(0, 0.02, 0);
    scene.add(axes);

    // Build floors
    const isWire = shadingMode === 'wireframe';
    const isGhost = shadingMode === 'ghosted';

    const extWallMat = new THREE.MeshStandardMaterial({
      color: 0xdbe4f0,
      roughness: 0.55,
      metalness: 0.08,
      wireframe: isWire,
      transparent: isGhost,
      opacity: isGhost ? 0.38 : 1,
    });
    const intWallMat = new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      roughness: 0.7,
      wireframe: isWire,
      transparent: isGhost,
      opacity: isGhost ? 0.3 : 1,
    });
    const slabMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.8,
      wireframe: isWire,
      transparent: isGhost,
      opacity: isGhost ? 0.45 : 1,
    });
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      roughness: 0.15,
      metalness: 0.2,
      transparent: true,
      opacity: isWire ? 0.8 : 0.45,
      wireframe: isWire,
    });
    const doorMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      roughness: 0.4,
      wireframe: isWire,
    });
    const exitDoorMat = new THREE.MeshStandardMaterial({
      color: 0x10b981,
      roughness: 0.35,
      wireframe: isWire,
    });
    const stairMat = new THREE.MeshStandardMaterial({
      color: 0xf97316,
      roughness: 0.6,
      wireframe: isWire,
    });

    const floorsToRender = showAllFloors
      ? project.floors
      : [project.floors[activeFloorIndex] || project.floors[0]].filter(Boolean);

    floorsToRender.forEach((fl, idx) => {
      const floorIdx = showAllFloors ? idx : activeFloorIndex;
      const yBase = floorIdx * project.storyHeightM;
      const wallH = Math.max(2.4, project.storyHeightM - 0.18);

      // Floor slab
      const slab = new THREE.Mesh(
        new THREE.BoxGeometry(fl.bounds.widthM + 0.4, 0.18, fl.bounds.heightM + 0.4),
        slabMat
      );
      slab.position.set(
        fl.bounds.minX + fl.bounds.widthM / 2,
        yBase + 0.09,
        fl.bounds.minY + fl.bounds.heightM / 2
      );
      slab.receiveShadow = true;
      scene.add(slab);

      // Walls
      for (const w of fl.walls) {
        const dx = w.end.x - w.start.x;
        const dy = w.end.y - w.start.y;
        const len = Math.hypot(dx, dy);
        if (len < 0.05) continue;
        const mesh = new THREE.Mesh(
          new THREE.BoxGeometry(len, wallH, Math.max(0.14, w.thickness || 0.2)),
          w.isExterior ? extWallMat : intWallMat
        );
        mesh.position.set((w.start.x + w.end.x) / 2, yBase + 0.18 + wallH / 2, (w.start.y + w.end.y) / 2);
        mesh.rotation.y = -Math.atan2(dy, dx);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        scene.add(mesh);
      }

      // Windows (Architectural glazing bands)
      for (const win of fl.windows) {
        const mesh = new THREE.Mesh(
          new THREE.BoxGeometry(Math.max(0.8, win.widthM), Math.min(1.5, wallH * 0.52), 0.28),
          glassMat
        );
        mesh.position.set(win.position.x, yBase + 1.45, win.position.y);
        mesh.rotation.y = -(win.rotationDeg * Math.PI) / 180;
        scene.add(mesh);
      }

      // Doors
      for (const d of fl.doors) {
        const mesh = new THREE.Mesh(
          new THREE.BoxGeometry(Math.max(0.8, d.widthM), 2.15, 0.28),
          d.isExit ? exitDoorMat : doorMat
        );
        mesh.position.set(d.position.x, yBase + 0.18 + 1.075, d.position.y);
        mesh.rotation.y = -(d.rotationDeg * Math.PI) / 180;
        scene.add(mesh);
      }

      // Stairs
      for (const st of fl.stairs) {
        const mesh = new THREE.Mesh(
          new THREE.BoxGeometry(Math.max(1.5, st.clearWidthM * 1.4), wallH * 0.82, 2.6),
          stairMat
        );
        mesh.position.set(st.centroid.x, yBase + 0.18 + wallH * 0.41, st.centroid.y);
        scene.add(mesh);
      }
    });

    // Roof parapet cap when showing all floors
    if (showAllFloors && baseFloor) {
      const roofY = project.floors.length * project.storyHeightM;
      const roof = new THREE.Mesh(
        new THREE.BoxGeometry(baseFloor.bounds.widthM + 0.5, 0.22, baseFloor.bounds.heightM + 0.5),
        slabMat
      );
      roof.position.set(
        baseFloor.bounds.minX + baseFloor.bounds.widthM / 2,
        roofY + 0.11,
        baseFloor.bounds.minY + baseFloor.bounds.heightM / 2
      );
      scene.add(roof);
    }

    let rafId = 0;
    const animate = () => {
      rafId = requestAnimationFrame(animate);
      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    const ro = new ResizeObserver(() => {
      if (!el) return;
      const w = Math.max(200, el.clientWidth);
      const h = Math.max(200, el.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    ro.observe(el);

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      controls.dispose();
      renderer.dispose();
    };
  }, [project, activeFloorIndex, shadingMode, showAllFloors]);

  return <div ref={containerRef} className="w-full h-full min-h-[340px]" />;
}

export function CadStudioWorkspace({
  project,
  onUpdateProject,
  onSendToMap,
  onSendToAudit,
}: CadStudioWorkspaceProps) {
  // Default Grasshopper parametric state
  const [ghParams, setGhParams] = useState<ParametricDesignParams>({
    typology: 'mall',
    sectorId: 'uttara-s7',
    plotWidthM: 36,
    plotDepthM: 28,
    floors: 5,
    storyHeightM: 4.0,
    bayCountX: 4,
    bayCountY: 2,
    roadWidthFt: 60,
    includeAtrium: true,
    enforceRajukSetbacks: true,
  });

  // Ensure there's always an active BuildingProject inside CAD Studio
  const activeProject = useMemo(() => {
    if (project) return project;
    return generateParametricBuilding(ghParams);
  }, [project, ghParams]);

  useEffect(() => {
    if (!project) {
      onUpdateProject(activeProject);
    }
  }, [project, activeProject, onUpdateProject]);

  const [activeFloorIdx, setActiveFloorIdx] = useState(0);
  const [tool, setTool] = useState<CadTool>('wall');
  const [layout, setLayout] = useState<ViewportLayout>('split');
  const [shadingMode, setShadingMode] = useState<RhinoShadingMode>('shaded');
  const [showGrasshopper, setShowGrasshopper] = useState(true);
  const [showAllFloors3D, setShowAllFloors3D] = useState(true);
  const [snapEnabled, setSnapEnabled] = useState(true);
  const [orthoEnabled, setOrthoEnabled] = useState(true);
  const [gridStepM, setGridStepM] = useState(0.5);
  const [zoom, setZoom] = useState(1);
  const [commandInput, setCommandInput] = useState('');
  const [commandLog, setCommandLog] = useState<string[]>([
    'Rhino/Revit/Grasshopper Studio ready. Type WALL, DOOR, WINDOW, STAIR, MALL, MARKET, SCHOOL, or ZOOM.',
  ]);
  const [cursorCoord, setCursorCoord] = useState<Point2D>({ x: 0, y: 0 });
  const [draftStart, setDraftStart] = useState<Point2D | null>(null);
  const [measureLine, setMeasureLine] = useState<{ a: Point2D; b: Point2D } | null>(null);
  const [history, setHistory] = useState<BuildingProject[]>([]);

  const safeFloorIdx = Math.min(activeFloorIdx, Math.max(0, activeProject.floors.length - 1));
  const currentFloor = activeProject.floors[safeFloorIdx];

  const pushLog = useCallback((msg: string) => {
    setCommandLog((prev) => [...prev.slice(-3), msg]);
  }, []);

  const commitProject = useCallback(
    (next: BuildingProject, note?: string) => {
      setHistory((prev) => [...prev.slice(-15), activeProject]);
      onUpdateProject(next);
      if (note) pushLog(note);
    },
    [activeProject, onUpdateProject, pushLog]
  );

  const handleUndo = () => {
    if (history.length === 0) return;
    const prev = history[history.length - 1];
    setHistory((h) => h.slice(0, -1));
    onUpdateProject(prev);
    pushLog('Undo last CAD operation.');
  };

  // Grasshopper slider update -> regenerates parametric building live
  const updateGrasshopper = <K extends keyof ParametricDesignParams>(
    key: K,
    val: ParametricDesignParams[K]
  ) => {
    const nextParams = { ...ghParams, [key]: val };
    setGhParams(nextParams);
    const nextProj = generateParametricBuilding(nextParams);
    onUpdateProject(nextProj);
    setActiveFloorIdx(0);
    pushLog(`Grasshopper updated [${key}=${String(val)}] → rebuilt ${nextProj.floors.length}F BIM.`);
  };

  const loadTypologyTemplate = (typology: RajukBuildingTypology) => {
    const presets: Record<RajukBuildingTypology, Partial<ParametricDesignParams>> = {
      mall: { typology: 'mall', sectorId: 'uttara-s7', plotWidthM: 40, plotDepthM: 32, floors: 6, storyHeightM: 4.0, bayCountX: 5, roadWidthFt: 60, includeAtrium: true },
      market: { typology: 'market', sectorId: 'uttara-s11', plotWidthM: 32, plotDepthM: 25, floors: 4, storyHeightM: 3.6, bayCountX: 4, roadWidthFt: 40, includeAtrium: false },
      school: { typology: 'school', sectorId: 'uttara-s13', plotWidthM: 36, plotDepthM: 28, floors: 5, storyHeightM: 3.4, bayCountX: 4, roadWidthFt: 40, includeAtrium: false },
      residential: { typology: 'residential', sectorId: 'uttara-s14', plotWidthM: 18, plotDepthM: 16, floors: 6, storyHeightM: 3.1, bayCountX: 3, roadWidthFt: 30, includeAtrium: false },
      mixed: { typology: 'mixed', sectorId: 'uttara-s3', plotWidthM: 28, plotDepthM: 22, floors: 7, storyHeightM: 3.4, bayCountX: 4, roadWidthFt: 60, includeAtrium: false },
    };
    const nextParams = { ...ghParams, ...presets[typology] };
    setGhParams(nextParams);
    const nextProj = generateParametricBuilding(nextParams);
    commitProject(nextProj, `Loaded RAJUK Uttara ${typology.toUpperCase()} parametric template.`);
    setActiveFloorIdx(0);
  };

  // Rhino Command Line execution
  const handleCommandSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cmd = commandInput.trim().toUpperCase();
    setCommandInput('');
    if (!cmd) return;
    if (cmd === 'WALL' || cmd === 'W' || cmd === 'LINE') {
      setTool('wall');
      pushLog('Command: WALL — Click start and end point on 2D CPlane.');
    } else if (cmd === 'DOOR' || cmd === 'D') {
      setTool('door');
      pushLog('Command: DOOR — Click on wall to place 1.2m exit/interior door.');
    } else if (cmd === 'WINDOW' || cmd === 'WIN') {
      setTool('window');
      pushLog('Command: WINDOW — Click on exterior wall to place glazing.');
    } else if (cmd === 'STAIR' || cmd === 'ST') {
      setTool('stair');
      pushLog('Command: STAIR — Click to place BNBC 1.5m stair core.');
    } else if (cmd === 'MEASURE' || cmd === 'DIST') {
      setTool('measure');
      pushLog('Command: MEASURE — Click two points to inspect metric distance.');
    } else if (cmd === 'ERASE' || cmd === 'DEL') {
      setTool('erase');
      pushLog('Command: ERASE — Click any wall/door/window to remove.');
    } else if (cmd === 'MALL') {
      loadTypologyTemplate('mall');
    } else if (cmd === 'MARKET') {
      loadTypologyTemplate('market');
    } else if (cmd === 'SCHOOL') {
      loadTypologyTemplate('school');
    } else if (cmd === 'RESIDENTIAL' || cmd === 'FLAT') {
      loadTypologyTemplate('residential');
    } else if (cmd === 'ZOOM' || cmd === 'ZE') {
      setZoom(1);
      pushLog('Command: ZOOM EXTENTS — Viewport reset to 100%.');
    } else if (cmd === 'QUAD' || cmd === '4VIEW') {
      setLayout('quad');
      pushLog('Command: 4VIEW — Switched to Rhino Quad Viewport.');
    } else if (cmd === 'GRASSHOPPER' || cmd === 'GH') {
      setShowGrasshopper((v) => !v);
      pushLog('Command: GRASSHOPPER — Toggled parametric node canvas.');
    } else {
      pushLog(`Unknown command "${cmd}". Try WALL, DOOR, WINDOW, STAIR, MALL, MARKET, SCHOOL, QUAD, GH.`);
    }
  };

  // SVG 2D Coordinate conversion
  const pad = 2.5;
  const vbW = (currentFloor?.bounds.widthM || 20) + pad * 2;
  const vbH = (currentFloor?.bounds.heightM || 15) + pad * 2;

  const toSvg = (p: Point2D) => ({
    x: p.x - (currentFloor?.bounds.minX || 0) + pad,
    y: (currentFloor?.bounds.maxY || 15) - p.y + pad,
  });

  const clientToWorld = (e: React.MouseEvent<SVGSVGElement>): Point2D => {
    const svg = e.currentTarget;
    const rect = svg.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width;
    const ny = (e.clientY - rect.top) / rect.height;
    const svgX = nx * vbW;
    const svgY = ny * vbH;
    const rawX = svgX - pad + (currentFloor?.bounds.minX || 0);
    const rawY = (currentFloor?.bounds.maxY || 15) - (svgY - pad);
    let x = snapVal(rawX, gridStepM, snapEnabled);
    let y = snapVal(rawY, gridStepM, snapEnabled);
    if (orthoEnabled && draftStart && (tool === 'wall' || tool === 'measure')) {
      if (Math.abs(x - draftStart.x) > Math.abs(y - draftStart.y)) {
        y = draftStart.y;
      } else {
        x = draftStart.x;
      }
    }
    return { x, y };
  };

  const handleCanvasClick = (e: React.MouseEvent<SVGSVGElement>) => {
    if (!currentFloor) return;
    const pt = clientToWorld(e);

    if (tool === 'wall') {
      if (!draftStart) {
        setDraftStart(pt);
        pushLog(`WALL start (${pt.x}m, ${pt.y}m) — click end point.`);
      } else {
        const len = Math.hypot(pt.x - draftStart.x, pt.y - draftStart.y);
        if (len >= 0.3) {
          const newWall: WallSegment = {
            id: `w-cad-${Date.now().toString(36)}`,
            start: draftStart,
            end: pt,
            thickness: 0.2,
            layer: 'A-WALL-INT',
            isExterior: false,
          };
          const updatedFloors = activeProject.floors.map((fl, idx) =>
            idx === safeFloorIdx ? { ...fl, walls: [...fl.walls, newWall] } : fl
          );
          commitProject({ ...activeProject, floors: updatedFloors }, `Added wall (${len.toFixed(2)} m).`);
        }
        setDraftStart(null);
      }
    } else if (tool === 'measure') {
      if (!draftStart) {
        setDraftStart(pt);
        setMeasureLine(null);
      } else {
        setMeasureLine({ a: draftStart, b: pt });
        const dist = Math.hypot(pt.x - draftStart.x, pt.y - draftStart.y);
        pushLog(`Distance = ${dist.toFixed(2)} m (${(dist * 3.28084).toFixed(1)} ft)`);
        setDraftStart(null);
      }
    } else if (tool === 'door') {
      const newDoor: DoorEntity = {
        id: `d-cad-${Date.now().toString(36)}`,
        position: pt,
        widthM: 1.2,
        rotationDeg: 0,
        layer: 'A-DOOR',
        blockName: 'CAD_DOOR_1200',
        isExit: true,
        isLocked: false,
        exitSource: 'manual',
        widthSource: 'block-name',
      };
      const updatedFloors = activeProject.floors.map((fl, idx) =>
        idx === safeFloorIdx ? { ...fl, doors: [...fl.doors, newDoor] } : fl
      );
      commitProject({ ...activeProject, floors: updatedFloors }, `Placed 1.2m exit door at (${pt.x}, ${pt.y}).`);
    } else if (tool === 'window') {
      const newWin: WindowEntity = {
        id: `win-cad-${Date.now().toString(36)}`,
        position: pt,
        widthM: 1.8,
        rotationDeg: 0,
        layer: 'A-WINDOW',
      };
      const updatedFloors = activeProject.floors.map((fl, idx) =>
        idx === safeFloorIdx ? { ...fl, windows: [...fl.windows, newWin] } : fl
      );
      commitProject({ ...activeProject, floors: updatedFloors }, `Placed 1.8m window at (${pt.x}, ${pt.y}).`);
    } else if (tool === 'stair') {
      const newStair: StairEntity = {
        id: `st-cad-${Date.now().toString(36)}`,
        polygon: [
          { x: pt.x - 1.5, y: pt.y - 1.2 },
          { x: pt.x + 1.5, y: pt.y - 1.2 },
          { x: pt.x + 1.5, y: pt.y + 1.2 },
          { x: pt.x - 1.5, y: pt.y + 1.2 },
        ],
        centroid: pt,
        label: 'Stair Core (1.5m)',
        clearWidthM: 1.5,
        headroomM: 2.3,
        handrailHeightM: 0.95,
        riserMm: 150,
        treadMm: 300,
        stated: { width: true, headroom: true, handrail: true, step: true },
      };
      const updatedFloors = activeProject.floors.map((fl, idx) =>
        idx === safeFloorIdx ? { ...fl, stairs: [...fl.stairs, newStair] } : fl
      );
      commitProject({ ...activeProject, floors: updatedFloors }, `Placed BNBC 1.5m stair core at (${pt.x}, ${pt.y}).`);
    } else if (tool === 'erase') {
      // Remove nearest wall/door/window within 1.2m
      const updatedFloors = activeProject.floors.map((fl, idx) => {
        if (idx !== safeFloorIdx) return fl;
        const doors = fl.doors.filter((d) => Math.hypot(d.position.x - pt.x, d.position.y - pt.y) > 1.0);
        const windows = fl.windows.filter((w) => Math.hypot(w.position.x - pt.x, w.position.y - pt.y) > 1.0);
        const walls = fl.walls.filter((w) => {
          const mx = (w.start.x + w.end.x) / 2;
          const my = (w.start.y + w.end.y) / 2;
          return Math.hypot(mx - pt.x, my - pt.y) > 1.0;
        });
        return { ...fl, walls, doors, windows };
      });
      commitProject({ ...activeProject, floors: updatedFloors }, `Erased element near (${pt.x}, ${pt.y}).`);
    }
  };

  const handleAddFloor = () => {
    const last = activeProject.floors[activeProject.floors.length - 1];
    const nextIdx = activeProject.floors.length;
    const cloned: ParsedFloorPlan = {
      ...last,
      id: `${last.id}-copy-${nextIdx}`,
      floorIndex: nextIdx,
      floorLabel: `L${nextIdx + 1}`,
      floorName: `Level ${nextIdx + 1} (+${(nextIdx * activeProject.storyHeightM).toFixed(1)} m)`,
    };
    commitProject({ ...activeProject, floors: [...activeProject.floors, cloned] }, `Added Revit Level L${nextIdx + 1}.`);
    setActiveFloorIdx(nextIdx);
  };

  const handleExportDxf = () => {
    if (!currentFloor) return;
    const dxf = buildDxfFromFloor(currentFloor);
    const blob = new Blob([dxf], { type: 'application/dxf' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activeProject.name.replace(/\s+/g, '_')}_${currentFloor.floorLabel || 'GF'}.dxf`;
    a.click();
    URL.revokeObjectURL(url);
    pushLog('Exported AutoCAD .DXF file.');
  };

  // Live RAJUK Uttara policy evaluation for the CAD Studio HUD
  const livePolicy = useMemo(() => {
    const plotArea = activeProject.siteContext?.plotAreaSqM || ghParams.plotWidthM * ghParams.plotDepthM;
    const bldgArea = (currentFloor?.bounds.widthM || 18) * (currentFloor?.bounds.heightM || 14);
    const covPct = Math.min(95, Math.round((bldgArea / Math.max(1, plotArea)) * 100));
    const typ: RajukBuildingTypology =
      activeProject.occupancyClass === 'mall' ||
      activeProject.occupancyClass === 'market' ||
      activeProject.occupancyClass === 'school' ||
      activeProject.occupancyClass === 'mixed'
        ? activeProject.occupancyClass
        : 'residential';
    return evaluateRajukUttaraPolicy({
      sectorId: ghParams.sectorId,
      typology: typ,
      plotKatha: plotArea / KATHA_TO_SQM,
      roadWidthFt: Math.round((activeProject.siteContext?.abuttingRoadWidthM || 12.2) / 0.3048),
      proposedFloors: activeProject.floors.length,
      storyHeightM: activeProject.storyHeightM,
      proposedCoveragePct: covPct,
    });
  }, [activeProject, currentFloor, ghParams]);

  const totalGfaSqm = useMemo(
    () =>
      activeProject.floors.reduce(
        (sum, fl) => sum + fl.bounds.widthM * fl.bounds.heightM,
        0
      ),
    [activeProject]
  );

  return (
    <div className="bg-[#0D1117] text-slate-200 min-h-[calc(100vh-80px)] flex flex-col select-none">
      {/* Top Rhino Command Bar + Revit Ribbon */}
      <div className="bg-[#161B22] border-b border-slate-800 px-3 py-2 flex flex-wrap items-center justify-between gap-2">
        {/* Rhino Command Prompt */}
        <form onSubmit={handleCommandSubmit} className="flex items-center gap-2 flex-1 min-w-[260px] max-w-xl">
          <div className="flex items-center gap-1.5 text-xs font-mono text-sky-400 shrink-0">
            <Terminal className="w-3.5 h-3.5" />
            <span>Command:</span>
          </div>
          <input
            type="text"
            value={commandInput}
            onChange={(e) => setCommandInput(e.target.value)}
            placeholder="WALL, DOOR, WINDOW, STAIR, MALL, MARKET, SCHOOL, QUAD, GH..."
            className="flex-1 bg-[#0D1117] border border-slate-700 rounded px-2.5 py-1 text-xs font-mono text-slate-100 placeholder:text-slate-500 focus:border-sky-500 focus:outline-none"
          />
        </form>

        {/* Quick RAJUK Uttara Architectural Presets */}
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-mono text-slate-400 mr-1 hidden xl:inline">RAJUK Templates:</span>
          <button
            type="button"
            onClick={() => loadTypologyTemplate('mall')}
            className="px-2.5 py-1 rounded bg-slate-800 hover:bg-blue-600 text-xs font-medium inline-flex items-center gap-1 cursor-pointer transition-colors"
          >
            <ShoppingBag className="w-3.5 h-3.5" /> Mall
          </button>
          <button
            type="button"
            onClick={() => loadTypologyTemplate('market')}
            className="px-2.5 py-1 rounded bg-slate-800 hover:bg-blue-600 text-xs font-medium inline-flex items-center gap-1 cursor-pointer transition-colors"
          >
            <Store className="w-3.5 h-3.5" /> Market
          </button>
          <button
            type="button"
            onClick={() => loadTypologyTemplate('school')}
            className="px-2.5 py-1 rounded bg-slate-800 hover:bg-blue-600 text-xs font-medium inline-flex items-center gap-1 cursor-pointer transition-colors"
          >
            <GraduationCap className="w-3.5 h-3.5" /> School
          </button>
          <button
            type="button"
            onClick={() => loadTypologyTemplate('residential')}
            className="px-2.5 py-1 rounded bg-slate-800 hover:bg-blue-600 text-xs font-medium inline-flex items-center gap-1 cursor-pointer transition-colors"
          >
            <Building2 className="w-3.5 h-3.5" /> Flat
          </button>
        </div>

        {/* Viewport Layout + Grasshopper + Actions */}
        <div className="flex flex-wrap items-center gap-1.5">
          <div className="flex items-center bg-[#0D1117] border border-slate-700 rounded p-0.5 text-[11px] font-mono">
            {(
              [
                { id: 'split', label: 'Split', icon: Columns2 },
                { id: 'quad', label: '4-View', icon: LayoutGrid },
                { id: '2d', label: 'Top 2D', icon: Square },
                { id: '3d', label: '3D', icon: Box },
              ] as const
            ).map((v) => {
              const Icon = v.icon;
              return (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => setLayout(v.id)}
                  className={`px-2 py-1 rounded inline-flex items-center gap-1 cursor-pointer ${
                    layout === v.id ? 'bg-sky-600 text-white' : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <Icon className="w-3 h-3" />
                  <span className="hidden sm:inline">{v.label}</span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => setShowGrasshopper((v) => !v)}
            className={`px-2.5 py-1 rounded text-xs font-mono inline-flex items-center gap-1.5 border cursor-pointer transition-colors ${
              showGrasshopper
                ? 'bg-emerald-600/20 border-emerald-500 text-emerald-300'
                : 'bg-slate-800 border-slate-700 text-slate-300'
            }`}
          >
            <GitBranch className="w-3.5 h-3.5" />
            Grasshopper
          </button>

          <button
            type="button"
            onClick={() => onSendToMap(activeProject)}
            className="px-2.5 py-1 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
          >
            <MapPin className="w-3.5 h-3.5" /> Drop on Map
          </button>
          <button
            type="button"
            onClick={() => onSendToAudit(activeProject)}
            className="px-2.5 py-1 rounded bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
          >
            <FileCheck2 className="w-3.5 h-3.5" /> Audit
          </button>
          <button
            type="button"
            onClick={handleExportDxf}
            title="Export AutoCAD DXF"
            className="p-1.5 rounded bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Main 3-Column Studio Body */}
      <div className="flex-1 flex flex-col lg:flex-row min-h-0 overflow-hidden">
        {/* Left Vertical CAD Tool Strip (Rhino / AutoCAD style) */}
        <div className="bg-[#161B22] border-b lg:border-b-0 lg:border-r border-slate-800 p-2 flex lg:flex-col items-center gap-1.5 shrink-0">
          {(
            [
              { id: 'select', label: 'Select', icon: MousePointer },
              { id: 'wall', label: 'Wall', icon: Pencil },
              { id: 'door', label: 'Door', icon: DoorOpen },
              { id: 'window', label: 'Window', icon: AppWindow },
              { id: 'stair', label: 'Stair', icon: Layers },
              { id: 'measure', label: 'Measure', icon: Ruler },
              { id: 'erase', label: 'Erase', icon: Eraser },
            ] as const
          ).map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                title={t.label}
                onClick={() => {
                  setTool(t.id);
                  setDraftStart(null);
                }}
                className={`w-9 h-9 rounded-lg flex items-center justify-center cursor-pointer transition-colors ${
                  tool === t.id
                    ? 'bg-sky-600 text-white shadow-sm'
                    : 'text-slate-400 hover:bg-slate-800 hover:text-slate-100'
                }`}
              >
                <Icon className="w-4 h-4" />
              </button>
            );
          })}
          <div className="w-px h-6 lg:w-6 lg:h-px bg-slate-800 my-1" />
          <button
            type="button"
            title="Undo"
            onClick={handleUndo}
            disabled={history.length === 0}
            className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-400 hover:bg-slate-800 hover:text-slate-100 disabled:opacity-30 cursor-pointer"
          >
            <Undo2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            title="Zoom In"
            onClick={() => setZoom((z) => Math.min(2.5, Number((z * 1.15).toFixed(2))))}
            className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-400 hover:bg-slate-800 hover:text-slate-100 cursor-pointer"
          >
            <ZoomIn className="w-4 h-4" />
          </button>
          <button
            type="button"
            title="Zoom Out"
            onClick={() => setZoom((z) => Math.max(0.6, Number((z * 0.85).toFixed(2))))}
            className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-400 hover:bg-slate-800 hover:text-slate-100 cursor-pointer"
          >
            <ZoomOut className="w-4 h-4" />
          </button>
        </div>

        {/* Center Multi-Viewport Area (2D Top Plan + 3D Rhino Perspective + Quad Views) */}
        <div className="flex-1 flex flex-col min-w-0">
          <div
            className={`flex-1 grid gap-px bg-slate-800 min-h-[420px] ${
              layout === 'split'
                ? 'grid-cols-1 xl:grid-cols-2'
                : layout === 'quad'
                  ? 'grid-cols-1 md:grid-cols-2 md:grid-rows-2'
                  : 'grid-cols-1'
            }`}
          >
            {/* Viewport 1: 2D Top Drafting CPlane */}
            {(layout === 'split' || layout === 'quad' || layout === '2d') && currentFloor && (
              <div className="relative bg-[#12161E] flex flex-col overflow-hidden">
                <div className="px-3 py-1.5 bg-[#161B22]/90 border-b border-slate-800 flex items-center justify-between text-[11px] font-mono">
                  <span className="text-sky-400 font-semibold">
                    Top [2D Drafting] — {currentFloor.floorLabel} ({currentFloor.bounds.widthM}m × {currentFloor.bounds.heightM}m)
                  </span>
                  <span className="text-slate-400">
                    Tool: <strong className="text-slate-200 uppercase">{tool}</strong>
                  </span>
                </div>

                <div className="flex-1 overflow-auto flex items-center justify-center p-2">
                  <svg
                    viewBox={`0 0 ${vbW} ${vbH}`}
                    onMouseMove={(e) => setCursorCoord(clientToWorld(e))}
                    onClick={handleCanvasClick}
                    style={{ transform: `scale(${zoom})`, transformOrigin: 'center' }}
                    className="w-full h-full max-h-[540px] cursor-crosshair transition-transform"
                  >
                    {/* Precision Architectural Grid */}
                    <defs>
                      <pattern id="cad-grid-minor" width="1" height="1" patternUnits="userSpaceOnUse">
                        <path d="M 1 0 L 0 0 0 1" fill="none" stroke="rgba(148,163,184,0.12)" strokeWidth="0.04" />
                      </pattern>
                      <pattern id="cad-grid-major" width="5" height="5" patternUnits="userSpaceOnUse">
                        <rect width="5" height="5" fill="url(#cad-grid-minor)" />
                        <path d="M 5 0 L 0 0 0 5" fill="none" stroke="rgba(56,189,248,0.22)" strokeWidth="0.07" />
                      </pattern>
                    </defs>
                    <rect x={0} y={0} width={vbW} height={vbH} fill="url(#cad-grid-major)" />

                    {/* Origin Red X / Green Y Rhino Axes */}
                    <line x1={pad} y1={vbH - pad} x2={vbW - 0.5} y2={vbH - pad} stroke="#ef4444" strokeWidth="0.09" opacity="0.7" />
                    <line x1={pad} y1={vbH - pad} x2={pad} y2={0.5} stroke="#22c55e" strokeWidth="0.09" opacity="0.7" />

                    {/* Rooms Fill & Labels */}
                    {currentFloor.rooms.map((rm) => {
                      const pts = rm.polygon
                        .map((p) => {
                          const s = toSvg(p);
                          return `${s.x},${s.y}`;
                        })
                        .join(' ');
                      const c = toSvg(rm.centroid);
                      const fill =
                        rm.taxonomy === 'stair'
                          ? 'rgba(249,115,22,0.18)'
                          : rm.taxonomy === 'corridor' || rm.taxonomy === 'lobby'
                            ? 'rgba(56,189,248,0.10)'
                            : 'rgba(30,41,59,0.55)';
                      return (
                        <g key={rm.id}>
                          <polygon points={pts} fill={fill} stroke="rgba(148,163,184,0.25)" strokeWidth="0.05" />
                          <text
                            x={c.x}
                            y={c.y}
                            textAnchor="middle"
                            fill="#cbd5e1"
                            fontSize="0.58"
                            fontFamily="IBM Plex Mono, monospace"
                          >
                            {rm.originalLabel.slice(0, 18)}
                          </text>
                          <text
                            x={c.x}
                            y={c.y + 0.65}
                            textAnchor="middle"
                            fill="#64748b"
                            fontSize="0.46"
                            fontFamily="IBM Plex Mono, monospace"
                          >
                            {rm.areaSqM.toFixed(1)} m²
                          </text>
                        </g>
                      );
                    })}

                    {/* Walls */}
                    {currentFloor.walls.map((w) => {
                      const a = toSvg(w.start);
                      const b = toSvg(w.end);
                      return (
                        <line
                          key={w.id}
                          x1={a.x}
                          y1={a.y}
                          x2={b.x}
                          y2={b.y}
                          stroke={w.isExterior ? '#f8fafc' : '#94a3b8'}
                          strokeWidth={w.isExterior ? 0.28 : 0.16}
                          strokeLinecap="square"
                        />
                      );
                    })}

                    {/* Windows */}
                    {currentFloor.windows.map((win) => {
                      const p = toSvg(win.position);
                      return (
                        <rect
                          key={win.id}
                          x={p.x - win.widthM / 2}
                          y={p.y - 0.16}
                          width={win.widthM}
                          height={0.32}
                          fill="#38bdf8"
                          opacity="0.85"
                        />
                      );
                    })}

                    {/* Doors */}
                    {currentFloor.doors.map((d) => {
                      const p = toSvg(d.position);
                      return (
                        <g key={d.id}>
                          <circle
                            cx={p.x}
                            cy={p.y}
                            r={Math.max(0.35, d.widthM * 0.35)}
                            fill={d.isExit ? 'rgba(16,185,129,0.28)' : 'rgba(245,158,11,0.25)'}
                            stroke={d.isExit ? '#10b981' : '#f59e0b'}
                            strokeWidth="0.1"
                          />
                        </g>
                      );
                    })}

                    {/* Active Drafting Preview Line */}
                    {draftStart && (tool === 'wall' || tool === 'measure') && (
                      <line
                        x1={toSvg(draftStart).x}
                        y1={toSvg(draftStart).y}
                        x2={toSvg(cursorCoord).x}
                        y2={toSvg(cursorCoord).y}
                        stroke={tool === 'measure' ? '#fbbf24' : '#38bdf8'}
                        strokeWidth="0.14"
                        strokeDasharray="0.4 0.2"
                      />
                    )}

                    {/* Active Measure Result */}
                    {measureLine && (
                      <g>
                        <line
                          x1={toSvg(measureLine.a).x}
                          y1={toSvg(measureLine.a).y}
                          x2={toSvg(measureLine.b).x}
                          y2={toSvg(measureLine.b).y}
                          stroke="#fbbf24"
                          strokeWidth="0.14"
                        />
                        <text
                          x={(toSvg(measureLine.a).x + toSvg(measureLine.b).x) / 2}
                          y={(toSvg(measureLine.a).y + toSvg(measureLine.b).y) / 2 - 0.4}
                          textAnchor="middle"
                          fill="#fbbf24"
                          fontSize="0.65"
                          fontFamily="IBM Plex Mono, monospace"
                        >
                          {Math.hypot(
                            measureLine.b.x - measureLine.a.x,
                            measureLine.b.y - measureLine.a.y
                          ).toFixed(2)}{' '}
                          m
                        </text>
                      </g>
                    )}
                  </svg>
                </div>
              </div>
            )}

            {/* Viewport 2: Rhino 3D Perspective */}
            {(layout === 'split' || layout === 'quad' || layout === '3d') && (
              <div className="relative bg-[#161B22] flex flex-col overflow-hidden">
                <div className="px-3 py-1.5 bg-[#161B22]/90 border-b border-slate-800 flex items-center justify-between text-[11px] font-mono">
                  <span className="text-emerald-400 font-semibold">
                    Perspective [Rhino 3D] — {activeProject.floors.length}F · {(activeProject.floors.length * activeProject.storyHeightM).toFixed(1)}m
                  </span>
                  <div className="flex items-center gap-1">
                    {(['shaded', 'ghosted', 'wireframe'] as const).map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setShadingMode(m)}
                        className={`px-1.5 py-0.5 rounded capitalize cursor-pointer ${
                          shadingMode === m ? 'bg-slate-700 text-white' : 'text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {m}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => setShowAllFloors3D((v) => !v)}
                      className={`ml-1 px-1.5 py-0.5 rounded cursor-pointer ${
                        showAllFloors3D ? 'bg-blue-600/30 text-blue-300' : 'bg-slate-800 text-slate-400'
                      }`}
                    >
                      {showAllFloors3D ? 'All Floors' : 'Active Floor'}
                    </button>
                  </div>
                </div>
                <div className="flex-1">
                  <Rhino3DViewport
                    project={activeProject}
                    activeFloorIndex={safeFloorIdx}
                    shadingMode={shadingMode}
                    showAllFloors={showAllFloors3D}
                  />
                </div>
              </div>
            )}

            {/* Quad Viewports 3 & 4: Front Elevation & Right Section (Classic Rhino 4-View) */}
            {layout === 'quad' && currentFloor && (
              <>
                <div className="bg-[#12161E] flex flex-col overflow-hidden">
                  <div className="px-3 py-1.5 bg-[#161B22] border-b border-slate-800 text-[11px] font-mono text-amber-400 font-semibold">
                    Front Elevation [X–Z] — {activeProject.floors.length} Storeys ({(activeProject.floors.length * activeProject.storyHeightM).toFixed(1)}m)
                  </div>
                  <div className="flex-1 flex items-center justify-center p-3">
                    <svg viewBox="0 0 120 70" className="w-full h-full max-h-[240px]">
                      <line x1="5" y1="62" x2="115" y2="62" stroke="#22c55e" strokeWidth="0.6" />
                      {activeProject.floors.map((fl, i) => {
                        const fh = Math.min(9, 52 / Math.max(1, activeProject.floors.length));
                        const y = 62 - (i + 1) * fh;
                        return (
                          <g key={fl.id}>
                            <rect
                              x="20"
                              y={y}
                              width="80"
                              height={fh - 0.5}
                              fill={i === safeFloorIdx ? 'rgba(56,189,248,0.22)' : 'rgba(148,163,184,0.12)'}
                              stroke={i === safeFloorIdx ? '#38bdf8' : '#64748b'}
                              strokeWidth="0.5"
                            />
                            <text x="14" y={y + fh / 2 + 1} fill="#94a3b8" fontSize="3.2" fontFamily="IBM Plex Mono">
                              {fl.floorLabel}
                            </text>
                          </g>
                        );
                      })}
                      {/* CAAB Height Cap Line */}
                      <line x1="10" y1="8" x2="110" y2="8" stroke="#f59e0b" strokeDasharray="2 1.5" strokeWidth="0.5" />
                      <text x="110" y="6.5" textAnchor="end" fill="#f59e0b" fontSize="3" fontFamily="IBM Plex Mono">
                        CAAB Max {livePolicy.maxAllowedHeightM}m
                      </text>
                    </svg>
                  </div>
                </div>
                <div className="bg-[#12161E] flex flex-col overflow-hidden">
                  <div className="px-3 py-1.5 bg-[#161B22] border-b border-slate-800 text-[11px] font-mono text-purple-400 font-semibold">
                    Right Section [Y–Z] — Setbacks &amp; Structural Core
                  </div>
                  <div className="flex-1 flex items-center justify-center p-3">
                    <svg viewBox="0 0 120 70" className="w-full h-full max-h-[240px]">
                      <line x1="5" y1="62" x2="115" y2="62" stroke="#ef4444" strokeWidth="0.6" />
                      <rect x="28" y="14" width="64" height="48" fill="rgba(168,85,247,0.12)" stroke="#a855f7" strokeWidth="0.5" />
                      <rect x="52" y="14" width="16" height="48" fill="rgba(249,115,22,0.18)" stroke="#f97316" strokeWidth="0.4" />
                      <text x="60" y="40" textAnchor="middle" fill="#fdba74" fontSize="3.3" fontFamily="IBM Plex Mono">
                        STAIR / ATRIUM
                      </text>
                      <text x="16" y="58" textAnchor="middle" fill="#94a3b8" fontSize="2.8" fontFamily="IBM Plex Mono">
                        Front {livePolicy.setbacks.frontM}m
                      </text>
                      <text x="104" y="58" textAnchor="middle" fill="#94a3b8" fontSize="2.8" fontFamily="IBM Plex Mono">
                        Rear {livePolicy.setbacks.rearM}m
                      </text>
                    </svg>
                  </div>
                </div>
              </>
            )}
          </div>

          {/* Grasshopper Parametric Node Graph Dock */}
          {showGrasshopper && (
            <div className="bg-[#111815] border-t border-emerald-900/60 px-4 py-3">
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2 text-xs font-mono text-emerald-400 font-semibold">
                  <GitBranch className="w-3.5 h-3.5" />
                  GRASSHOPPER PARAMETRIC SOLVER — Live RAJUK Uttara Generative Graph
                </div>
                <span className="text-[11px] font-mono text-slate-400">
                  Drag sliders to parametrically regenerate 2D Plan + 3D Rhino Massing
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {/* Node 1: Site & Sector */}
                <div className="rounded-lg bg-[#18221D] border border-emerald-700/40 p-2.5 space-y-2">
                  <div className="text-[10px] font-mono uppercase text-emerald-300 flex justify-between">
                    <span>NODE 01 · SITE PLOT</span>
                    <span>→ WIRE</span>
                  </div>
                  <select
                    value={ghParams.sectorId}
                    onChange={(e) => updateGrasshopper('sectorId', e.target.value)}
                    className="w-full bg-[#0D1117] border border-slate-700 rounded px-2 py-1 text-[11px] text-slate-200"
                  >
                    {UTTARA_SECTORS.map((s) => (
                      <option key={s.sectorId} value={s.sectorId}>
                        {s.name.split('(')[0].trim()}
                      </option>
                    ))}
                  </select>
                  <div className="flex items-center gap-2 text-[11px] font-mono">
                    <span className="text-slate-400 w-14">W: {ghParams.plotWidthM}m</span>
                    <input
                      type="range"
                      min={14}
                      max={60}
                      value={ghParams.plotWidthM}
                      onChange={(e) => updateGrasshopper('plotWidthM', Number(e.target.value))}
                      className="flex-1 accent-emerald-500"
                    />
                  </div>
                  <div className="flex items-center gap-2 text-[11px] font-mono">
                    <span className="text-slate-400 w-14">D: {ghParams.plotDepthM}m</span>
                    <input
                      type="range"
                      min={12}
                      max={45}
                      value={ghParams.plotDepthM}
                      onChange={(e) => updateGrasshopper('plotDepthM', Number(e.target.value))}
                      className="flex-1 accent-emerald-500"
                    />
                  </div>
                </div>

                {/* Node 2: Extrusion & Levels */}
                <div className="rounded-lg bg-[#18221D] border border-emerald-700/40 p-2.5 space-y-2">
                  <div className="text-[10px] font-mono uppercase text-emerald-300 flex justify-between">
                    <span>NODE 02 · Z-EXTRUSION</span>
                    <span>→ WIRE</span>
                  </div>
                  <div className="flex items-center gap-2 text-[11px] font-mono">
                    <span className="text-slate-400 w-16">Floors: {ghParams.floors}</span>
                    <input
                      type="range"
                      min={1}
                      max={14}
                      value={ghParams.floors}
                      onChange={(e) => updateGrasshopper('floors', Number(e.target.value))}
                      className="flex-1 accent-emerald-500"
                    />
                  </div>
                  <div className="flex items-center gap-2 text-[11px] font-mono">
                    <span className="text-slate-400 w-16">Ht: {ghParams.storyHeightM}m</span>
                    <input
                      type="range"
                      min={2.9}
                      max={4.6}
                      step={0.1}
                      value={ghParams.storyHeightM}
                      onChange={(e) => updateGrasshopper('storyHeightM', Number(e.target.value))}
                      className="flex-1 accent-emerald-500"
                    />
                  </div>
                  <div className="flex items-center gap-2 text-[11px] font-mono">
                    <span className="text-slate-400 w-16">Road: {ghParams.roadWidthFt}ft</span>
                    <input
                      type="range"
                      min={20}
                      max={100}
                      step={10}
                      value={ghParams.roadWidthFt}
                      onChange={(e) => updateGrasshopper('roadWidthFt', Number(e.target.value))}
                      className="flex-1 accent-emerald-500"
                    />
                  </div>
                </div>

                {/* Node 3: Structural Bay Grid */}
                <div className="rounded-lg bg-[#18221D] border border-emerald-700/40 p-2.5 space-y-2">
                  <div className="text-[10px] font-mono uppercase text-emerald-300 flex justify-between">
                    <span>NODE 03 · BAY SUBDIV</span>
                    <span>→ WIRE</span>
                  </div>
                  <div className="flex items-center gap-2 text-[11px] font-mono">
                    <span className="text-slate-400 w-16">Bays X: {ghParams.bayCountX}</span>
                    <input
                      type="range"
                      min={2}
                      max={6}
                      value={ghParams.bayCountX}
                      onChange={(e) => updateGrasshopper('bayCountX', Number(e.target.value))}
                      className="flex-1 accent-emerald-500"
                    />
                  </div>
                  <label className="flex items-center gap-2 text-[11px] text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={ghParams.enforceRajukSetbacks}
                      onChange={(e) => updateGrasshopper('enforceRajukSetbacks', e.target.checked)}
                      className="accent-emerald-500"
                    />
                    Auto-Clamp RAJUK Setbacks
                  </label>
                  <label className="flex items-center gap-2 text-[11px] text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={ghParams.includeAtrium}
                      onChange={(e) => updateGrasshopper('includeAtrium', e.target.checked)}
                      className="accent-emerald-500"
                    />
                    Central Atrium / Promenade
                  </label>
                </div>

                {/* Node 4: Live RAJUK Output */}
                <div className="rounded-lg bg-[#141D26] border border-sky-700/50 p-2.5 space-y-1 text-[11px] font-mono">
                  <div className="text-[10px] uppercase text-sky-400 font-semibold">
                    NODE 04 · BIM + RAJUK OUT
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">GFA Total:</span>
                    <span className="text-white font-semibold">{Math.round(totalGfaSqm).toLocaleString()} m²</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">FAR / Cap:</span>
                    <span className={livePolicy.proposedFar <= livePolicy.permissibleFar ? 'text-emerald-400' : 'text-rose-400'}>
                      {livePolicy.proposedFar} / {livePolicy.permissibleFar}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">CAAB Ht:</span>
                    <span className={livePolicy.proposedHeightM <= livePolicy.maxAllowedHeightM ? 'text-emerald-400' : 'text-rose-400'}>
                      {livePolicy.proposedHeightM}m / {livePolicy.maxAllowedHeightM}m
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Est. Cost:</span>
                    <span className="text-amber-300">৳ {livePolicy.estimatedCostBdtCrore} Cr</span>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Right Revit Properties & Project Browser Inspector */}
        <div className="w-full lg:w-[270px] bg-[#161B22] border-t lg:border-t-0 lg:border-l border-slate-800 p-3 space-y-4 overflow-y-auto shrink-0">
          {/* Project Browser: Levels */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-[11px] font-mono uppercase tracking-wider text-slate-400 font-semibold flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5 text-sky-400" />
                Revit Project Browser
              </span>
              <button
                type="button"
                onClick={handleAddFloor}
                title="Add Floor Level"
                className="p-1 rounded bg-slate-800 hover:bg-sky-600 text-slate-200 cursor-pointer"
              >
                <Plus className="w-3 h-3" />
              </button>
            </div>
            <div className="space-y-1 max-h-[160px] overflow-y-auto pr-1">
              {activeProject.floors.map((fl, i) => (
                <button
                  key={fl.id}
                  type="button"
                  onClick={() => setActiveFloorIdx(i)}
                  className={`w-full text-left px-2.5 py-1.5 rounded text-xs font-mono flex items-center justify-between cursor-pointer ${
                    i === safeFloorIdx
                      ? 'bg-sky-600/25 border border-sky-500/60 text-sky-200'
                      : 'bg-[#0D1117] border border-slate-800 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <span>{fl.floorLabel || `L${i + 1}`} · {fl.floorName?.split('(')[0]}</span>
                  <span className="text-[10px] text-slate-500">+{ (i * activeProject.storyHeightM).toFixed(1) }m</span>
                </button>
              ))}
            </div>
          </div>

          {/* BIM Properties & Schedule */}
          <div className="border-t border-slate-800 pt-3 space-y-2">
            <div className="text-[11px] font-mono uppercase tracking-wider text-slate-400 font-semibold flex items-center gap-1.5">
              <Sliders className="w-3.5 h-3.5 text-emerald-400" />
              BIM Schedule ({currentFloor?.floorLabel})
            </div>
            <div className="grid grid-cols-2 gap-1.5 text-xs font-mono">
              <div className="bg-[#0D1117] border border-slate-800 rounded p-2">
                <div className="text-[10px] text-slate-500">Walls</div>
                <div className="text-slate-100 font-bold">{currentFloor?.walls.length || 0}</div>
              </div>
              <div className="bg-[#0D1117] border border-slate-800 rounded p-2">
                <div className="text-[10px] text-slate-500">Doors / Exits</div>
                <div className="text-slate-100 font-bold">{currentFloor?.doors.length || 0}</div>
              </div>
              <div className="bg-[#0D1117] border border-slate-800 rounded p-2">
                <div className="text-[10px] text-slate-500">Rooms</div>
                <div className="text-slate-100 font-bold">{currentFloor?.rooms.length || 0}</div>
              </div>
              <div className="bg-[#0D1117] border border-slate-800 rounded p-2">
                <div className="text-[10px] text-slate-500">Stair Cores</div>
                <div className="text-slate-100 font-bold">{currentFloor?.stairs.length || 0}</div>
              </div>
            </div>
          </div>

          {/* Live RAJUK Uttara Compliance HUD */}
          <div className="border-t border-slate-800 pt-3 space-y-2">
            <div className="text-[11px] font-mono uppercase tracking-wider text-slate-400 font-semibold flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-amber-400" />
              RAJUK Uttara Policy HUD
            </div>
            <div className="bg-[#0D1117] border border-slate-800 rounded-lg p-2.5 text-[11px] space-y-1.5">
              <div className="font-semibold text-slate-200 truncate">{activeProject.name}</div>
              <div className="text-slate-400">
                Type: <span className="text-sky-300 font-mono uppercase">{activeProject.occupancyClass}</span>
              </div>
              <div className="text-slate-400">
                Parking Req: <span className="text-slate-200 font-mono">{livePolicy.requiredParkingEcs} ECS</span>
              </div>
              <div className="text-slate-400">
                Setbacks: <span className="text-slate-200 font-mono">F {livePolicy.setbacks.frontM}m · R {livePolicy.setbacks.rearM}m · S {livePolicy.setbacks.sideM}m</span>
              </div>
              <div
                className={`mt-1 px-2 py-1 rounded text-center font-mono font-bold ${
                  livePolicy.overallStatus === 'COMPLIANT'
                    ? 'bg-emerald-500/20 text-emerald-300'
                    : livePolicy.overallStatus === 'CONDITIONAL'
                      ? 'bg-amber-500/20 text-amber-300'
                      : 'bg-rose-500/20 text-rose-300'
                }`}
              >
                {livePolicy.overallStatus.replace('_', ' ')}
              </div>
            </div>
          </div>

          {/* Command History Console */}
          <div className="border-t border-slate-800 pt-3">
            <div className="text-[10px] font-mono uppercase text-slate-500 mb-1">Command History</div>
            <div className="bg-[#0D1117] border border-slate-800 rounded p-2 text-[10px] font-mono text-slate-400 space-y-1">
              {commandLog.map((line, i) => (
                <div key={i} className="leading-snug">&gt; {line}</div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Rhino Status Bar */}
      <div className="bg-[#161B22] border-t border-slate-800 px-4 py-1.5 flex flex-wrap items-center justify-between gap-3 text-[11px] font-mono text-slate-400">
        <div className="flex items-center gap-4">
          <span>
            CPlane: <strong className="text-sky-300">X {cursorCoord.x.toFixed(2)}m</strong> ·{' '}
            <strong className="text-emerald-300">Y {cursorCoord.y.toFixed(2)}m</strong> ·{' '}
            <strong className="text-amber-300">Z {(safeFloorIdx * activeProject.storyHeightM).toFixed(2)}m</strong>
          </span>
          <span className="hidden sm:inline">Units: Meters (SI)</span>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setSnapEnabled((v) => !v)}
            className={`px-2 py-0.5 rounded cursor-pointer ${
              snapEnabled ? 'bg-sky-600/30 text-sky-300 font-semibold' : 'text-slate-500'
            }`}
          >
            <Grid3X3 className="w-3 h-3 inline mr-1" />
            Grid Snap ({gridStepM}m)
          </button>
          <button
            type="button"
            onClick={() => setGridStepM((s) => (s === 0.5 ? 1.0 : 0.5))}
            className="px-2 py-0.5 rounded bg-slate-800 text-slate-300 cursor-pointer"
          >
            Step: {gridStepM}m
          </button>
          <button
            type="button"
            onClick={() => setOrthoEnabled((v) => !v)}
            className={`px-2 py-0.5 rounded cursor-pointer ${
              orthoEnabled ? 'bg-sky-600/30 text-sky-300 font-semibold' : 'text-slate-500'
            }`}
          >
            Ortho
          </button>
        </div>
      </div>
    </div>
  );
}
