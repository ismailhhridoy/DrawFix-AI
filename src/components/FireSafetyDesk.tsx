import { useMemo, useState } from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  Box,
  CheckCircle2,
  ClipboardCopy,
  Download,
  Flame,
  ShieldAlert,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import {
  buildCorrectionChecklist,
  OCCUPANCY_PROFILES,
  runFireSafetyAudit,
  type TargetOccupancy,
} from '../engine/fireSafetyAudit';
import { SAMPLE_BUILDINGS, type SampleBuildingMeta } from '../engine/sampleDxf';
import type { BuildingProject, ComplianceAudit } from '../types/plan';

interface FireSafetyDeskProps {
  project: BuildingProject | null;
  audit: ComplianceAudit | null;
  onLoadSample: (sample: SampleBuildingMeta) => void;
  onGoToUpload: () => void;
  onOpen3D: () => void;
}

const OCCUPANCY_LIST = Object.values(OCCUPANCY_PROFILES);

export function FireSafetyDesk({
  project,
  audit,
  onLoadSample,
  onGoToUpload,
  onOpen3D,
}: FireSafetyDeskProps) {
  const [targetOccupancy, setTargetOccupancy] = useState<TargetOccupancy>('restaurant');
  const [sprinklered, setSprinklered] = useState<boolean>(
    Boolean(project?.siteContext?.sprinklered)
  );
  const [convertFromFloor, setConvertFromFloor] = useState<number>(0);
  const [checklistLang, setChecklistLang] = useState<'en' | 'bn'>('en');
  const [copied, setCopied] = useState<boolean>(false);

  const baileySample = useMemo(
    () => SAMPLE_BUILDINGS.find((s) => s.id === 'bailey-road-conversion') ?? SAMPLE_BUILDINGS[0],
    []
  );

  const report = useMemo(() => {
    if (!project) return null;
    return runFireSafetyAudit(project, audit, {
      target: targetOccupancy,
      sprinklered,
      convertFromFloor,
    });
  }, [project, audit, targetOccupancy, sprinklered, convertFromFloor]);

  const checklistText = useMemo(
    () => (report ? buildCorrectionChecklist(report, checklistLang) : ''),
    [report, checklistLang]
  );

  const handleCopyChecklist = async () => {
    if (!checklistText) return;
    try {
      await navigator.clipboard.writeText(checklistText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard blocked
    }
  };

  const handleDownloadChecklist = () => {
    if (!checklistText || !report) return;
    const blob = new Blob([checklistText], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${report.projectName.replace(/\s+/g, '_')}_BNBC2020_Fire_Checklist.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="max-w-[1400px] mx-auto px-4 sm:px-8 py-6 space-y-6">
      {/* Hero Banner */}
      <div className="rounded-2xl bg-[#11131B] text-slate-100 border border-slate-800 p-6 shadow-lg">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-rose-500/15 border border-rose-400/30 text-rose-300 text-xs font-mono">
              <Flame className="w-3.5 h-3.5" />
              BNBC 2020 PART 4 · FIRE-TRAP &amp; CHANGE-OF-OCCUPANCY PRE-COMPLIANCE
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white">
              Urban Fire-Safety &amp; Illegal Conversion Audit
            </h1>
            <p className="text-slate-400 text-sm max-w-3xl">
              Built to catch <strong className="text-slate-200">design-stage fire traps</strong> across
              Dhaka &amp; Chattogram — single-staircase residential buildings converted into crowded
              restaurants, coaching centres, clinics, or retail hubs, blocked exits, and kitchens/LPG
              cylinders sitting next to the only escape stair.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => onLoadSample(baileySample)}
              className="px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer transition-colors"
            >
              <AlertOctagon className="w-4 h-4" />
              Load Bailey Road Fire-Trap Demo
            </button>
            <button
              type="button"
              onClick={onGoToUpload}
              className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-100 text-sm font-medium inline-flex items-center gap-2 cursor-pointer transition-colors"
            >
              <Upload className="w-4 h-4" />
              Upload DXF Plan
            </button>
            {project && (
              <button
                type="button"
                onClick={onOpen3D}
                className="px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer transition-colors"
              >
                <Box className="w-4 h-4" />
                3D Evacuation Sim
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Empty State if no DXF loaded yet */}
      {!project || !report ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center space-y-4">
          <ShieldAlert className="w-12 h-12 text-rose-500 mx-auto" />
          <h2 className="font-display text-xl font-bold text-slate-900">
            No Floor Plan Loaded Yet
          </h2>
          <p className="text-sm text-slate-600 max-w-xl mx-auto">
            Upload an AutoCAD <code>.DXF</code> floor plan or load the{' '}
            <strong>Bailey Road 4-Storey Commercial Conversion</strong> demo to inspect
            single-staircase traps, occupant load vs. stair width, hazard proximity, and export a
            BNBC 2020 correction checklist.
          </p>
          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => onLoadSample(baileySample)}
              className="px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-sm font-semibold cursor-pointer"
            >
              Test Bailey Road Fire-Trap Demo
            </button>
            <button
              type="button"
              onClick={onGoToUpload}
              className="px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold cursor-pointer"
            >
              Upload Your DXF Drawing
            </button>
          </div>
        </div>
      ) : (
        <>
          {/* Scenario Controls + Verdict Banner */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Left: Change-of-Occupancy Controls */}
            <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-5 space-y-4 shadow-xs">
              <div className="border-b border-slate-100 pb-2.5">
                <h2 className="font-display font-bold text-slate-900 text-base">
                  Change-of-Occupancy &amp; Conversion Simulator
                </h2>
                <p className="text-xs text-slate-500">
                  Test whether <strong>{project.name}</strong> legally supports a higher-density
                  commercial use under BNBC 2020 Part 4.
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Proposed Occupancy Use
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {OCCUPANCY_LIST.map((occ) => {
                    const active = targetOccupancy === occ.id;
                    return (
                      <button
                        key={occ.id}
                        type="button"
                        onClick={() => setTargetOccupancy(occ.id)}
                        className={`text-left px-3 py-2 rounded-lg border text-xs transition-colors cursor-pointer ${
                          active
                            ? 'bg-rose-50 border-rose-500 text-rose-900 font-semibold'
                            : 'bg-slate-50 border-slate-200 text-slate-700 hover:border-slate-300'
                        }`}
                      >
                        <div>{occ.label}</div>
                        <div className="text-[10px] font-mono text-slate-500">
                          {occ.areaPerPersonM2} m²/person · stair ≥ {occ.minStairWidthM}m
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 pt-1">
                <label className="text-xs space-y-1">
                  <span className="font-semibold text-slate-700">Converted Floors</span>
                  <select
                    value={convertFromFloor}
                    onChange={(e) => setConvertFromFloor(Number(e.target.value))}
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                  >
                    <option value={0}>All floors (GF upward)</option>
                    {project.floors.length > 1 && (
                      <option value={1}>Upper floors only (L2 upward)</option>
                    )}
                  </select>
                </label>

                <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 pt-5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={sprinklered}
                    onChange={(e) => setSprinklered(e.target.checked)}
                    className="accent-rose-600 w-4 h-4"
                  />
                  Automatic Sprinklers Installed
                </label>
              </div>
            </div>

            {/* Right: Verdict + Risk Score + Floor Summary Table */}
            <div className="lg:col-span-7 space-y-4">
              {/* Verdict Strip */}
              <div
                className={`rounded-2xl border p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                  report.verdict === 'FIRE_TRAP'
                    ? 'bg-rose-50 border-rose-300 text-rose-950'
                    : report.verdict === 'NEEDS_CORRECTION'
                      ? 'bg-amber-50 border-amber-300 text-amber-950'
                      : 'bg-emerald-50 border-emerald-300 text-emerald-950'
                }`}
              >
                <div className="flex items-start gap-3">
                  {report.verdict === 'FIRE_TRAP' ? (
                    <AlertOctagon className="w-8 h-8 text-rose-600 shrink-0" />
                  ) : report.verdict === 'NEEDS_CORRECTION' ? (
                    <AlertTriangle className="w-8 h-8 text-amber-600 shrink-0" />
                  ) : (
                    <ShieldCheck className="w-8 h-8 text-emerald-600 shrink-0" />
                  )}
                  <div>
                    <div className="text-xs font-mono uppercase font-bold tracking-wide">
                      Pre-Compliance Verdict · {report.targetOccupancy.bnbcGroup}
                    </div>
                    <div className="font-display text-2xl font-extrabold">
                      {report.verdict === 'FIRE_TRAP'
                        ? 'CRITICAL FIRE TRAP DETECTED'
                        : report.verdict === 'NEEDS_CORRECTION'
                          ? 'CORRECTIONS REQUIRED BEFORE PERMIT'
                          : 'PRE-CHECK PASSED'}
                    </div>
                    <div className="text-xs mt-1">
                      Est. Occupant Load: <strong>{report.totalOccupantLoad} people</strong> ·{' '}
                      {report.storeys} storeys ({report.buildingHeightM} m) ·{' '}
                      <strong>{report.failCount} fail</strong>, {report.warnCount} warn,{' '}
                      {report.passCount} pass
                    </div>
                  </div>
                </div>

                <div className="text-center bg-white/80 rounded-xl px-4 py-2.5 border border-black/10 shrink-0">
                  <div className="text-[10px] font-mono uppercase text-slate-500">Fire Risk</div>
                  <div className="text-2xl font-mono font-extrabold">{report.riskScore}/100</div>
                </div>
              </div>

              {/* Floor-by-Floor Egress Capacity Table */}
              <div className="bg-white rounded-2xl border border-slate-200 p-4 overflow-x-auto shadow-xs">
                <h3 className="font-display font-bold text-slate-900 text-sm mb-2.5">
                  Floor-by-Floor Occupant Load &amp; Egress Capacity
                </h3>
                <table className="w-full text-xs text-left">
                  <thead className="text-[11px] font-mono text-slate-500 border-b border-slate-200">
                    <tr>
                      <th className="py-1.5 pr-3">Floor</th>
                      <th className="py-1.5 pr-3">Area</th>
                      <th className="py-1.5 pr-3">Load</th>
                      <th className="py-1.5 pr-3">Stairs / Req</th>
                      <th className="py-1.5 pr-3">Stair Width</th>
                      <th className="py-1.5 pr-3">Max Travel</th>
                      <th className="py-1.5">Hazards Near Stair</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-mono">
                    {report.floors.map((f) => (
                      <tr key={f.floorIndex}>
                        <td className="py-2 pr-3 font-bold text-slate-900">{f.floorLabel}</td>
                        <td className="py-2 pr-3">{f.netAreaM2} m²</td>
                        <td className="py-2 pr-3 font-semibold">{f.occupantLoad} pax</td>
                        <td
                          className={`py-2 pr-3 font-semibold ${
                            f.stairsProvided < f.requiredExits ? 'text-rose-600' : 'text-emerald-700'
                          }`}
                        >
                          {f.stairsProvided} / {f.requiredExits}
                        </td>
                        <td
                          className={`py-2 pr-3 ${
                            f.minStairWidthM !== null && f.minStairWidthM < f.requiredStairWidthM
                              ? 'text-rose-600 font-semibold'
                              : 'text-slate-700'
                          }`}
                        >
                          {f.minStairWidthM !== null ? `${f.minStairWidthM}m` : 'None'} (req{' '}
                          {f.requiredStairWidthM}m)
                        </td>
                        <td
                          className={`py-2 pr-3 ${
                            f.worstTravelM > f.travelLimitM ? 'text-rose-600 font-semibold' : ''
                          }`}
                        >
                          {f.worstTravelM >= 0 ? `${f.worstTravelM}m` : '—'} / {f.travelLimitM}m
                        </td>
                        <td className="py-2 text-rose-600">
                          {f.hazards.length > 0 ? f.hazards.join(', ') : 'None'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* Findings + Exportable RAJUK / FSCD Correction Checklist */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Findings List */}
            <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-5 space-y-3 shadow-xs">
              <h3 className="font-display font-bold text-slate-900 text-base">
                BNBC 2020 Fire-Safety &amp; Egress Findings
              </h3>
              <div className="divide-y divide-slate-100">
                {report.checks.map((c) => (
                  <div key={c.id} className="py-3 space-y-1">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-start gap-2">
                        {c.status === 'FAIL' ? (
                          <AlertOctagon className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                        ) : c.status === 'WARN' ? (
                          <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                        ) : (
                          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                        )}
                        <div>
                          <div className="text-sm font-semibold text-slate-900">
                            <span className="font-mono text-xs px-1.5 py-0.5 rounded bg-slate-100 mr-1.5">
                              {c.floorLabel}
                            </span>
                            {c.title}
                          </div>
                          <div className="text-xs text-slate-500 font-mono mt-0.5">
                            Measured: <strong className="text-slate-800">{c.measured}</strong> · Limit:{' '}
                            {c.limit}
                          </div>
                        </div>
                      </div>
                      <span
                        className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded shrink-0 ${
                          c.status === 'FAIL'
                            ? 'bg-rose-100 text-rose-800'
                            : c.status === 'WARN'
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-emerald-100 text-emerald-800'
                        }`}
                      >
                        {c.status}
                      </span>
                    </div>
                    {c.status !== 'PASS' && (
                      <div className="pl-6 text-xs text-blue-900 bg-blue-50/70 rounded-lg px-2.5 py-1.5">
                        <strong>Fix:</strong> {checklistLang === 'bn' ? c.actionBn : c.action}
                        <span className="block text-[10px] font-mono text-slate-500 mt-0.5">
                          {c.clause} ({c.basis})
                        </span>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* Exportable Checklist */}
            <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-5 flex flex-col gap-3 shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-display font-bold text-slate-900 text-base">
                  RAJUK / FSCD Correction Checklist
                </h3>
                <div className="flex items-center gap-1 text-xs font-mono">
                  <button
                    type="button"
                    onClick={() => setChecklistLang('en')}
                    className={`px-2 py-1 rounded cursor-pointer ${
                      checklistLang === 'en' ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    EN
                  </button>
                  <button
                    type="button"
                    onClick={() => setChecklistLang('bn')}
                    className={`px-2 py-1 rounded cursor-pointer ${
                      checklistLang === 'bn' ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    বাংলা
                  </button>
                </div>
              </div>

              <textarea
                readOnly
                value={checklistText}
                rows={16}
                className="w-full flex-1 rounded-xl bg-slate-950 text-slate-100 font-mono text-[11px] p-3.5 leading-relaxed focus:outline-none"
              />

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={handleCopyChecklist}
                  className="flex-1 px-3 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <ClipboardCopy className="w-3.5 h-3.5" />
                  {copied ? 'Copied!' : 'Copy Checklist'}
                </button>
                <button
                  type="button"
                  onClick={handleDownloadChecklist}
                  className="flex-1 px-3 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  Download .TXT
                </button>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
