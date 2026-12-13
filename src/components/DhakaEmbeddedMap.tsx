import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Globe, Map as MapIcon, MapPin, RotateCw, Satellite, Search } from 'lucide-react';
import {
  DHAKA_RAJUK_ZONES,
  distanceKm,
  KATHA_TO_SQM,
  type RajukBuildingTypology,
  type UttaraSectorProfile,
} from '../engine/rajukUttaraPolicy';

interface DhakaEmbeddedMapProps {
  selectedZone: UttaraSectorProfile;
  typology: RajukBuildingTypology;
  plotKatha: number;
  proposedFloors: number;
  setbacks: { frontM: number; rearM: number; sideM: number };
  onSelectZoneById: (sectorId: string) => void;
}

type MapStyleMode = 'hybrid' | 'voyager' | 'osm';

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

function metersToLatLng(
  originLat: number,
  originLng: number,
  dxMeters: number,
  dyMeters: number,
  rotationDeg: number
): [number, number] {
  const rad = (rotationDeg * Math.PI) / 180;
  const rx = dxMeters * Math.cos(rad) - dyMeters * Math.sin(rad);
  const ry = dxMeters * Math.sin(rad) + dyMeters * Math.cos(rad);
  const dLat = ry / 111320;
  const dLng = rx / (111320 * Math.cos((originLat * Math.PI) / 180));
  return [originLat + dLat, originLng + dLng];
}

function findNearestDhakaZone(lat: number, lng: number): UttaraSectorProfile {
  let best = DHAKA_RAJUK_ZONES[0];
  let bestDist = Infinity;
  for (const z of DHAKA_RAJUK_ZONES) {
    const d = distanceKm(lat, lng, z.lat, z.lng);
    if (d < bestDist) {
      bestDist = d;
      best = z;
    }
  }
  return best;
}

export function DhakaEmbeddedMap({
  selectedZone,
  typology,
  plotKatha,
  proposedFloors,
  setbacks,
  onSelectZoneById,
}: DhakaEmbeddedMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const baseGroupRef = useRef<L.LayerGroup | null>(null);
  const zonesGroupRef = useRef<L.LayerGroup | null>(null);
  const cadGroupRef = useRef<L.LayerGroup | null>(null);

  const [mapStyle, setMapStyle] = useState<MapStyleMode>('hybrid');
  const [pinPos, setPinPos] = useState<{ lat: number; lng: number }>({
    lat: selectedZone.lat,
    lng: selectedZone.lng,
  });
  const [rotationDeg, setRotationDeg] = useState<number>(0);
  const [searchText, setSearchText] = useState<string>('');

  // Sync pin & fly map whenever the user changes the Dhaka zone dropdown!
  const lastZoneIdRef = useRef<string>(selectedZone.sectorId);
  useEffect(() => {
    if (lastZoneIdRef.current !== selectedZone.sectorId) {
      lastZoneIdRef.current = selectedZone.sectorId;
      setPinPos({ lat: selectedZone.lat, lng: selectedZone.lng });
      mapRef.current?.flyTo([selectedZone.lat, selectedZone.lng], 16, { duration: 0.75 });
    }
  }, [selectedZone]);

  // Initialize Leaflet Map
  useEffect(() => {
    const el = containerRef.current;
    if (!el || mapRef.current) return;

    const map = L.map(el, {
      center: [selectedZone.lat, selectedZone.lng],
      zoom: 16,
      zoomControl: true,
    });
    L.control.scale({ position: 'bottomleft', imperial: true, metric: true }).addTo(map);

    baseGroupRef.current = L.layerGroup().addTo(map);
    zonesGroupRef.current = L.layerGroup().addTo(map);
    cadGroupRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    const ro = new ResizeObserver(() => map.invalidateSize());
    ro.observe(el);
    setTimeout(() => map.invalidateSize(), 150);

    return () => {
      ro.disconnect();
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // Click anywhere on map -> drop CAD building & auto-switch to nearest Dhaka RAJUK zone!
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const handleClick = (e: L.LeafletMouseEvent) => {
      const { lat, lng } = e.latlng;
      setPinPos({ lat, lng });
      const nearest = findNearestDhakaZone(lat, lng);
      lastZoneIdRef.current = nearest.sectorId;
      onSelectZoneById(nearest.sectorId);
    };
    map.on('click', handleClick);
    return () => {
      map.off('click', handleClick);
    };
  }, [onSelectZoneById]);

  // Basemap layers (Hybrid Satellite + Roads + Borders / Voyager / OSM)
  useEffect(() => {
    const group = baseGroupRef.current;
    if (!group) return;
    group.clearLayers();

    if (mapStyle === 'hybrid') {
      L.tileLayer(
        'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
        { maxZoom: 19, attribution: 'Tiles &copy; Esri' }
      ).addTo(group);
      L.tileLayer(
        'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Transportation/MapServer/tile/{z}/{y}/{x}',
        { maxZoom: 19, opacity: 0.92 }
      ).addTo(group);
      L.tileLayer(
        'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}',
        { maxZoom: 19, opacity: 1.0 }
      ).addTo(group);
    } else if (mapStyle === 'voyager') {
      L.tileLayer(
        'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png',
        { maxZoom: 20, attribution: '&copy; OpenStreetMap &copy; CARTO' }
      ).addTo(group);
    } else {
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        attribution: '&copy; OpenStreetMap contributors',
      }).addTo(group);
    }
  }, [mapStyle]);

  // Render Bangladesh Country Border + All 22 Dhaka RAJUK Zone Markers
  useEffect(() => {
    const group = zonesGroupRef.current;
    if (!group) return;
    group.clearLayers();

    L.polyline(BANGLADESH_BORDER_COORDS, {
      color: '#ef4444',
      weight: 2.5,
      dashArray: '8 5',
      opacity: 0.85,
    }).addTo(group);

    for (const z of DHAKA_RAJUK_ZONES) {
      const isCurrent = z.sectorId === selectedZone.sectorId;
      const m = L.circleMarker([z.lat, z.lng], {
        radius: isCurrent ? 7 : 5,
        color: '#ffffff',
        fillColor: isCurrent ? '#10b981' : '#38bdf8',
        fillOpacity: 0.9,
        weight: 2,
      }).addTo(group);
      m.bindTooltip(z.name, { direction: 'top' });
      m.on('click', (ev) => {
        L.DomEvent.stopPropagation(ev);
        setPinPos({ lat: z.lat, lng: z.lng });
        lastZoneIdRef.current = z.sectorId;
        onSelectZoneById(z.sectorId);
        mapRef.current?.flyTo([z.lat, z.lng], 16, { duration: 0.6 });
      });
    }
  }, [selectedZone.sectorId, onSelectZoneById]);

  // Render Live Metric-Scaled AutoCAD Footprint + Setback Ring at pinPos
  useEffect(() => {
    const group = cadGroupRef.current;
    if (!group) return;
    group.clearLayers();

    const plotAreaSqm = plotKatha * KATHA_TO_SQM;
    const aspect = typology === 'mall' || typology === 'school' ? 1.35 : 1.2;
    const plotW = Math.sqrt(plotAreaSqm * aspect);
    const plotD = plotAreaSqm / plotW;
    const bldgW = Math.max(8, plotW - setbacks.sideM * 2);
    const bldgD = Math.max(8, plotD - setbacks.frontM - setbacks.rearM);

    const toGeo = (dx: number, dy: number) =>
      metersToLatLng(pinPos.lat, pinPos.lng, dx, dy, rotationDeg);

    // 1. Plot + RAJUK Setback Boundary (Amber Dashed)
    L.polygon(
      [
        toGeo(-plotW / 2, -plotD / 2),
        toGeo(plotW / 2, -plotD / 2),
        toGeo(plotW / 2, plotD / 2),
        toGeo(-plotW / 2, plotD / 2),
      ],
      {
        color: '#f59e0b',
        weight: 2,
        dashArray: '6 4',
        fillColor: '#f59e0b',
        fillOpacity: 0.12,
      }
    ).addTo(group);

    // 2. Building CAD Footprint (Cyan + White Exterior Walls)
    L.polygon(
      [
        toGeo(-bldgW / 2, -bldgD / 2),
        toGeo(bldgW / 2, -bldgD / 2),
        toGeo(bldgW / 2, bldgD / 2),
        toGeo(-bldgW / 2, bldgD / 2),
      ],
      {
        color: '#ffffff',
        weight: 2.5,
        fillColor: '#0ea5e9',
        fillOpacity: 0.45,
      }
    ).addTo(group);

    // 3. Internal Structural CAD Bay Grid Lines
    for (let i = -1; i <= 1; i++) {
      L.polyline([toGeo((i * bldgW) / 4, -bldgD / 2), toGeo((i * bldgW) / 4, bldgD / 2)], {
        color: '#e0f2fe',
        weight: 1.1,
        opacity: 0.85,
      }).addTo(group);
    }
    L.polyline([toGeo(-bldgW / 2, 0), toGeo(bldgW / 2, 0)], {
      color: '#e0f2fe',
      weight: 1.3,
      opacity: 0.9,
    }).addTo(group);

    // 4. Draggable Center Pin
    const icon = L.divIcon({
      className: 'cad-map-anchor',
      html: `<div style="width:24px;height:24px;border-radius:9999px;background:#2563eb;border:2px solid #fff;box-shadow:0 2px 8px rgba(0,0,0,0.5);display:flex;align-items:center;justify-content:center;color:#fff;font-size:11px;font-weight:700;cursor:grab;">⊕</div>`,
      iconSize: [24, 24],
      iconAnchor: [12, 12],
    });
    const marker = L.marker([pinPos.lat, pinPos.lng], { draggable: true, icon }).addTo(group);
    marker.bindTooltip(
      `${typology.toUpperCase()} (${bldgW.toFixed(1)}m × ${bldgD.toFixed(1)}m · ${proposedFloors}F) — ${selectedZone.name.split('(')[0].trim()}`,
      { direction: 'top', offset: [0, -14] }
    );
    marker.on('dragend', () => {
      const ll = marker.getLatLng();
      setPinPos({ lat: ll.lat, lng: ll.lng });
      const nearest = findNearestDhakaZone(ll.lat, ll.lng);
      lastZoneIdRef.current = nearest.sectorId;
      onSelectZoneById(nearest.sectorId);
    });
  }, [pinPos, rotationDeg, plotKatha, typology, proposedFloors, setbacks, selectedZone.name, onSelectZoneById]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchText.trim().toLowerCase();
    if (!q) return;
    const match = DHAKA_RAJUK_ZONES.find(
      (z) => z.name.toLowerCase().includes(q) || z.sectorId.toLowerCase().includes(q)
    );
    if (match) {
      setPinPos({ lat: match.lat, lng: match.lng });
      lastZoneIdRef.current = match.sectorId;
      onSelectZoneById(match.sectorId);
      mapRef.current?.flyTo([match.lat, match.lng], 16, { duration: 0.7 });
    }
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
      {/* Map Header Controls */}
      <div className="px-4 py-3 bg-[#0D1117] text-slate-100 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2">
          <MapPin className="w-4 h-4 text-emerald-400 shrink-0" />
          <div>
            <div className="text-sm font-bold text-white leading-tight">
              Interactive Dhaka CAD Plot Map — {selectedZone.name.split('(')[0].trim()}
            </div>
            <div className="text-[11px] font-mono text-slate-400">
              Click any plot on the map or drag ⊕ to move your CAD footprint · GPS {pinPos.lat.toFixed(5)}, {pinPos.lng.toFixed(5)}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <form onSubmit={handleSearch} className="relative flex items-center">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 pointer-events-none" />
            <input
              type="text"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder="Jump to Rampura, Gulshan, Uttara..."
              className="w-48 sm:w-56 bg-[#161B22] border border-slate-700 rounded-lg pl-8 pr-2 py-1 text-xs text-slate-100 placeholder:text-slate-500 focus:border-sky-500 focus:outline-none"
            />
          </form>

          <div className="flex items-center bg-[#161B22] border border-slate-700 rounded-lg p-0.5 text-[11px]">
            {(
              [
                { id: 'hybrid', label: 'Hybrid', icon: Satellite },
                { id: 'voyager', label: 'Roads', icon: MapIcon },
                { id: 'osm', label: 'OSM', icon: Globe },
              ] as const
            ).map((s) => {
              const Icon = s.icon;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setMapStyle(s.id)}
                  className={`px-2 py-1 rounded inline-flex items-center gap-1 cursor-pointer ${
                    mapStyle === s.id ? 'bg-blue-600 text-white font-semibold' : 'text-slate-300 hover:text-white'
                  }`}
                >
                  <Icon className="w-3 h-3" />
                  {s.label}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-1.5 bg-[#161B22] border border-slate-700 rounded-lg px-2 py-1 text-[11px] font-mono">
            <RotateCw className="w-3 h-3 text-sky-400" />
            <input
              type="range"
              min={0}
              max={360}
              value={rotationDeg}
              onChange={(e) => setRotationDeg(Number(e.target.value))}
              className="w-16 accent-sky-500"
              title="Rotate CAD Building Footprint"
            />
            <span className="text-sky-300 w-7">{rotationDeg}°</span>
          </div>
        </div>
      </div>

      {/* Live Leaflet Canvas */}
      <div ref={containerRef} className="w-full h-[390px] sm:h-[430px]" />
    </div>
  );
}
