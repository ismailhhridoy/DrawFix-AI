import { useRef, useState } from 'react';
import { useLang } from '../i18n';
import {
  ArrowRight,
  ArrowDown,
  Upload,
  Download,
  FileCode2,
  SlidersHorizontal,
  Layers,
  Plus,
  RefreshCw,
} from 'lucide-react';
import { DEFAULT_CONVENTIONS } from '../engine/dxfParser';
import { requestInferredConventions } from '../engine/aiFallback';
import { SAMPLE_BUILDINGS, type SampleBuildingMeta } from '../engine/sampleDxf';
import type {
  BuildingProject,
  LayerConventions,
  OccupancyClass,
  ParsedFloorPlan,
} from '../types/plan';
import { DIVISIONS, useDivision, type DivisionId } from '../engine/jurisdiction';
import { requestPlanImageReading } from '../engine/aiApi';
import { buildPlanFromVision } from '../engine/visionPlan';
import { useAiStatus } from './shared';

interface StepUploadProps {
  activeProject: BuildingProject | null;
  onLoadDxfFiles: (params: {
    files: { dxfText: string; fileName: string }[];
    occupancyClass: OccupancyClass;
    conventions: LayerConventions;
    storyHeightM: number;
  }) => void;
  onLoadSampleBuilding: (sample: SampleBuildingMeta) => void;
  onAddFloorDxf: (params: {
    dxfText: string;
    fileName: string;
    conventions: LayerConventions;
  }) => void;
  parseError: string | null;
  onContinueToReview?: () => void;
  /** A plan read by AI from an image, already scaled; goes to Review for confirmation. */
  onLoadVisionPlan?: (plan: ParsedFloorPlan, occupancyClass: OccupancyClass) => void;
}

/** Lets the browser draw the status text before a long, blocking step starts. */
const paint = () => new Promise<void>((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)));

export function StepUpload({
  activeProject,
  onLoadDxfFiles,
  onLoadSampleBuilding,
  onAddFloorDxf,
  parseError,
  onContinueToReview,
  onLoadVisionPlan,
}: StepUploadProps) {
  const { t, num, uiLang } = useLang();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const appendFloorInputRef = useRef<HTMLInputElement>(null);
  const [dragOver, setDragOver] = useState(false);
  const [loadStatus, setLoadStatus] = useState<string | null>(null);
  const [showConventions, setShowConventions] = useState(false);
  const [occupancyClass, setOccupancyClass] = useState<OccupancyClass>('industrial_rmg');
  // Typed as text and clamped when you leave the field: clamping on every key made 2.8 impossible to type.
  const [storyText, setStoryText] = useState('3.2');
  const storyHeightM = Math.min(6, Math.max(2.4, Number(storyText) || 3.2));
  const [widthM, setWidthM] = useState('');
  const [visionBusy, setVisionBusy] = useState(false);
  const [visionError, setVisionError] = useState<string | null>(null);
  const ai = useAiStatus();
  const [division, setDivision] = useDivision();
  const [wallLayersInput, setWallLayersInput] = useState(
    DEFAULT_CONVENTIONS.wallLayers.join(', ')
  );
  const [doorLayersInput, setDoorLayersInput] = useState(
    DEFAULT_CONVENTIONS.doorLayers.join(', ')
  );
  const [unitMode, setUnitMode] = useState<'auto' | 'meters' | 'millimeters'>('auto');
  const [inferringLayers, setInferringLayers] = useState(false);
  const [layerInferNote, setLayerInferNote] = useState<string | null>(null);

  const getConventions = (): LayerConventions => ({
    ...DEFAULT_CONVENTIONS,
    wallLayers: wallLayersInput
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean),
    doorLayers: doorLayersInput
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean),
    unitMode,
  });

  /** A picture or PDF of one floor: the AI traces it, code scales it with the width you give. */
  const handleImage = async (file: File) => {
    const w = Number(widthM);
    if (!Number.isFinite(w) || w <= 0) {
      setVisionError(t('vision.needWidth'));
      return;
    }
    setVisionBusy(true);
    setVisionError(null);
    try {
      const reading = await requestPlanImageReading(file);
      const plan = buildPlanFromVision(reading, {
        realWidthM: w,
        name: file.name.replace(/\.(png|jpe?g|webp|pdf)$/i, ''),
        fileName: file.name,
        occupancyClass,
        floorIndex: 0,
        floorLabel: 'GF',
      });
      onLoadVisionPlan?.(plan, occupancyClass);
    } catch (err) {
      setVisionError(err instanceof Error ? err.message : String(err));
    } finally {
      setVisionBusy(false);
    }
  };

  const handleFiles = async (fileList: FileList | File[]) => {
    const all = Array.from(fileList);
    const image = all.find((f) => /\.(png|jpe?g|webp|pdf)$/i.test(f.name));
    if (image && !all.some((f) => f.name.toLowerCase().endsWith('.dxf'))) {
      setVisionError(null);
      await handleImage(image);
      return;
    }
    const dxfFiles = Array.from(fileList).filter((f) =>
      f.name.toLowerCase().endsWith('.dxf')
    );
    const targets = dxfFiles.length > 0 ? dxfFiles : Array.from(fileList);
    if (targets.length === 0) return;

    try {
      const mb = targets.reduce((s, f) => s + f.size, 0) / 1e6;
      setLoadStatus(t('upload.reading', { mb: num(mb.toFixed(1)) }));
      await paint();
      const loaded = await Promise.all(
        targets.map(async (f) => ({
          dxfText: await f.text(),
          fileName: f.name,
        }))
      );
      setLoadStatus(t('upload.analysing'));
      await paint();
      onLoadDxfFiles({
        files: loaded,
        occupancyClass,
        conventions: getConventions(),
        storyHeightM,
      });
    } finally {
      setLoadStatus(null);
    }
  };

  const handleAppendFloorFile = async (file: File) => {
    try {
      setLoadStatus(t('upload.reading', { mb: num((file.size / 1e6).toFixed(1)) }));
      await paint();
      const text = await file.text();
      setLoadStatus(t('upload.analysing'));
      await paint();
      onAddFloorDxf({
        dxfText: text,
        fileName: file.name,
        conventions: getConventions(),
      });
    } finally {
      setLoadStatus(null);
    }
  };

  const handleAutoMapActiveLayers = async () => {
    if (!activeProject) return;
    setInferringLayers(true);
    setLayerInferNote(null);
    const layersFound = Array.from(
      new Set(activeProject.floors.flatMap((f) => f.layersFound))
    );
    const sampleTexts = Array.from(
      new Set(activeProject.floors.flatMap((f) => f.rooms.map((r) => r.originalLabel)))
    );
    const res = await requestInferredConventions(
      layersFound,
      sampleTexts,
      getConventions()
    );
    setWallLayersInput(res.conventions.wallLayers.join(', '));
    setDoorLayersInput(res.conventions.doorLayers.join(', '));
    setLayerInferNote(`Detected: ${res.rationale}`);
    setInferringLayers(false);
  };

  const downloadSampleBuilding = (sample: SampleBuildingMeta) => {
    sample.floors.forEach((fl, idx) => {
      setTimeout(() => {
        const blob = new Blob([fl.dxfContent], { type: 'application/dxf' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = fl.fileName;
        a.click();
        URL.revokeObjectURL(url);
      }, idx * 180);
    });
  };

  return (
    <main className="w-full max-w-[1280px] mx-auto px-4 sm:px-6 py-8 space-y-8">
      {/* Clean Step Header */}
      <section className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-slate-200/90 pb-6">
        <div className="space-y-1.5 max-w-2xl">
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 text-balance">
            {t('upload.title')}
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed">
            {t('upload.lead')}
          </p>
        </div>

        <div className="text-xs text-slate-500 space-y-1 lg:text-right shrink-0">
          <div className="font-semibold text-slate-700">{t('upload.format')}</div>
          <div>{t('upload.formatNote')}</div>
        </div>
      </section>

      {/* Main Action Grid: Multi-Floor Upload Dropzone + Sample Buildings */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        {/* Upload Dropzone */}
        <div className="lg:col-span-5 min-w-0 flex flex-col justify-between bg-white border border-slate-200/90 rounded-2xl shadow-[0_10px_30px_-18px_rgba(15,23,42,0.28)] p-4 sm:p-6 space-y-5">
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
              <h2 className="font-display text-lg font-semibold text-slate-900">
                {t('upload.boxTitle')}
              </h2>
              <button
                type="button"
                onClick={() => setShowConventions((v) => !v)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer"
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                {showConventions ? t('upload.hideMapping') : t('upload.mapping')}
              </button>
            </div>

            <label className="block text-xs">
              <span className="text-slate-600 font-medium">{t('upload.division')}</span>
              <select
                value={division.id}
                onChange={(e) => setDivision(e.target.value as DivisionId)}
                className="mt-1 w-full bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-slate-900"
              >
                {DIVISIONS.map((d) => (
                  <option key={d.id} value={d.id}>{uiLang === 'bn' ? d.bn : d.en} · {uiLang === 'bn' ? d.officeBn : d.office}</option>
                ))}
              </select>
            </label>

            {/* Always-visible quick building profile */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
              <label className="block sm:col-span-2">
                <span className="text-slate-600 font-medium">{t('upload.occupancy')}</span>
                <select
                  value={occupancyClass}
                  onChange={(e) => setOccupancyClass(e.target.value as OccupancyClass)}
                  className="mt-1 w-full bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-slate-900"
                >
                  <option value="industrial_rmg">{t('upload.occ.rmg')}</option>
                  <option value="residential">{t('upload.occ.res')}</option>
                  <option value="mixed">{t('upload.occ.mixed')}</option>
                </select>
              </label>
              <label className="block">
                <span className="text-slate-600 font-medium">{t('upload.storey')}</span>
                <input
                  type="number"
                  step="0.1"
                  min="2.4"
                  max="6.0"
                  value={storyText}
                  onChange={(e) => setStoryText(e.target.value)}
                  onBlur={() => setStoryText(String(storyHeightM))}
                  className="mt-1 w-full bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 font-mono text-slate-900 tabular-nums"
                />
              </label>
            </div>

            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragOver(true);
              }}
              onDragLeave={() => setDragOver(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragOver(false);
                if (e.dataTransfer.files?.length) {
                  void handleFiles(e.dataTransfer.files);
                }
              }}
              onClick={() => fileInputRef.current?.click()}
              className={`border border-dashed rounded-xl p-8 text-center cursor-pointer transition-colors ${
                dragOver
                  ? 'border-blue-700 bg-blue-50/70'
                  : 'border-slate-300 bg-slate-50/70 hover:border-blue-400 hover:bg-slate-50'
              }`}
            >
              <div className="w-10 h-10 rounded-lg bg-white border border-slate-200 flex items-center justify-center mx-auto mb-3 shadow-2xs">
                <Upload className="w-5 h-5 text-blue-700" />
              </div>
              <p className="text-sm font-semibold text-slate-900">
                {t('upload.drop')}
              </p>
              <p className="text-xs text-slate-500 mt-1.5 leading-relaxed">
                {t('upload.dropNote')}
              </p>
              <input
                ref={fileInputRef}
                type="file"
                accept=".dxf,image/png,image/jpeg,image/webp,application/pdf"
                multiple
                className="hidden"
                onChange={(e) => {
                  if (e.target.files?.length) {
                    void handleFiles(e.target.files);
                  }
                }}
              />
            </div>

            {onLoadVisionPlan && (
              <label className="block text-xs">
                <span className="text-slate-600 font-medium">{t('upload.imageWidth')}</span>
                <input
                  type="number"
                  min={3}
                  max={500}
                  step={0.1}
                  value={widthM}
                  onChange={(e) => setWidthM(e.target.value)}
                  placeholder="e.g. 24"
                  className="mt-1 w-full bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 font-mono text-slate-900 tabular-nums"
                />
                {!ai.aiConfigured && ai.checked && <span className="block mt-1 text-amber-700">{t('vision.needsAi')}</span>}
              </label>
            )}
            {visionBusy && (
              <div role="status" className="rounded-lg border border-blue-200 bg-blue-50 px-3.5 py-2.5 text-xs text-blue-900 flex items-center gap-2">
                <span className="inline-block w-3.5 h-3.5 rounded-full border-2 border-blue-700 border-t-transparent animate-spin" aria-hidden="true" />
                {t('vision.reading')}
              </div>
            )}
            {visionError && <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800">{visionError}</div>}

            {loadStatus && (
              <div role="status" className="rounded-lg border border-blue-200 bg-blue-50 px-3.5 py-2.5 text-xs text-blue-900 flex items-center gap-2">
                <span className="inline-block w-3.5 h-3.5 rounded-full border-2 border-blue-700 border-t-transparent animate-spin" aria-hidden="true" />
                {loadStatus}
              </div>
            )}

            {activeProject && (
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-slate-900 truncate">
                    {t('upload.active', { p: activeProject.name })}
                  </div>
                  <div className="text-[11px] font-mono text-slate-600 tabular-nums">
                    {t('upload.loaded', { n: activeProject.floors.length })}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => appendFloorInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-blue-800 bg-white border border-blue-300 hover:bg-blue-50 rounded-lg cursor-pointer transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    {t('upload.addFloor')}
                  </button>
                  {onContinueToReview && (
                    <button
                      type="button"
                      onClick={onContinueToReview}
                      className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg cursor-pointer transition-colors"
                    >
                      {t('nav.review')}
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
                <input
                  ref={appendFloorInputRef}
                  type="file"
                  accept=".dxf"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) void handleAppendFloorFile(file);
                  }}
                />
              </div>
            )}

            {parseError && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800">
                <strong>{t('upload.cantRead')}</strong> {parseError}
              </div>
            )}

            {showConventions && (
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 space-y-3 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <div className="font-semibold text-slate-800">
                    {t('upload.custom')}
                  </div>
                  {activeProject && (
                    <button
                      type="button"
                      disabled={inferringLayers}
                      onClick={() => void handleAutoMapActiveLayers()}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-blue-800 bg-white border border-blue-300 hover:bg-blue-50 rounded-md cursor-pointer disabled:opacity-50"
                    >
                      <RefreshCw className="w-3 h-3" />
                      {inferringLayers ? t('review.detecting') : t('review.redetect')}
                    </button>
                  )}
                </div>
                {layerInferNote && (
                  <div className="rounded-md text-[11px] font-mono text-slate-700 bg-slate-50 border border-slate-200 px-2.5 py-1.5">
                    {layerInferNote}
                  </div>
                )}
                <div className="grid grid-cols-1 gap-2.5">
                  <label className="block">
                    <span className="text-slate-600">{t('upload.wallLayers')}</span>
                    <input
                      type="text"
                      value={wallLayersInput}
                      onChange={(e) => setWallLayersInput(e.target.value)}
                      className="mt-1 w-full bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 font-mono text-slate-900"
                    />
                  </label>
                  <label className="block">
                    <span className="text-slate-600">{t('upload.doorLayers')}</span>
                    <input
                      type="text"
                      value={doorLayersInput}
                      onChange={(e) => setDoorLayersInput(e.target.value)}
                      className="mt-1 w-full bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 font-mono text-slate-900"
                    />
                  </label>
                  <label className="block">
                    <span className="text-slate-600">{t('upload.units')}</span>
                    <select
                      value={unitMode}
                      onChange={(e) =>
                        setUnitMode(e.target.value as 'auto' | 'meters' | 'millimeters')
                      }
                      className="mt-1 w-full bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-slate-900"
                    >
                      <option value="auto">{t('upload.units.auto')}</option>
                      <option value="millimeters">{t('upload.units.mm')}</option>
                      <option value="meters">{t('upload.units.m')}</option>
                    </select>
                  </label>
                </div>
              </div>
            )}
          </div>

          <div className="pt-3 border-t border-slate-200 text-xs text-slate-500 leading-relaxed">
            {t('upload.wallHint')}
          </div>
        </div>

        {/* Standard CAD Templates */}
        <div className="lg:col-span-7 min-w-0 flex flex-col justify-between bg-white border border-slate-200/90 rounded-2xl shadow-[0_10px_30px_-18px_rgba(15,23,42,0.28)] p-4 sm:p-6 space-y-5">
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
              <h2 className="font-display text-lg font-semibold text-slate-900">
                {t('upload.templates')}
              </h2>
              <span className="text-xs font-mono text-slate-500">
                {t('upload.templatesNote')}
              </span>
            </div>

            <div className="divide-y divide-slate-200/80 border border-slate-200 rounded-xl overflow-hidden">
              {SAMPLE_BUILDINGS.map((sample, sampleIdx) => {
                const isMulti = sample.floors.length > 1;
                return (
                  <div
                    key={sample.id}
                    className={`p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-slate-50 transition-colors ${
                      isMulti ? 'bg-blue-50/25' : 'bg-white'
                    }`}
                  >
                    <div className="space-y-1.5 max-w-xl">
                      <div className="flex items-center gap-2">
                        {isMulti ? (
                          <Layers className="w-4 h-4 text-blue-700 shrink-0" />
                        ) : (
                          <FileCode2 className="w-4 h-4 text-slate-600 shrink-0" />
                        )}
                        <h3 className="font-display font-semibold text-slate-900 text-base">
                          {sample.name}
                        </h3>
                      </div>
                      <p className="text-xs font-mono text-slate-500">{sample.subtitle}</p>
                      <p className="text-sm text-slate-600 leading-relaxed">
                        {sample.summary}
                      </p>
                    </div>

                    <div className="flex flex-wrap sm:flex-nowrap sm:flex-col items-stretch sm:items-end gap-2 shrink-0">
                      {sampleIdx === 0 && (
                        <>
                          <span className="sm:hidden inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700">
                            {t('upload.startHere')}
                            <ArrowDown className="w-4 h-4" aria-hidden />
                          </span>
                          {/* Hand-drawn style note: two text lines above the button, then a curved arrow down to it. */}
                          <div className="hidden sm:block relative h-[124px] w-full pointer-events-none select-none" aria-hidden>
                            <svg
                              viewBox="0 0 240 124"
                              className="absolute bottom-0 right-0 w-[240px] h-[124px] text-blue-700 overflow-visible animate-bounce motion-reduce:animate-none"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="3.5"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            >
                              <text
                                x="238"
                                y="28"
                                textAnchor="end"
                                fill="currentColor"
                                stroke="none"
                                fontSize="27"
                                fontWeight="600"
                                transform="rotate(-4 238 28)"
                                style={{ fontFamily: "'Bradley Hand','Segoe Print','Comic Sans MS',cursive" }}
                              >
                                {(() => {
                                  const words = t('upload.startHere').split(' ');
                                  const cut = Math.ceil(words.length / 2);
                                  return [words.slice(0, cut).join(' '), words.slice(cut).join(' ')].filter(Boolean).map((line, i) => (
                                    <tspan key={i} x="238" dy={i === 0 ? 0 : 30}>{line}</tspan>
                                  ));
                                })()}
                              </text>
                              <path d="M 184 70 Q 198 94 180 116" />
                              <path d="M 171 105 L 180 118 L 191 108" />
                            </svg>
                          </div>
                        </>
                      )}
                      <button
                        type="button"
                        onClick={() => onLoadSampleBuilding(sample)}
                        className="px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                      >
                        {isMulti ? t('upload.loadN', { n: sample.floors.length }) : t('upload.open')}
                      </button>
                      <button
                        type="button"
                        onClick={() => downloadSampleBuilding(sample)}
                        className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 border border-slate-300 bg-white hover:bg-slate-100 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                        {isMulti ? t('upload.downloadN', { n: sample.floors.length }) : t('upload.download')}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="pt-3 border-t border-slate-200 text-xs text-slate-500 leading-relaxed">
            {t('upload.customize')}
          </div>
        </div>
      </section>
    </main>
  );
}
