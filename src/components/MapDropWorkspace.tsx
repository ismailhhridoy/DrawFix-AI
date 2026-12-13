import React, { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  Compass,
  Download,
  FileCheck2,
  Globe,
  GraduationCap,
  GripVertical,
  Layers,
  LocateFixed,
  Map as MapIcon,
  MapPin,
  Plane,
  RotateCw,
  Satellite,
  Search,
  ShoppingBag,
  Store,
  Trash2,
} from 'lucide-react';
import {
  BANGLADESH_MAP_ZONES,
  estimateCaabCapAtPoint,
  generateParametricBuilding,
  HSIA_AIRPORT_COORDS,
  UTTARA_SECTORS,
  type RajukBuildingTypology,
} from '../engine/rajukUttaraPolicy';
import type { BuildingProject, Point2D } from '../types/plan';

interface MapDropWorkspaceProps {
  project: BuildingProject | null;
  onUpdateProject: (project: BuildingProject) => void;
  onOpenInCad: (project: BuildingProject) => void;
  onRunAudit: (project: BuildingProject) => void;
}

type MapStyleMode = 'hybrid' | 'voyager' | 'osm' | 'dark';

interface DroppedCadInstance {
  id: string;
  project: BuildingProject;
  lat: number;
  lng: number;
  rotationDeg: number;
  scaleFactor: number;
}

/** Approximate Bangladesh international border polygon for clear country-level GIS framing */
const BANGLADESH_BORDER_COORDS: [number, number][] = [
  [26.63, 88.38], [26.45, 88.95], [26.32, 89.48], [25.95, 89.84],
  [25.22, 89.88], [25.18, 90.85], [25.16, 91.85], [25.05, 92.48],
  [24.62, 92.35], [24.28, 91.95], [23.72, 91.22], [23.12, 91.55],
  [23.70, 92.22], [22.92, 92.42], [22.15, 92.62], [21.30, 92.55],
  [20.74, 92.32], [21.18, 92.02], [21.45, 91.92], [22.05, 91.82],
  [22.45, 91.72], [22.85, 91.32], [22.65, 90.82], [22.25, 90.42],
  [21.82, 90.15], [21.72, 89.55], [21.75, 89.05], [22.58, 88.95],
  [23.12, 88.88], [23.78, 88.62], [24.22, 88.68], [24.65, 88.12],
  [25.25, 88.45], [25.72, 88.95], [26.02, 88.22], [26.63, 88.38],
];

/** Major Uttara Arterial Roads for crisp architectural street hierarchy */
const UTTARA_MAJOR_ROADS: { name: string; color: string; coords: [number, number][] }[] = [
  {
    name: 'Dhaka–Mymensingh Highway (N3)',
    color: '#f59e0b',
    coords: [
      [23.8525, 90.4008],
      [23.8615, 90.4002],
      [23.8695, 90.3999],
      [23.8788, 90.3996],
      [23.8865, 90.3994],
    ],
  },
  {
    name: 'Jashimuddin Avenue (100 ft)',
    color: '#38bdf8',
    coords: [
      [23.8614, 90.3865],
      [23.8614, 90.4002],
      [23.8614, 90.4085],
    ],
  },
  {
    name: 'Rabindra Sarani (Sector 7 / 3)',
    color: '#38bdf8',
    coords: [
      [23.8655, 90.3948],
      [23.8726, 90.3948],
      [23.8775, 90.3948],
    ],
  },
  {
    name: 'Sonargaon Janapath (80 ft)',
    color: '#38bdf8',
    coords: [
      [23.8758, 90.3765],
      [23.8758, 90.3886],
      [23.8758, 90.3996],
    ],
  },
  {
    name: 'Garib-E-Newaz Avenue (Sector 11/13)',
    color: '#38bdf8',
    coords: [
      [23.8722, 90.3820],
      [23.8722, 90.3948],
    ],
  },
  {
    name: 'Gausul Azam Avenue (Sector 13/14)',
    color: '#38bdf8',
    coords: [
      [23.8685, 90.3780],
      [23.8685, 90.3945],
    ],
  },
];

/** Uttara Sector boundary boxes (approx) for visual sector identification */
const UTTARA_SECTOR_BOXES: {
  id: string;
  label: string;
  bounds: [[number, number], [number, number]];
  color: string;
}[] = [
  { id: 's1', label: 'Sector 1', bounds: [[23.8585, 90.3965], [23.8632, 90.4045]], color: '#f59e0b' },
  { id: 's3', label: 'Sector 3', bounds: [[23.8632, 90.3935], [23.8698, 90.4000]], color: '#a855f7' },
  { id: 's4', label: 'Sector 4', bounds: [[23.8632, 90.4005], [23.8715, 90.4085]], color: '#10b981' },
  { id: 's7', label: 'Sector 7 (Mall Hub)', bounds: [[23.8698, 90.3935], [23.8760, 90.4000]], color: '#38bdf8' },
  { id: 's9', label: 'Sector 9', bounds: [[23.8760, 90.3945], [23.8815, 90.4002]], color: '#38bdf8' },
  { id: 's11', label: 'Sector 11 (Market)', bounds: [[23.8732, 90.3845], [23.8788, 90.3935]], color: '#f97316' },
  { id: 's13', label: 'Sector 13 (Schools)', bounds: [[23.8692, 90.3825], [23.8732, 90.3935]], color: '#10b981' },
  { id: 's14', label: 'Sector 14', bounds: [[23.8648, 90.3825], [23.8692, 90.3935]], color: '#60a5fa' },
  { id: 's15', label: 'Diabari (Sectors 15–18)', bounds: [[23.8585, 90.3560], [23.8730, 90.3760]], color: '#22d3ee' },
];

/** Convert local CAD meter offset (dx, dy) rotated by angleDeg into real-world [lat, lng] */
function metersToLatLng(
  originLat: number,
  originLng: number,
  dxMeters: number,
  dyMeters: number,
  rotationDeg: number,
  scaleFactor: number
): [number, number] {
  const rad = (rotationDeg * Math.PI) / 180;
  const rx = (dxMeters * Math.cos(rad) - dyMeters * Math.sin(rad)) * scaleFactor;
  const ry = (dxMeters * Math.sin(rad) + dyMeters * Math.cos(rad)) * scaleFactor;
  const dLat = ry / 111320;
  const dLng = rx / (111320 * Math.cos((originLat * Math.PI) / 180));
  return [originLat + dLat, originLng + dLng];
}

export function MapDropWorkspace({
  project,
  onUpdateProject,
  onOpenInCad,
  onRunAudit,
}: MapDropWorkspaceProps) {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const baseLayersGroupRef = useRef<L.LayerGroup | null>(null);
  const cadLayerGroupRef = useRef<L.LayerGroup | null>(null);
  const bordersAndRoadsGroupRef = useRef<L.LayerGroup | null>(null);
  const zonesLayerGroupRef = useRef<L.LayerGroup | null>(null);

  const [mapStyle, setMapStyle] = useState<MapStyleMode>('hybrid');
  const [clickDropMode, setClickDropMode] = useState<boolean>(true);
  const [showBordersAndRoads, setShowBordersAndRoads] = useState<boolean>(true);
  const [showZones, setShowZones] = useState<boolean>(true);
  const [showSetbackRing, setShowSetbackRing] = useState<boolean>(true);
  const [isDragOver, setIsDragOver] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [searchStatus, setSearchStatus] = useState<string>('');

  // Ensure an active CAD project is always ready to drop
  const activeProject = useMemo(() => {
    if (project) return project;
    return generateParametricBuilding({
      typology: 'mall',
      sectorId: 'uttara-s7',
      plotWidthM: 38,
      plotDepthM: 30,
      floors: 6,
      storyHeightM: 4.0,
      bayCountX: 4,
      bayCountY: 2,
      roadWidthFt: 60,
      includeAtrium: true,
      enforceRajukSetbacks: true,
    });
  }, [project]);

  const [droppedItems, setDroppedItems] = useState<DroppedCadInstance[]>(() => [
    {
      id: 'initial-drop',
      project: activeProject,
      lat: activeProject.geoPlacement?.lat ?? 23.8726,
      lng: activeProject.geoPlacement?.lng ?? 90.3985,
      rotationDeg: activeProject.geoPlacement?.rotationDeg ?? 0,
      scaleFactor: activeProject.geoPlacement?.scaleFactor ?? 1,
    },
  ]);

  const [selectedDropId, setSelectedDropId] = useState<string>('initial-drop');

  // Keep selected item synced when switching active project
  useEffect(() => {
    setDroppedItems((prev) => {
      if (prev.length === 0) {
        return [
          {
            id: 'active-drop',
            project: activeProject,
            lat: activeProject.geoPlacement?.lat ?? 23.8726,
            lng: activeProject.geoPlacement?.lng ?? 90.3985,
            rotationDeg: activeProject.geoPlacement?.rotationDeg ?? 0,
            scaleFactor: 1,
          },
        ];
      }
      return prev.map((item) =>
        item.id === selectedDropId ? { ...item, project: activeProject } : item
      );
    });
  }, [activeProject, selectedDropId]);

  const selectedDrop =
    droppedItems.find((d) => d.id === selectedDropId) ?? droppedItems[0] ?? null;

  const caabInfo = useMemo(() => {
    if (!selectedDrop) return null;
    return estimateCaabCapAtPoint(selectedDrop.lat, selectedDrop.lng);
  }, [selectedDrop]);

  // Initialize Leaflet map with scale bar and ResizeObserver
  useEffect(() => {
    const container = mapContainerRef.current;
    if (!container || mapRef.current) return;

    const map = L.map(container, {
      center: [23.8726, 90.3975], // Uttara Sector 7, Dhaka
      zoom: 16,
      zoomControl: false,
    });

    L.control.zoom({ position: 'bottomright' }).addTo(map);
    L.control.scale({ position: 'bottomleft', imperial: true, metric: true }).addTo(map);

    baseLayersGroupRef.current = L.layerGroup().addTo(map);
    bordersAndRoadsGroupRef.current = L.layerGroup().addTo(map);
    zonesLayerGroupRef.current = L.layerGroup().addTo(map);
    cadLayerGroupRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    const ro = new ResizeObserver(() => {
      map.invalidateSize();
    });
    ro.observe(container);
    setTimeout(() => map.invalidateSize(), 150);

    return () => {
      ro.disconnect();
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // Switch Base Map + Reference Labels / Roads / Country Borders Overlay!
  useEffect(() => {
    const group = baseLayersGroupRef.current;
    if (!group) return;
    group.clearLayers();

    if (mapStyle === 'hybrid') {
      // 1. High-resolution Esri Satellite Imagery
      L.tileLayer(
        'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
        { maxZoom: 19, attribution: 'Tiles &copy; Esri' }
      ).addTo(group);
      // 2. Crisp Esri Roads & Transportation Overlay
      L.tileLayer(
        'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Transportation/MapServer/tile/{z}/{y}/{x}',
        { maxZoom: 19, opacity: 0.9 }
      ).addTo(group);
      // 3. Crisp Esri Country Borders, Cities & Place Names Overlay
      L.tileLayer(
        'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}',
        { maxZoom: 19, opacity: 1.0 }
      ).addTo(group);
    } else if (mapStyle === 'voyager') {
      // CartoDB Voyager: crystal-clear roads, places, neighborhoods & borders
      L.tileLayer(
        'https://{s}.basemaps.cartocdn.com/rastertiles/voyager_labels_under/{z}/{x}/{y}{r}.png',
        { maxZoom: 20, attribution: '&copy; OpenStreetMap &copy; CARTO' }
      ).addTo(group);
      L.tileLayer(
        'https://{s}.basemaps.cartocdn.com/rastertiles/voyager_only_labels/{z}/{x}/{y}{r}.png',
        { maxZoom: 20 }
      ).addTo(group);
    } else if (mapStyle === 'osm') {
      // Full OpenStreetMap street/building/place detail
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        attribution: '&copy; OpenStreetMap contributors',
      }).addTo(group);
    } else {
      // CartoDB Dark Matter + crisp labels for dark architectural CAD contrast
      L.tileLayer(
        'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png',
        { maxZoom: 20, attribution: '&copy; OpenStreetMap &copy; CARTO' }
      ).addTo(group);
    }
  }, [mapStyle]);

  // Render Bangladesh Country Border, Uttara Sector Polygons, and Named Arterial Roads
  useEffect(() => {
    const group = bordersAndRoadsGroupRef.current;
    if (!group) return;
    group.clearLayers();
    if (!showBordersAndRoads) return;

    // 1. Bangladesh International Country Border
    L.polyline(BANGLADESH_BORDER_COORDS, {
      color: '#ef4444',
      weight: 3,
      dashArray: '10 6',
      opacity: 0.9,
    })
      .bindTooltip('Bangladesh International Border', { sticky: true })
      .addTo(group);

    // 2. Uttara Model Town Sector Boundary Polygons with permanent readable labels
    for (const sec of UTTARA_SECTOR_BOXES) {
      const rect = L.rectangle(sec.bounds, {
        color: sec.color,
        weight: 1.8,
        dashArray: '5 5',
        fillColor: sec.color,
        fillOpacity: 0.06,
      }).addTo(group);

      rect.bindTooltip(sec.label, {
        permanent: true,
        direction: 'center',
        className: 'uttara-sector-label',
      });
    }

    // 3. Highlighted Uttara Major Roads with Road Name Tooltips
    for (const road of UTTARA_MAJOR_ROADS) {
      L.polyline(road.coords, {
        color: road.color,
        weight: 3.5,
        opacity: 0.85,
      })
        .bindTooltip(road.name, { sticky: true })
        .addTo(group);
    }
  }, [showBordersAndRoads]);

  // Click-to-drop handler on Leaflet map
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const onClick = (e: L.LeafletMouseEvent) => {
      if (!clickDropMode) return;
      const { lat, lng } = e.latlng;
      setDroppedItems((prev) => {
        if (prev.length === 0) {
          const id = `drop-${Date.now().toString(36)}`;
          setSelectedDropId(id);
          return [{ id, project: activeProject, lat, lng, rotationDeg: 0, scaleFactor: 1 }];
        }
        return prev.map((item) =>
          item.id === selectedDropId ? { ...item, lat, lng } : item
        );
      });
      onUpdateProject({
        ...activeProject,
        geoPlacement: {
          lat,
          lng,
          rotationDeg: selectedDrop?.rotationDeg ?? 0,
          scaleFactor: selectedDrop?.scaleFactor ?? 1,
          district: 'Dhaka',
        },
      });
    };
    map.on('click', onClick);
    return () => {
      map.off('click', onClick);
    };
  }, [clickDropMode, activeProject, selectedDropId, selectedDrop, onUpdateProject]);

  // Render Bangladesh & RAJUK Uttara Zone Pins + Airport Funnel Reference
  useEffect(() => {
    const group = zonesLayerGroupRef.current;
    if (!group) return;
    group.clearLayers();
    if (!showZones) return;

    // Airport runway marker + 2.5km strict CAAB radius ring
    L.circle([HSIA_AIRPORT_COORDS.lat, HSIA_AIRPORT_COORDS.lng], {
      radius: 2500,
      color: '#f59e0b',
      weight: 1.5,
      dashArray: '6 4',
      fillColor: '#f59e0b',
      fillOpacity: 0.05,
    })
      .bindTooltip('CAAB Strict Airport Height Funnel (2.5 km Radius · Max ~28m)', { sticky: true })
      .addTo(group);

    L.circleMarker([HSIA_AIRPORT_COORDS.lat, HSIA_AIRPORT_COORDS.lng], {
      radius: 7,
      color: '#ffffff',
      fillColor: '#f59e0b',
      fillOpacity: 0.95,
      weight: 2,
    })
      .bindPopup('<strong>Hazrat Shahjalal Int. Airport (HSIA)</strong><br/>CAAB Height Funnel Origin')
      .addTo(group);

    for (const z of BANGLADESH_MAP_ZONES) {
      const color =
        z.category === 'uttara'
          ? '#38bdf8'
          : z.category === 'mall'
            ? '#a855f7'
            : z.category === 'school'
              ? '#10b981'
              : '#f97316';
      L.circleMarker([z.lat, z.lng], {
        radius: 5.5,
        color: '#ffffff',
        fillColor: color,
        fillOpacity: 0.9,
        weight: 1.8,
      })
        .bindPopup(
          `<div style="font-family:sans-serif;font-size:12px;">
            <strong>${z.name}</strong><br/>
            <span style="color:#2563eb;font-weight:600;">${z.authority}</span> · ${z.roadRequirement}<br/>
            <span style="color:#475569;">${z.notes}</span>
          </div>`
        )
        .addTo(group);
    }
  }, [showZones]);

  // Render real-world metric-scaled AutoCAD footprints on the Leaflet Map!
  useEffect(() => {
    const group = cadLayerGroupRef.current;
    if (!group) return;
    group.clearLayers();

    for (const item of droppedItems) {
      const gf = item.project.floors[0];
      if (!gf) continue;
      const cx = gf.bounds.minX + gf.bounds.widthM / 2;
      const cy = gf.bounds.minY + gf.bounds.heightM / 2;
      const isSelected = item.id === selectedDropId;

      const toGeo = (p: Point2D): [number, number] =>
        metersToLatLng(
          item.lat,
          item.lng,
          p.x - cx,
          p.y - cy,
          item.rotationDeg,
          item.scaleFactor
        );

      // 1. RAJUK Setback / Plot Envelope
      if (showSetbackRing) {
        const sbF = item.project.siteContext?.frontSetbackM ?? 3.0;
        const sbR = item.project.siteContext?.rearSetbackM ?? 2.5;
        const sbS = item.project.siteContext?.sideSetbackM ?? 2.0;
        const plotCorners: Point2D[] = [
          { x: gf.bounds.minX - sbS, y: gf.bounds.minY - sbF },
          { x: gf.bounds.maxX + sbS, y: gf.bounds.minY - sbF },
          { x: gf.bounds.maxX + sbS, y: gf.bounds.maxY + sbR },
          { x: gf.bounds.minX - sbS, y: gf.bounds.maxY + sbR },
        ];
        L.polygon(plotCorners.map(toGeo), {
          color: '#f59e0b',
          weight: 2,
          dashArray: '6 4',
          fillColor: '#f59e0b',
          fillOpacity: 0.12,
        }).addTo(group);
      }

      // 2. Building Footprint Base Polygon
      const footprintCorners: Point2D[] = [
        { x: gf.bounds.minX, y: gf.bounds.minY },
        { x: gf.bounds.maxX, y: gf.bounds.minY },
        { x: gf.bounds.maxX, y: gf.bounds.maxY },
        { x: gf.bounds.minX, y: gf.bounds.maxY },
      ];
      const poly = L.polygon(footprintCorners.map(toGeo), {
        color: isSelected ? '#0284c7' : '#64748b',
        weight: isSelected ? 2.5 : 1.5,
        fillColor: isSelected ? '#0ea5e9' : '#334155',
        fillOpacity: 0.42,
      }).addTo(group);

      poly.on('click', (ev) => {
        L.DomEvent.stopPropagation(ev);
        setSelectedDropId(item.id);
      });

      // 3. Exact AutoCAD Wall Lines rendered at real-world meters!
      for (const w of gf.walls) {
        L.polyline([toGeo(w.start), toGeo(w.end)], {
          color: w.isExterior ? '#ffffff' : '#e0f2fe',
          weight: w.isExterior ? 2.8 : 1.3,
          opacity: 0.98,
        }).addTo(group);
      }

      // 4. Exit Doors (Emerald Dots)
      for (const d of gf.doors) {
        if (!d.isExit) continue;
        L.circleMarker(toGeo(d.position), {
          radius: 4.2,
          color: '#ffffff',
          fillColor: '#10b981',
          fillOpacity: 1,
          weight: 1.5,
        }).addTo(group);
      }

      // 5. Draggable Center Anchor Handle
      const handleIcon = L.divIcon({
        className: 'cad-map-anchor',
        html: `<div style="width:26px;height:26px;border-radius:9999px;background:${
          isSelected ? '#2563eb' : '#475569'
        };border:2.5px solid #fff;box-shadow:0 3px 10px rgba(0,0,0,0.55);display:flex;align-items:center;justify-content:center;color:#fff;font-size:12px;font-weight:700;cursor:grab;">⊕</div>`,
        iconSize: [26, 26],
        iconAnchor: [13, 13],
      });

      const marker = L.marker([item.lat, item.lng], {
        draggable: true,
        icon: handleIcon,
      }).addTo(group);

      marker.bindTooltip(
        `${item.project.name} (${gf.bounds.widthM.toFixed(1)}m × ${gf.bounds.heightM.toFixed(1)}m · ${item.project.floors.length}F)`,
        { direction: 'top', offset: [0, -15] }
      );

      marker.on('dragend', () => {
        const pos = marker.getLatLng();
        setDroppedItems((prev) =>
          prev.map((d) => (d.id === item.id ? { ...d, lat: pos.lat, lng: pos.lng } : d))
        );
        setSelectedDropId(item.id);
      });
    }
  }, [droppedItems, selectedDropId, showSetbackRing]);

  // HTML5 Drag & Drop from Sidebar onto the Leaflet Map!
  const handleMapDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragOver(false);
    const map = mapRef.current;
    const container = mapContainerRef.current;
    if (!map || !container) return;

    const rect = container.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const latlng = map.containerPointToLatLng(L.point(x, y));

    const typologyPayload = e.dataTransfer.getData('text/cad-typology') as RajukBuildingTypology | '';
    let projToDrop = activeProject;

    if (typologyPayload && ['mall', 'market', 'school', 'residential'].includes(typologyPayload)) {
      projToDrop = generateParametricBuilding({
        typology: typologyPayload,
        sectorId: 'uttara-s7',
        plotWidthM: typologyPayload === 'mall' ? 38 : typologyPayload === 'school' ? 34 : 26,
        plotDepthM: typologyPayload === 'mall' ? 30 : 24,
        floors: typologyPayload === 'mall' ? 6 : 5,
        storyHeightM: typologyPayload === 'mall' ? 4.0 : 3.4,
        bayCountX: 4,
        bayCountY: 2,
        roadWidthFt: 60,
        includeAtrium: typologyPayload === 'mall',
        enforceRajukSetbacks: true,
      });
    }

    const newId = `drop-${Date.now().toString(36)}`;
    const placedProject: BuildingProject = {
      ...projToDrop,
      geoPlacement: {
        lat: latlng.lat,
        lng: latlng.lng,
        rotationDeg: 0,
        scaleFactor: 1,
        district: 'Dhaka',
      },
    };
    setDroppedItems((prev) => [
      ...prev,
      { id: newId, project: placedProject, lat: latlng.lat, lng: latlng.lng, rotationDeg: 0, scaleFactor: 1 },
    ]);
    setSelectedDropId(newId);
    onUpdateProject(placedProject);
  };

  const flyToLocation = (lat: number, lng: number, zoomLevel = 16) => {
    mapRef.current?.flyTo([lat, lng], zoomLevel, { duration: 0.75 });
  };

  // Search places, Uttara sectors, roads, or geocode Bangladesh address via Nominatim
  const handlePlaceSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim();
    if (!q) return;
    const ql = q.toLowerCase();

    // 1. Check local Uttara sectors & Bangladesh zones first (instant)
    const localZone = BANGLADESH_MAP_ZONES.find(
      (z) => z.name.toLowerCase().includes(ql) || z.area.toLowerCase().includes(ql) || z.district.toLowerCase().includes(ql)
    );
    if (localZone) {
      flyToLocation(localZone.lat, localZone.lng, 16);
      setSearchStatus(`Jumped to ${localZone.name}`);
      return;
    }

    // 2. Check local Uttara major roads
    const localRoad = UTTARA_MAJOR_ROADS.find((r) => r.name.toLowerCase().includes(ql));
    if (localRoad) {
      const mid = localRoad.coords[Math.floor(localRoad.coords.length / 2)];
      flyToLocation(mid[0], mid[1], 16);
      setSearchStatus(`Jumped to ${localRoad.name}`);
      return;
    }

    // 3. Fallback to OpenStreetMap Nominatim search in Bangladesh
    try {
      setSearchStatus('Searching Bangladesh map...');
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&countrycodes=bd&limit=1&q=${encodeURIComponent(q)}`
      );
      const data = (await res.json()) as Array<{ lat: string; lon: string; display_name: string }>;
      if (data && data.length > 0) {
        flyToLocation(parseFloat(data[0].lat), parseFloat(data[0].lon), 16);
        setSearchStatus(data[0].display_name.split(',').slice(0, 2).join(','));
      } else {
        setSearchStatus('Place not found in Bangladesh.');
      }
    } catch {
      setSearchStatus('Offline search: try "Sector 7", "Diabari", "Gulshan", "Sylhet".');
    }
  };

  const handleExportGeoJson = () => {
    if (!selectedDrop) return;
    const gf = selectedDrop.project.floors[0];
    if (!gf) return;
    const cx = gf.bounds.minX + gf.bounds.widthM / 2;
    const cy = gf.bounds.minY + gf.bounds.heightM / 2;
    const toLngLat = (p: Point2D) => {
      const [lat, lng] = metersToLatLng(
        selectedDrop.lat,
        selectedDrop.lng,
        p.x - cx,
        p.y - cy,
        selectedDrop.rotationDeg,
        selectedDrop.scaleFactor
      );
      return [lng, lat];
    };
    const geojson = {
      type: 'FeatureCollection',
      features: gf.walls.map((w) => ({
        type: 'Feature',
        properties: { id: w.id, layer: w.layer, isExterior: Boolean(w.isExterior) },
        geometry: { type: 'LineString', coordinates: [toLngLat(w.start), toLngLat(w.end)] },
      })),
    };
    const blob = new Blob([JSON.stringify(geojson, null, 2)], { type: 'application/geo+json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${selectedDrop.project.name.replace(/\s+/g, '_')}_site_map.geojson`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const gfPreview = activeProject.floors[0];

  return (
    <div className="bg-[#0D1117] text-slate-200 lg:h-[calc(100vh-74px)] flex flex-col lg:flex-row overflow-hidden">
      {/* Left Control Sidebar */}
      <div className="w-full lg:w-[345px] bg-[#161B22] border-b lg:border-b-0 lg:border-r border-slate-800 p-4 space-y-3.5 overflow-y-auto shrink-0">
        <div>
          <div className="inline-flex items-center gap-1.5 text-[11px] font-mono text-emerald-400 uppercase font-semibold">
            <MapPin className="w-3.5 h-3.5" />
            GIS CAD-to-Map Dropper
          </div>
          <h1 className="font-display text-lg font-bold text-white mt-0.5">
            Drop AutoCAD Project on Map
          </h1>
          <p className="text-xs text-slate-400 mt-0.5 leading-relaxed">
            Drag a blueprint onto any Uttara plot or click the map to drop. Toggle{' '}
            <strong className="text-slate-200">Hybrid / Roads &amp; Places</strong> to view clear street names, sectors &amp; country borders.
          </p>
        </div>

        {/* Place & Road Search Box */}
        <form onSubmit={handlePlaceSearch} className="space-y-1">
          <div className="relative flex items-center">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search place, road, sector (e.g. Sector 11, Gulshan)..."
              className="w-full bg-[#0D1117] border border-slate-700 rounded-lg pl-8 pr-16 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 focus:border-sky-500 focus:outline-none"
            />
            <button
              type="submit"
              className="absolute right-1 px-2 py-1 rounded bg-sky-600 hover:bg-sky-500 text-[11px] font-semibold text-white cursor-pointer"
            >
              Go
            </button>
          </div>
          {searchStatus && <div className="text-[11px] font-mono text-sky-400 truncate">{searchStatus}</div>}
        </form>

        {/* Draggable Active AutoCAD Project Card */}
        <div
          draggable
          onDragStart={(e) => {
            e.dataTransfer.setData('text/cad-typology', '');
            e.dataTransfer.effectAllowed = 'copy';
          }}
          className="rounded-xl bg-[#0D1117] border-2 border-dashed border-sky-500/60 hover:border-sky-400 p-3 cursor-grab active:cursor-grabbing transition-colors"
        >
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded bg-sky-500/20 text-sky-300 font-semibold">
              Drag CAD onto Map
            </span>
            <GripVertical className="w-4 h-4 text-slate-500" />
          </div>
          <div className="text-xs font-bold text-white truncate">{activeProject.name}</div>
          <div className="text-[11px] font-mono text-slate-400 mt-0.5">
            {gfPreview ? `${gfPreview.bounds.widthM.toFixed(1)}m × ${gfPreview.bounds.heightM.toFixed(1)}m` : ''} ·{' '}
            {activeProject.floors.length} Floors · {activeProject.occupancyClass.toUpperCase()}
          </div>
        </div>

        {/* Quick Drag-and-Drop RAJUK Uttara Typology Cards */}
        <div>
          <div className="text-[11px] font-mono uppercase text-slate-400 mb-1.5">
            Drag RAJUK Building Preset onto Plot
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            {(
              [
                { id: 'mall', label: 'Mall', icon: ShoppingBag },
                { id: 'market', label: 'Market', icon: Store },
                { id: 'school', label: 'School', icon: GraduationCap },
              ] as const
            ).map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.id}
                  draggable
                  onDragStart={(e) => {
                    e.dataTransfer.setData('text/cad-typology', item.id);
                    e.dataTransfer.effectAllowed = 'copy';
                  }}
                  className="rounded-lg bg-[#0D1117] border border-slate-700 hover:border-emerald-500 p-2 text-center cursor-grab active:cursor-grabbing transition-colors"
                >
                  <Icon className="w-4 h-4 mx-auto text-emerald-400 mb-1" />
                  <div className="text-[11px] font-medium text-slate-200">{item.label}</div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Selected Dropped Footprint Transform Controls */}
        {selectedDrop && (
          <div className="rounded-xl bg-[#0D1117] border border-slate-800 p-3 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-mono uppercase text-sky-400 font-semibold flex items-center gap-1.5">
                <Compass className="w-3.5 h-3.5" />
                Placed CAD Controls
              </span>
              {droppedItems.length > 1 && (
                <button
                  type="button"
                  onClick={() => {
                    const next = droppedItems.filter((d) => d.id !== selectedDrop.id);
                    setDroppedItems(next);
                    setSelectedDropId(next[0]?.id ?? '');
                  }}
                  className="text-rose-400 hover:text-rose-300 cursor-pointer"
                  title="Remove placed footprint"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="text-[11px] font-mono text-slate-400">
              GPS: <span className="text-slate-200">{selectedDrop.lat.toFixed(5)}, {selectedDrop.lng.toFixed(5)}</span>
            </div>

            <div>
              <label className="flex justify-between text-xs font-mono text-slate-300 mb-1">
                <span className="flex items-center gap-1">
                  <RotateCw className="w-3 h-3 text-sky-400" /> Road Alignment
                </span>
                <span className="text-sky-300">{selectedDrop.rotationDeg}°</span>
              </label>
              <input
                type="range"
                min={0}
                max={360}
                value={selectedDrop.rotationDeg}
                onChange={(e) => {
                  const rot = Number(e.target.value);
                  setDroppedItems((prev) =>
                    prev.map((d) => (d.id === selectedDrop.id ? { ...d, rotationDeg: rot } : d))
                  );
                }}
                className="w-full accent-sky-500"
              />
            </div>

            <div>
              <label className="flex justify-between text-xs font-mono text-slate-300 mb-1">
                <span>Plot Fit Scale</span>
                <span className="text-sky-300">{Math.round(selectedDrop.scaleFactor * 100)}%</span>
              </label>
              <input
                type="range"
                min={0.5}
                max={2.0}
                step={0.05}
                value={selectedDrop.scaleFactor}
                onChange={(e) => {
                  const sc = Number(e.target.value);
                  setDroppedItems((prev) =>
                    prev.map((d) => (d.id === selectedDrop.id ? { ...d, scaleFactor: sc } : d))
                  );
                }}
                className="w-full accent-sky-500"
              />
            </div>

            {caabInfo && (
              <div className="rounded-lg bg-amber-500/10 border border-amber-500/30 p-2 text-[11px] space-y-0.5">
                <div className="font-mono font-semibold text-amber-300 flex items-center gap-1.5">
                  <Plane className="w-3.5 h-3.5" />
                  CAAB Funnel: {caabInfo.distanceToRunwayKm} km from HSIA
                </div>
                <div className="text-slate-300">
                  Max Height: <strong className="text-white">{caabInfo.maxHeightM} m</strong> · {caabInfo.zoneLabel}
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-2 pt-0.5">
              <button
                type="button"
                onClick={() => onOpenInCad(selectedDrop.project)}
                className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium inline-flex items-center justify-center gap-1 cursor-pointer"
              >
                <Layers className="w-3.5 h-3.5" /> Edit CAD
              </button>
              <button
                type="button"
                onClick={() => onRunAudit(selectedDrop.project)}
                className="px-2.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold inline-flex items-center justify-center gap-1 cursor-pointer"
              >
                <FileCheck2 className="w-3.5 h-3.5" /> Audit
              </button>
            </div>
            <button
              type="button"
              onClick={handleExportGeoJson}
              className="w-full px-2.5 py-1.5 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/40 text-emerald-300 text-xs font-mono inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" /> Export Site GeoJSON
            </button>
          </div>
        )}

        {/* Quick Scale Views: Bangladesh Country Border / Dhaka / Uttara */}
        <div>
          <div className="text-[11px] font-mono uppercase text-slate-400 mb-1.5 flex items-center gap-1.5">
            <Globe className="w-3.5 h-3.5 text-rose-400" />
            Map Scale &amp; Borders
          </div>
          <div className="grid grid-cols-3 gap-1.5 mb-2.5">
            <button
              type="button"
              onClick={() => flyToLocation(23.75, 90.35, 7)}
              className="px-2 py-1.5 rounded bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/40 text-rose-200 text-[11px] font-semibold cursor-pointer"
            >
              Bangladesh
            </button>
            <button
              type="button"
              onClick={() => flyToLocation(23.79, 90.40, 12)}
              className="px-2 py-1.5 rounded bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/40 text-sky-200 text-[11px] font-semibold cursor-pointer"
            >
              Dhaka Metro
            </button>
            <button
              type="button"
              onClick={() => flyToLocation(23.8726, 90.3975, 16)}
              className="px-2 py-1.5 rounded bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-emerald-200 text-[11px] font-semibold cursor-pointer"
            >
              Uttara Plots
            </button>
          </div>

          <div className="text-[11px] font-mono uppercase text-slate-400 mb-1.5 flex items-center gap-1.5">
            <LocateFixed className="w-3.5 h-3.5 text-sky-400" />
            RAJUK Uttara Sectors
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            {UTTARA_SECTORS.map((s) => (
              <button
                key={s.sectorId}
                type="button"
                onClick={() => flyToLocation(s.lat, s.lng, 16)}
                className="text-left px-2 py-1.5 rounded bg-[#0D1117] hover:bg-slate-800 border border-slate-800 text-[11px] text-slate-300 cursor-pointer truncate"
              >
                {s.name.split('(')[0].trim()}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Right Full-Height Interactive Leaflet Map Canvas */}
      <div
        className={`flex-1 relative h-[600px] lg:h-full w-full ${
          isDragOver ? 'ring-4 ring-inset ring-emerald-400' : ''
        }`}
        onDragOver={(e) => {
          e.preventDefault();
          e.dataTransfer.dropEffect = 'copy';
          setIsDragOver(true);
        }}
        onDragLeave={() => setIsDragOver(false)}
        onDrop={handleMapDrop}
      >
        {/* Top Floating Map Style & Layer Bar */}
        <div className="absolute top-3 left-3 right-3 z-[400] flex flex-wrap items-center justify-between gap-2 pointer-events-none">
          {/* Basemap Switcher */}
          <div className="pointer-events-auto flex items-center gap-1 bg-[#161B22]/95 backdrop-blur border border-slate-700 rounded-xl p-1 shadow-xl text-xs">
            {(
              [
                { id: 'hybrid', label: 'Hybrid (Sat + Roads)', icon: Satellite },
                { id: 'voyager', label: 'Roads & Places', icon: MapIcon },
                { id: 'osm', label: 'OSM Detail', icon: Globe },
                { id: 'dark', label: 'Dark GIS', icon: Layers },
              ] as const
            ).map((style) => {
              const Icon = style.icon;
              return (
                <button
                  key={style.id}
                  type="button"
                  onClick={() => setMapStyle(style.id)}
                  className={`px-2.5 py-1.5 rounded-lg inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                    mapStyle === style.id
                      ? 'bg-blue-600 text-white font-semibold shadow-xs'
                      : 'text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">{style.label}</span>
                </button>
              );
            })}
          </div>

          {/* Overlays & Drop Mode Toggles */}
          <div className="pointer-events-auto flex flex-wrap items-center gap-1.5 bg-[#161B22]/95 backdrop-blur border border-slate-700 rounded-xl p-1 shadow-xl text-xs">
            <button
              type="button"
              onClick={() => setClickDropMode((v) => !v)}
              className={`px-2.5 py-1.5 rounded-lg inline-flex items-center gap-1 cursor-pointer ${
                clickDropMode ? 'bg-emerald-600 text-white font-semibold' : 'bg-slate-800 text-slate-300'
              }`}
            >
              <MapPin className="w-3.5 h-3.5" />
              Click-to-Drop: {clickDropMode ? 'ON' : 'OFF'}
            </button>
            <button
              type="button"
              onClick={() => setShowBordersAndRoads((v) => !v)}
              className={`px-2.5 py-1.5 rounded-lg cursor-pointer ${
                showBordersAndRoads
                  ? 'bg-rose-500/20 text-rose-200 border border-rose-500/40 font-medium'
                  : 'bg-slate-800 text-slate-400'
              }`}
            >
              Borders &amp; Roads
            </button>
            <button
              type="button"
              onClick={() => setShowSetbackRing((v) => !v)}
              className={`px-2.5 py-1.5 rounded-lg cursor-pointer ${
                showSetbackRing
                  ? 'bg-amber-500/20 text-amber-200 border border-amber-500/40 font-medium'
                  : 'bg-slate-800 text-slate-400'
              }`}
            >
              Setbacks
            </button>
            <button
              type="button"
              onClick={() => setShowZones((v) => !v)}
              className={`px-2.5 py-1.5 rounded-lg cursor-pointer ${
                showZones
                  ? 'bg-sky-500/20 text-sky-200 border border-sky-500/40 font-medium'
                  : 'bg-slate-800 text-slate-400'
              }`}
            >
              RAJUK Zones
            </button>
          </div>
        </div>

        {/* Bottom-Right Map Legend Card (above Zoom controls) */}
        <div className="hidden sm:flex absolute bottom-24 right-3 z-[400] flex-col gap-1 bg-[#161B22]/90 backdrop-blur border border-slate-700 rounded-xl px-3 py-2 text-[10px] font-mono text-slate-300 shadow-lg pointer-events-none">
          <div className="flex items-center gap-2">
            <span className="w-4 h-0.5 bg-rose-500 inline-block border-b border-dashed border-rose-400" />
            <span>Country Border (BD)</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="w-4 h-0.5 bg-amber-400 inline-block" />
            <span>Highway / RAJUK Setback</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="w-4 h-0.5 bg-sky-400 inline-block" />
            <span>Uttara Arterial &amp; Sector</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="w-3 h-3 rounded-sm bg-sky-500/50 border border-white inline-block" />
            <span>Dropped AutoCAD Plan</span>
          </div>
        </div>

        {/* Drag Drop Overlay Hint */}
        {isDragOver && (
          <div className="pointer-events-none absolute inset-0 z-[450] bg-emerald-500/15 flex items-center justify-center">
            <div className="px-5 py-3 rounded-2xl bg-[#0D1117]/95 border border-emerald-400 text-emerald-300 font-mono text-sm font-bold shadow-xl">
              Release to Drop AutoCAD Building onto Plot
            </div>
          </div>
        )}

        <div ref={mapContainerRef} className="w-full h-full" />
      </div>
    </div>
  );
}
