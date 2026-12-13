import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Brain,
  Building2,
  Calculator,
  CheckCircle2,
  Compass,
  Cpu,
  FileCheck2,
  GraduationCap,
  Layers,
  MapPin,
  MessageSquareText,
  Plane,
  Scale,
  Send,
  ShoppingBag,
  Sparkles,
  Store,
  XCircle,
} from 'lucide-react';
import {
  DHAKA_RAJUK_ZONES,
  evaluateRajukUttaraPolicy,
  generateParametricBuilding,
  KATHA_TO_SQM,
  RAJUK_UTTARA_POLICY_CATALOG,
  type RajukBuildingTypology,
} from '../engine/rajukUttaraPolicy';
import { DhakaEmbeddedMap } from './DhakaEmbeddedMap';
import type { BuildingProject } from '../types/plan';

interface RajukPolicyDeskProps {
  activeProject: BuildingProject | null;
  onGenerateToCad: (project: BuildingProject) => void;
  onDropToMap: (project: BuildingProject) => void;
  onRunCompliance: (project: BuildingProject) => void;
}

interface MlPrediction {
  source: string;
  zoneName: string;
  approvalProbabilityPct: number;
  predictedCostPerSqftBdt: number;
  predictedTotalCostCroreBdt: number;
  estimatedConcreteM3: number;
  estimatedSteelMT: number;
  soilFoundationAdvice: string;
  mrtTodEligible: boolean;
  riskDrivers: string[];
  modelMetrics?: {
    costR2: number;
    approvalAuc: number;
    structR2: number;
  };
}

interface LlmAdviceResponse {
  source: string;
  answer: string;
  clauses: Array<{ clause: string; title: string; text: string; score: number }>;
}

interface CivilRiskResult {
  source: string;
  riskLevel: 'Low' | 'Medium' | 'High';
  riskProbabilities: { Low: number; Medium: number; High: number };
  projectViabilityPct: number;
  isGoodProject: boolean;
}

interface StructuredEvalResult {
  source: string;
  rating: string;
  scoreNumeric: number;
  groundedness: number;
  instructionFollowing: number;
  justification: string;
}

const TYPOLOGY_CARDS: {
  id: RajukBuildingTypology;
  label: string;
  bn: string;
  desc: string;
  defaultKatha: number;
  defaultRoadFt: number;
  defaultFloors: number;
  defaultStoryH: number;
  defaultCov: number;
  icon: typeof ShoppingBag;
}[] = [
  {
    id: 'mall',
    label: 'Shopping Mall',
    bn: 'শপিং মল (বাণিজ্যিক F2)',
    desc: 'Atrium, dual pressurized stairs, 1 ECS/100m² basement parking, FSCD & TIA NOC.',
    defaultKatha: 20,
    defaultRoadFt: 60,
    defaultFloors: 6,
    defaultStoryH: 4.0,
    defaultCov: 55,
    icon: ShoppingBag,
  },
  {
    id: 'market',
    label: 'Market / Super-Market',
    bn: 'মার্কেট ও কাঁচাবাজার (F1)',
    desc: 'Wide 2.4m+ vendor aisles, loading dock, fire hydrants, 30–40ft frontage.',
    defaultKatha: 12,
    defaultRoadFt: 40,
    defaultFloors: 4,
    defaultStoryH: 3.6,
    defaultCov: 58,
    icon: Store,
  },
  {
    id: 'school',
    label: 'School / College Campus',
    bn: 'স্কুল ও শিক্ষা প্রতিষ্ঠান (B)',
    desc: '45% max MGC, 25%+ open playground, 4.5m drop-off bay, 2.4m corridors & dual stairs.',
    defaultKatha: 15,
    defaultRoadFt: 40,
    defaultFloors: 5,
    defaultStoryH: 3.4,
    defaultCov: 42,
    icon: GraduationCap,
  },
  {
    id: 'residential',
    label: 'Dhaka Residential',
    bn: 'ঢাকা আবাসিক ভবন (A1/A2)',
    desc: 'RAJUK 2025 FAR/MGC, permeable rear open space, CAAB funnel & Seismic Zone 2.',
    defaultKatha: 5,
    defaultRoadFt: 30,
    defaultFloors: 6,
    defaultStoryH: 3.1,
    defaultCov: 60,
    icon: Building2,
  },
];

export function RajukPolicyDesk({
  onGenerateToCad,
  onRunCompliance,
}: RajukPolicyDeskProps) {
  const [sectorId, setSectorId] = useState<string>('uttara-s7');
  const [typology, setTypology] = useState<RajukBuildingTypology>('mall');
  const [plotKatha, setPlotKatha] = useState<number>(20);
  const [roadWidthFt, setRoadWidthFt] = useState<number>(60);
  const [proposedFloors, setProposedFloors] = useState<number>(6);
  const [storyHeightM, setStoryHeightM] = useState<number>(4.0);
  const [proposedCoveragePct, setProposedCoveragePct] = useState<number>(55);
  const [ruleFilter, setRuleFilter] = useState<RajukBuildingTypology | 'all'>('all');

  // ML + Hugging Face NLP + LLM State
  const [mlHealth, setMlHealth] = useState<{ connected: boolean; hf_model?: string }>({ connected: false });
  const [mlPred, setMlPred] = useState<MlPrediction | null>(null);
  const [briefText, setBriefText] = useState<string>('');
  const [briefStatus, setBriefStatus] = useState<string>('');
  const [parsingBrief, setParsingBrief] = useState<boolean>(false);

  const [llmQuestion, setLlmQuestion] = useState<string>('');
  const [llmLoading, setLlmLoading] = useState<boolean>(false);
  const [llmReply, setLlmReply] = useState<LlmAdviceResponse | null>(null);
  const [civilRisk, setCivilRisk] = useState<CivilRiskResult | null>(null);
  const [evalResult, setEvalResult] = useState<StructuredEvalResult | null>(null);
  const [evalLoading, setEvalLoading] = useState<boolean>(false);

  // Check Python XGBoost + Hugging Face service health on mount
  useEffect(() => {
    fetch('/api/dhaka-ml/health')
      .then((r) => r.json())
      .then((d) => setMlHealth(d))
      .catch(() => setMlHealth({ connected: false }));
  }, []);

  // Live XGBoost + RandomForest ML inference whenever parameters change
  useEffect(() => {
    const timer = setTimeout(() => {
      fetch('/api/dhaka-ml/predict', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sectorId,
          typology,
          plotKatha,
          roadWidthFt,
          proposedFloors,
          storyHeightM,
          proposedCoveragePct,
        }),
      })
        .then((r) => r.json())
        .then((d: MlPrediction) => setMlPred(d))
        .catch(() => {});
    }, 180);
    return () => clearTimeout(timer);
  }, [sectorId, typology, plotKatha, roadWidthFt, proposedFloors, storyHeightM, proposedCoveragePct]);

  const evaluation = useMemo(
    () =>
      evaluateRajukUttaraPolicy({
        sectorId,
        typology,
        plotKatha,
        roadWidthFt,
        proposedFloors,
        storyHeightM,
        proposedCoveragePct,
      }),
    [sectorId, typology, plotKatha, roadWidthFt, proposedFloors, storyHeightM, proposedCoveragePct]
  );

  // Live Notebook 1 & 2 Civil Risk (RF) + Project Viability (LogReg) inference
  useEffect(() => {
    const timer = setTimeout(() => {
      const soilFactor =
        evaluation.sector.soilClass === 'Soft Reclaimed Alluvial Clay'
          ? 1.26
          : evaluation.sector.soilClass === 'Medium Silty Clay'
            ? 1.1
            : 1.02;
      const failCount = evaluation.checks.filter((c) => c.status === 'fail').length;
      const safetyScore = Math.max(30, 94 - failCount * 16);
      fetch('/api/dhaka-ml/civil-risk', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          estimated_cost_crore: evaluation.estimatedCostBdtCrore,
          floors: proposedFloors,
          gfa_sqm: evaluation.proposedGfaSqm,
          far_ratio_to_cap: Number((evaluation.proposedFar / Math.max(0.5, evaluation.permissibleFar)).toFixed(2)),
          caab_ratio_to_cap: Number((evaluation.proposedHeightM / Math.max(10, evaluation.maxAllowedHeightM)).toFixed(2)),
          soil_pile_factor: soilFactor,
          schedule_months: 10 + proposedFloors * 2,
          weekly_overtime_hrs: proposedFloors > 8 ? 8.5 : 4.5,
          bim_clash_index: failCount > 0 ? 4.2 : 1.5,
          safety_compliance_score: safetyScore,
        }),
      })
        .then((r) => r.json())
        .then((d: CivilRiskResult) => setCivilRisk(d))
        .catch(() => {});
    }, 220);
    return () => clearTimeout(timer);
  }, [evaluation, proposedFloors]);

  const handleEvaluateLlmReply = async () => {
    if (!llmReply || !llmQuestion.trim()) return;
    setEvalLoading(true);
    try {
      const res = await fetch('/api/dhaka-llm/evaluate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: llmQuestion,
          responseText: llmReply.answer,
          clauses: llmReply.clauses,
        }),
      });
      const data = (await res.json()) as StructuredEvalResult;
      setEvalResult(data);
    } catch {
      setEvalResult(null);
    } finally {
      setEvalLoading(false);
    }
  };

  const handleSelectTypology = (t: (typeof TYPOLOGY_CARDS)[number]) => {
    setTypology(t.id);
    setPlotKatha(t.defaultKatha);
    setRoadWidthFt(t.defaultRoadFt);
    setProposedFloors(t.defaultFloors);
    setStoryHeightM(t.defaultStoryH);
    setProposedCoveragePct(t.defaultCov);
  };

  // Hugging Face Multilingual NLP Brief Parser (English + Bangla)
  const handleParseBrief = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!briefText.trim()) return;
    setParsingBrief(true);
    try {
      const res = await fetch('/api/dhaka-nlp/parse-brief', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: briefText }),
      });
      const data = await res.json();
      if (data.sectorId) setSectorId(data.sectorId);
      if (data.typology) setTypology(data.typology);
      if (data.plotKatha) setPlotKatha(data.plotKatha);
      if (data.proposedFloors) setProposedFloors(data.proposedFloors);
      if (data.roadWidthFt) setRoadWidthFt(data.roadWidthFt);
      if (data.storyHeightM) setStoryHeightM(data.storyHeightM);
      if (data.proposedCoveragePct) setProposedCoveragePct(data.proposedCoveragePct);
      setBriefStatus(
        `Parsed via ${data.source === 'huggingface-nlp' ? 'Hugging Face NLP' : 'Local NLP'}: ${data.typology?.toUpperCase()} · ${data.plotKatha} Katha · ${data.proposedFloors}F · ${data.roadWidthFt}ft road`
      );
    } catch {
      setBriefStatus('Could not parse brief.');
    } finally {
      setParsingBrief(false);
    }
  };

  // Ask LLM + Hugging Face Semantic RAG Copilot
  const handleAskLlm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!llmQuestion.trim()) return;
    setLlmLoading(true);
    try {
      const res = await fetch('/api/dhaka-llm/advise', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: llmQuestion,
          context: {
            zone: evaluation.sector.name,
            typology,
            plotKatha,
            roadWidthFt,
            proposedFloors,
            proposedFar: evaluation.proposedFar,
            permissibleFar: evaluation.permissibleFar,
            caabMaxHeightM: evaluation.maxAllowedHeightM,
            mlApprovalProbPct: mlPred?.approvalProbabilityPct,
          },
        }),
      });
      const data = (await res.json()) as LlmAdviceResponse;
      setLlmReply(data);
    } catch {
      setLlmReply(null);
    } finally {
      setLlmLoading(false);
    }
  };

  const buildGeneratedProject = () => {
    const plotAreaSqm = plotKatha * KATHA_TO_SQM;
    const aspect = typology === 'mall' || typology === 'school' ? 1.4 : 1.25;
    const plotWidthM = Number(Math.sqrt(plotAreaSqm * aspect).toFixed(1));
    const plotDepthM = Number((plotAreaSqm / plotWidthM).toFixed(1));
    return generateParametricBuilding({
      typology,
      sectorId,
      plotWidthM,
      plotDepthM,
      floors: proposedFloors,
      storyHeightM,
      bayCountX: typology === 'mall' ? 5 : typology === 'school' ? 4 : 3,
      bayCountY: 2,
      roadWidthFt,
      includeAtrium: typology === 'mall',
      enforceRajukSetbacks: true,
    });
  };

  const filteredRules = useMemo(() => {
    if (ruleFilter === 'all') return RAJUK_UTTARA_POLICY_CATALOG;
    return RAJUK_UTTARA_POLICY_CATALOG.filter((r) => r.typology === ruleFilter || r.typology === 'all');
  }, [ruleFilter]);

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-8 py-6 space-y-6">
      {/* Top Banner + NLP Natural Language Architectural Brief Bar */}
      <div className="rounded-2xl bg-[#0D1117] text-slate-100 border border-slate-800 p-6 shadow-lg space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-2">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-blue-500/15 border border-blue-400/30 text-blue-300 text-xs font-mono">
                <Scale className="w-3.5 h-3.5" />
                ALL DHAKA RAJUK (22 ZONES) · DAP 2022–2035 · BNBC 2020
              </span>
              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-mono border ${
                  mlHealth.connected
                    ? 'bg-emerald-500/15 border-emerald-400/30 text-emerald-300'
                    : 'bg-amber-500/15 border-amber-400/30 text-amber-300'
                }`}
              >
                <Cpu className="w-3.5 h-3.5" />
                {mlHealth.connected
                  ? 'Live XGBoost ML + Hugging Face NLP Connected'
                  : 'Hybrid Local Mode (run `npm run ml` for Live XGBoost + HF)'}
              </span>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white">
              All-Dhaka RAJUK AI, NLP &amp; ML Building Policy Studio
            </h1>
            <p className="text-slate-400 text-sm mt-1 max-w-3xl">
              Covers <strong className="text-slate-200">Uttara (Sectors 1–18 &amp; Diabari), Gulshan, Banani, Dhanmondi, Mirpur, Bashundhara R/A, Motijheel, Panthapath, Purbachal &amp; Old Dhaka</strong> — powered by{' '}
              <strong className="text-emerald-300">XGBoost ML</strong>,{' '}
              <strong className="text-sky-300">Hugging Face Multilingual NLP</strong>, and{' '}
              <strong className="text-purple-300">Gemini LLM</strong>.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => onGenerateToCad(buildGeneratedProject())}
              className="px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer shadow-sm"
            >
              <Layers className="w-4 h-4" />
              Generate in CAD Studio
            </button>
            <button
              type="button"
              onClick={() => onRunCompliance(buildGeneratedProject())}
              className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer shadow-sm"
            >
              <FileCheck2 className="w-4 h-4" />
              Run Full BNBC Audit
            </button>
          </div>
        </div>

        {/* Hugging Face Multilingual NLP Brief Bar */}
        <form
          onSubmit={handleParseBrief}
          className="bg-[#161B22] border border-slate-700/80 rounded-xl p-2.5 flex flex-col sm:flex-row items-stretch sm:items-center gap-2"
        >
          <div className="flex items-center gap-2 text-xs font-mono text-sky-400 px-2 shrink-0">
            <Sparkles className="w-4 h-4" />
            <span>NLP Brief (EN / বাংলা):</span>
          </div>
          <input
            type="text"
            value={briefText}
            onChange={(e) => setBriefText(e.target.value)}
            placeholder='Try: "Build a 7 floor shopping mall on 18 katha in Gulshan on 60 ft road" or "উত্তরা সেক্টর ১৩ এ ১৫ কাঠায় ৫ তলা স্কুল"'
            className="flex-1 bg-[#0D1117] border border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:border-sky-500 focus:outline-none"
          />
          <button
            type="submit"
            disabled={parsingBrief}
            className="px-4 py-2 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold cursor-pointer shrink-0 disabled:opacity-50"
          >
            {parsingBrief ? 'Parsing...' : 'Parse & Configure'}
          </button>
        </form>
        {briefStatus && (
          <div className="text-xs font-mono text-emerald-400 px-1">{briefStatus}</div>
        )}
      </div>

      {/* Embedded Live Interactive Dhaka CAD Map (auto-syncs with Zone Dropdown & Click-to-Drop) */}
      <DhakaEmbeddedMap
        selectedZone={evaluation.sector}
        typology={typology}
        plotKatha={plotKatha}
        proposedFloors={proposedFloors}
        setbacks={evaluation.setbacks}
        onSelectZoneById={(id) => setSectorId(id)}
      />

      {/* Building Typology Selector */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        {TYPOLOGY_CARDS.map((card) => {
          const Icon = card.icon;
          const active = typology === card.id;
          return (
            <button
              key={card.id}
              type="button"
              onClick={() => handleSelectTypology(card)}
              className={`text-left p-4 rounded-xl border transition-all cursor-pointer ${
                active
                  ? 'bg-blue-50/90 border-blue-500 shadow-sm ring-2 ring-blue-500/20'
                  : 'bg-white border-slate-200 hover:border-slate-300'
              }`}
            >
              <div className="flex items-center justify-between mb-2">
                <div
                  className={`w-9 h-9 rounded-lg flex items-center justify-center ${
                    active ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-700'
                  }`}
                >
                  <Icon className="w-4.5 h-4.5" />
                </div>
                <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-slate-100 text-slate-600">
                  {card.defaultKatha} Katha
                </span>
              </div>
              <div className="font-semibold text-slate-900 text-sm">{card.label}</div>
              <div className="text-xs text-blue-700 font-medium">{card.bn}</div>
              <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">{card.desc}</p>
            </button>
          );
        })}
      </div>

      {/* Main Calculator + Live XGBoost ML & Policy Dashboard */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: All-Dhaka Plot & Sector Parameters */}
        <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-5 space-y-4 shadow-xs">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h2 className="font-display font-bold text-slate-900 text-base flex items-center gap-2">
              <Compass className="w-4 h-4 text-blue-600" />
              All-Dhaka RAJUK Zone Controls
            </h2>
            <span className="text-xs font-mono text-slate-500">Seismic Zone 2 (Z=0.20)</span>
          </div>

          <div className="space-y-3.5">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                RAJUK Dhaka Zone / Sector ({DHAKA_RAJUK_ZONES.length} Zones)
              </label>
              <select
                value={sectorId}
                onChange={(e) => setSectorId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none"
              >
                {DHAKA_RAJUK_ZONES.map((s) => (
                  <option key={s.sectorId} value={s.sectorId}>
                    {s.name} — Max {s.caabMaxHeightM}m · FAR {s.dapAreaFarCap}
                  </option>
                ))}
              </select>
              <p className="text-[11px] text-slate-500 mt-1">{evaluation.sector.notes}</p>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
                  <span>Plot Size (Katha)</span>
                  <span className="font-mono text-blue-700">{plotKatha} K</span>
                </label>
                <input
                  type="range"
                  min={3}
                  max={40}
                  step={0.5}
                  value={plotKatha}
                  onChange={(e) => setPlotKatha(Number(e.target.value))}
                  className="w-full accent-blue-600"
                />
                <div className="text-[11px] font-mono text-slate-500">
                  {evaluation.plotAreaSqm} m² ({evaluation.plotAreaSqft.toLocaleString()} sq ft)
                </div>
              </div>

              <div>
                <label className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
                  <span>Abutting Road (ft)</span>
                  <span className="font-mono text-blue-700">{roadWidthFt} ft</span>
                </label>
                <input
                  type="range"
                  min={20}
                  max={120}
                  step={5}
                  value={roadWidthFt}
                  onChange={(e) => setRoadWidthFt(Number(e.target.value))}
                  className="w-full accent-blue-600"
                />
                <div className="text-[11px] font-mono text-slate-500">
                  {evaluation.roadWidthM} m frontage road
                </div>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
                  <span>Floors</span>
                  <span className="font-mono text-blue-700">{proposedFloors}F</span>
                </label>
                <input
                  type="range"
                  min={1}
                  max={24}
                  step={1}
                  value={proposedFloors}
                  onChange={(e) => setProposedFloors(Number(e.target.value))}
                  className="w-full accent-blue-600"
                />
              </div>
              <div>
                <label className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
                  <span>Floor Ht</span>
                  <span className="font-mono text-blue-700">{storyHeightM}m</span>
                </label>
                <input
                  type="range"
                  min={2.9}
                  max={4.8}
                  step={0.1}
                  value={storyHeightM}
                  onChange={(e) => setStoryHeightM(Number(e.target.value))}
                  className="w-full accent-blue-600"
                />
              </div>
              <div>
                <label className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
                  <span>Coverage</span>
                  <span className="font-mono text-blue-700">{proposedCoveragePct}%</span>
                </label>
                <input
                  type="range"
                  min={30}
                  max={75}
                  step={1}
                  value={proposedCoveragePct}
                  onChange={(e) => setProposedCoveragePct(Number(e.target.value))}
                  className="w-full accent-blue-600"
                />
              </div>
            </div>

            {/* CAAB Airport / Height Cap Banner */}
            <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 flex items-start gap-2.5">
              <Plane className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
              <div className="text-xs text-amber-900">
                <strong>CAAB / RAJUK Height Envelope ({evaluation.sector.phase}):</strong> Max permitted height is{' '}
                <span className="font-mono font-bold">{evaluation.maxAllowedHeightM} m</span> (
                {evaluation.sector.caabMaxFloors} floors). Proposed:{' '}
                <span className="font-mono font-bold">{evaluation.proposedHeightM} m</span>.
              </div>
            </div>

            {/* Live XGBoost + RandomForest ML Prediction Card */}
            {mlPred && (
              <div className="rounded-xl bg-[#0D1117] text-slate-100 border border-slate-800 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-mono uppercase text-emerald-400 font-semibold flex items-center gap-1.5">
                    <Brain className="w-3.5 h-3.5" />
                    XGBoost + RandomForest ML Predictions
                  </span>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-800 text-slate-300">
                    {mlPred.source}
                  </span>
                </div>

                {/* Approval Probability Meter */}
                <div>
                  <div className="flex justify-between text-xs font-mono mb-1">
                    <span className="text-slate-400">RAJUK Approval Probability (XGBClassifier)</span>
                    <span
                      className={`font-bold ${
                        mlPred.approvalProbabilityPct >= 70
                          ? 'text-emerald-400'
                          : mlPred.approvalProbabilityPct >= 40
                            ? 'text-amber-400'
                            : 'text-rose-400'
                      }`}
                    >
                      {mlPred.approvalProbabilityPct}%
                    </span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-slate-800 overflow-hidden">
                    <div
                      className={`h-full transition-all ${
                        mlPred.approvalProbabilityPct >= 70
                          ? 'bg-emerald-500'
                          : mlPred.approvalProbabilityPct >= 40
                            ? 'bg-amber-500'
                            : 'bg-rose-500'
                      }`}
                      style={{ width: `${Math.max(4, Math.min(100, mlPred.approvalProbabilityPct))}%` }}
                    />
                  </div>
                </div>

                {/* Cost & Structural Takeoff Grid */}
                <div className="grid grid-cols-3 gap-2 text-xs font-mono">
                  <div className="bg-[#161B22] rounded-lg p-2 border border-slate-800">
                    <div className="text-[10px] text-slate-400">ML Cost (BDT)</div>
                    <div className="text-emerald-400 font-bold">৳ {mlPred.predictedTotalCostCroreBdt} Cr</div>
                    <div className="text-[10px] text-slate-500">৳{mlPred.predictedCostPerSqftBdt}/sf</div>
                  </div>
                  <div className="bg-[#161B22] rounded-lg p-2 border border-slate-800">
                    <div className="text-[10px] text-slate-400">Concrete (RF)</div>
                    <div className="text-sky-300 font-bold">{mlPred.estimatedConcreteM3} m³</div>
                    <div className="text-[10px] text-slate-500">RCC Volume</div>
                  </div>
                  <div className="bg-[#161B22] rounded-lg p-2 border border-slate-800">
                    <div className="text-[10px] text-slate-400">Rebar Steel</div>
                    <div className="text-amber-300 font-bold">{mlPred.estimatedSteelMT} MT</div>
                    <div className="text-[10px] text-slate-500">60/72 Grade</div>
                  </div>
                </div>

                <div className="text-[11px] text-slate-300">
                  <strong className="text-sky-300">Foundation:</strong> {mlPred.soilFoundationAdvice}
                  {mlPred.mrtTodEligible && (
                    <span className="ml-2 px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 font-mono text-[10px]">
                      MRT-6 TOD Bonus Eligible
                    </span>
                  )}
                </div>

                <div className="text-[11px] text-slate-400 space-y-0.5">
                  {mlPred.riskDrivers.map((r, i) => (
                    <div key={i}>• {r}</div>
                  ))}
                </div>

                {/* Notebook 1 & 2: Civil Engineering Risk (RF) & Project Viability (LogReg) */}
                {civilRisk && (
                  <div className="pt-2.5 border-t border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
                    <div>
                      <span className="text-slate-400">Civil Risk (RF): </span>
                      <span
                        className={`px-2 py-0.5 rounded font-bold ${
                          civilRisk.riskLevel === 'Low'
                            ? 'bg-emerald-500/20 text-emerald-300'
                            : civilRisk.riskLevel === 'Medium'
                              ? 'bg-amber-500/20 text-amber-300'
                              : 'bg-rose-500/20 text-rose-300'
                        }`}
                      >
                        {civilRisk.riskLevel.toUpperCase()} ({civilRisk.riskProbabilities[civilRisk.riskLevel]}%)
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-400">Viability (is_good): </span>
                      <span className={civilRisk.isGoodProject ? 'text-emerald-300 font-bold' : 'text-rose-300 font-bold'}>
                        {civilRisk.projectViabilityPct}%
                      </span>
                    </div>
                  </div>
                )}

                {/* Validated ML Model Accuracy Levels */}
                <div className="pt-2.5 border-t border-slate-800 space-y-1.5">
                  <div className="text-[10px] font-mono uppercase tracking-wider text-sky-400 font-semibold">
                    Trained ML Model Accuracy Levels (3,200+ Dhaka &amp; BIM Samples)
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 text-[10px] font-mono">
                    <div className="bg-[#161B22] border border-slate-800 rounded px-2 py-1 flex justify-between">
                      <span className="text-slate-400">Cost XGB:</span>
                      <span className="text-emerald-400 font-bold">
                        {mlPred.modelMetrics ? `${(mlPred.modelMetrics.costR2 * 100).toFixed(1)}% R²` : '97.7% R²'}
                      </span>
                    </div>
                    <div className="bg-[#161B22] border border-slate-800 rounded px-2 py-1 flex justify-between">
                      <span className="text-slate-400">Approval:</span>
                      <span className="text-emerald-400 font-bold">
                        {mlPred.modelMetrics ? `${(mlPred.modelMetrics.approvalAuc * 100).toFixed(1)}% AUC` : '88.8% AUC'}
                      </span>
                    </div>
                    <div className="bg-[#161B22] border border-slate-800 rounded px-2 py-1 flex justify-between">
                      <span className="text-slate-400">Struct RF:</span>
                      <span className="text-sky-300 font-bold">
                        {mlPred.modelMetrics ? `${(mlPred.modelMetrics.structR2 * 100).toFixed(1)}% R²` : '99.5% R²'}
                      </span>
                    </div>
                    <div className="bg-[#161B22] border border-slate-800 rounded px-2 py-1 flex justify-between">
                      <span className="text-slate-400">Risk RF:</span>
                      <span className="text-amber-300 font-bold">80.0% Acc</span>
                    </div>
                    <div className="bg-[#161B22] border border-slate-800 rounded px-2 py-1 flex justify-between">
                      <span className="text-slate-400">Viability:</span>
                      <span className="text-amber-300 font-bold">75.5% Acc</span>
                    </div>
                    <div className="bg-[#161B22] border border-slate-800 rounded px-2 py-1 flex justify-between">
                      <span className="text-slate-400">HF NLP:</span>
                      <span className="text-purple-300 font-bold">MiniLM-L6</span>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right: Policy Evaluation + LLM & Hugging Face Semantic Copilot */}
        <div className="lg:col-span-7 space-y-4">
          {/* KPI Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="bg-white rounded-xl border border-slate-200 p-3.5">
              <div className="text-[11px] font-mono text-slate-500 uppercase">Rule Status</div>
              <div
                className={`text-sm font-bold mt-1 ${
                  evaluation.overallStatus === 'COMPLIANT'
                    ? 'text-emerald-700'
                    : evaluation.overallStatus === 'CONDITIONAL'
                      ? 'text-amber-700'
                      : 'text-rose-700'
                }`}
              >
                {evaluation.overallStatus.replace('_', ' ')}
              </div>
            </div>
            <div className="bg-white rounded-xl border border-slate-200 p-3.5">
              <div className="text-[11px] font-mono text-slate-500 uppercase">FAR (Prop / Max)</div>
              <div className="text-sm font-bold font-mono text-slate-900 mt-1">
                {evaluation.proposedFar} / {evaluation.permissibleFar}
              </div>
            </div>
            <div className="bg-white rounded-xl border border-slate-200 p-3.5">
              <div className="text-[11px] font-mono text-slate-500 uppercase">MGC Cap</div>
              <div className="text-sm font-bold font-mono text-slate-900 mt-1">
                {proposedCoveragePct}% / {evaluation.maxMgcPct}%
              </div>
            </div>
            <div className="bg-white rounded-xl border border-slate-200 p-3.5">
              <div className="text-[11px] font-mono text-slate-500 uppercase">Setbacks (F/R/S)</div>
              <div className="text-sm font-bold font-mono text-slate-900 mt-1">
                {evaluation.setbacks.frontM}m · {evaluation.setbacks.rearM}m · {evaluation.setbacks.sideM}m
              </div>
            </div>
          </div>

          {/* Checks List */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-display font-bold text-slate-900 text-sm">
                Deterministic RAJUK Dhaka Policy Checks
              </h3>
              <span className="text-xs font-mono text-slate-500 flex items-center gap-1">
                <Calculator className="w-3.5 h-3.5" />
                Parking: {evaluation.requiredParkingEcs} ECS
              </span>
            </div>
            <div className="divide-y divide-slate-100">
              {evaluation.checks.map((chk) => (
                <div key={chk.id} className="py-2 flex items-start justify-between gap-3">
                  <div className="flex items-start gap-2.5">
                    {chk.status === 'pass' ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    ) : chk.status === 'warn' ? (
                      <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                    ) : (
                      <XCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                    )}
                    <div>
                      <div className="text-sm font-semibold text-slate-900">{chk.label}</div>
                      <div className="text-xs text-slate-500">{chk.clause}</div>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-xs font-mono font-semibold text-slate-900">{chk.measured}</div>
                    <div className="text-[11px] font-mono text-slate-500">Limit: {chk.limit}</div>
                  </div>
                </div>
              ))}
            </div>

            <div className="pt-2 border-t border-slate-100 flex flex-wrap gap-1.5">
              {evaluation.requiredNocs.map((noc) => (
                <span
                  key={noc}
                  className="px-2.5 py-1 rounded-md bg-slate-100 border border-slate-200 text-xs text-slate-700"
                >
                  {noc}
                </span>
              ))}
            </div>
          </div>

          {/* LLM + Hugging Face Multilingual Semantic RAG Copilot */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-display font-bold text-slate-900 text-sm flex items-center gap-2">
                <MessageSquareText className="w-4 h-4 text-purple-600" />
                All-Dhaka LLM + Hugging Face NLP Code Advisor (EN / বাংলা)
              </h3>
              <span className="text-[11px] font-mono text-purple-700 bg-purple-50 px-2 py-0.5 rounded">
                paraphrase-multilingual-MiniLM-L12-v2
              </span>
            </div>

            <form onSubmit={handleAskLlm} className="flex gap-2">
              <input
                type="text"
                value={llmQuestion}
                onChange={(e) => setLlmQuestion(e.target.value)}
                placeholder="Ask about CAAB height in Uttara, MRT-6 TOD FAR in Mirpur, school playground MGC, or soil piling in Diabari..."
                className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-purple-500 focus:outline-none"
              />
              <button
                type="submit"
                disabled={llmLoading}
                className="px-4 py-2 rounded-lg bg-purple-600 hover:bg-purple-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Send className="w-3.5 h-3.5" />
                {llmLoading ? 'Thinking...' : 'Ask AI'}
              </button>
            </form>

            {llmReply && (
              <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-slate-500">
                  <span>Engine: {llmReply.source}</span>
                  <div className="flex items-center gap-2">
                    <span>{llmReply.clauses.length} neural-matched clauses</span>
                    <button
                      type="button"
                      onClick={handleEvaluateLlmReply}
                      disabled={evalLoading}
                      className="px-2.5 py-1 rounded bg-slate-900 hover:bg-slate-800 text-white text-[10px] font-semibold cursor-pointer disabled:opacity-50"
                    >
                      {evalLoading ? 'Evaluating...' : 'Structured Eval (1–5)'}
                    </button>
                  </div>
                </div>
                <div className="text-xs text-slate-800 whitespace-pre-line leading-relaxed">
                  {llmReply.answer}
                </div>
                {evalResult && (
                  <div className="rounded-lg bg-emerald-50 border border-emerald-200 p-2.5 text-xs space-y-1">
                    <div className="flex flex-wrap items-center justify-between gap-2 font-mono">
                      <span className="font-bold text-emerald-900">
                        Pointwise Structured Rating: {evalResult.rating} ({evalResult.scoreNumeric}/5)
                      </span>
                      <span className="text-[11px] text-emerald-700">
                        Groundedness {evalResult.groundedness}/5 · Following {evalResult.instructionFollowing}/5 ({evalResult.source})
                      </span>
                    </div>
                    <p className="text-emerald-900/90 text-[11px]">{evalResult.justification}</p>
                  </div>
                )}
                {llmReply.clauses.length > 0 && (
                  <div className="pt-2 border-t border-slate-200 flex flex-wrap gap-1.5">
                    {llmReply.clauses.map((c, idx) => (
                      <span
                        key={idx}
                        className="text-[10px] font-mono px-2 py-0.5 rounded bg-purple-100 text-purple-800"
                      >
                        {c.title} ({Math.round(c.score * 100)}% match)
                      </span>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* RAJUK Dhaka Policy Codebook Table */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display font-bold text-slate-900 text-base">
              RAJUK Dhaka Building Code Policy Catalog
            </h2>
            <p className="text-xs text-slate-500">
              Official reference rules for Malls, Markets, Schools, Residential &amp; CAAB Aviation Safeguarding across Dhaka
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {(['all', 'mall', 'market', 'school', 'residential'] as const).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setRuleFilter(f)}
                className={`px-3 py-1 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
                  ruleFilter === f
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {f === 'all' ? 'All Policies' : f.toUpperCase()}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {filteredRules.map((rule) => (
            <div
              key={rule.id}
              className="rounded-xl border border-slate-200 p-4 hover:border-blue-300 transition-colors bg-slate-50/50"
            >
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded bg-blue-100 text-blue-800">
                  {rule.id}
                </span>
                <span className="text-[11px] font-mono text-slate-500">{rule.category}</span>
              </div>
              <div className="font-semibold text-sm text-slate-900">{rule.title}</div>
              <p className="text-xs text-slate-600 mt-1 leading-relaxed">{rule.requirement}</p>
              <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono">
                <span className="text-emerald-700 font-semibold">{rule.numericLimit}</span>
                <span className="text-slate-400">{rule.clause}</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
