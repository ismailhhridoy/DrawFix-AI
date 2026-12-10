import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { PrintReport } from './PrintReport';
import { buildMarkupPdf } from '../engine/markup';
import { Bi, useLang } from '../i18n';
import { jsPDF } from 'jspdf';
import {
  Copy,
  Check,
  FileDown,
  ExternalLink,
  FileText,
} from 'lucide-react';
import { requestDeficiencyMemo } from '../engine/aiFallback';
import {
  buildScrutinyObjectionSheetText,
  type ReviewerRole,
} from '../engine/localIntelligence';
import type {
  BuildingProject,
  ComplianceAudit,
  DeficiencyMemo,
  RemediationDelta,
} from '../types/plan';

interface StepExportProps {
  project: BuildingProject;
  beforeAudit: ComplianceAudit;
  afterAudit: ComplianceAudit;
  deltas: RemediationDelta[];
  reviewerRole: ReviewerRole;
  onChangeReviewerRole: (role: ReviewerRole) => void;
  /** The role was chosen on the landing page, so the switch is hidden. */
  roleLocked?: boolean;
  shareUrl: string | null;
  onOpen3DView: () => void;
}

export function StepExport({
  project,
  beforeAudit,
  afterAudit,
  deltas,
  reviewerRole,
  onChangeReviewerRole,
  roleLocked = false,
  shareUrl,
  onOpen3DView,
}: StepExportProps) {
  const { showEn, showBn, t, num } = useLang();
  const [printAt, setPrintAt] = useState<Date | null>(null);
  const [copied, setCopied] = useState(false);
  const [memo, setMemo] = useState<DeficiencyMemo | null>(null);
  const [generatingMemo, setGeneratingMemo] = useState(false);
  const [copiedMemo, setCopiedMemo] = useState(false);

  const primaryFloor = project.floors[0];
  const totalRooms = project.floors.reduce((s, f) => s + f.rooms.length, 0);
  const totalHeightM = (project.floors.length * project.storyHeightM).toFixed(1);
  const m = beforeAudit.metrics;

  // A link the client can open: the plan is saved on the server under a random token.
  const [sharedUrl, setSharedUrl] = useState<string | null>(null);
  const [sharing, setSharing] = useState(false);
  const [shareError, setShareError] = useState<string | null>(null);
  const linkUrl = sharedUrl ?? shareUrl;

  const handleCreateLink = async () => {
    setSharing(true);
    setShareError(null);
    try {
      const res = await fetch('/api/share', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ project }),
      });
      const body = (await res.json().catch(() => ({}))) as { token?: string; error?: string };
      if (!res.ok || !body.token) throw new Error(body.error || t('export.link.failed'));
      setSharedUrl(`${window.location.origin}/?share=${body.token}`);
    } catch (e) {
      setShareError(e instanceof Error ? e.message : t('export.link.failed'));
    } finally {
      setSharing(false);
    }
  };

  const handleCopyLink = async () => {
    try {
      if (!linkUrl) return;
      await navigator.clipboard.writeText(linkUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  // Mount the print view, let it render, open the print dialog, then unmount.
  useEffect(() => {
    if (!printAt) return;
    const done = () => setPrintAt(null);
    window.addEventListener('afterprint', done);
    const id = window.setTimeout(() => window.print(), 50);
    return () => {
      window.clearTimeout(id);
      window.removeEventListener('afterprint', done);
    };
  }, [printAt]);

  const handleGenerateMemo = async () => {
    setGeneratingMemo(true);
    const res = await requestDeficiencyMemo(project, beforeAudit, afterAudit);
    setMemo(res);
    setGeneratingMemo(false);
  };

  const getMemoPlainText = () => {
    if (!memo) return '';
    const enPart = showEn || !memo.memoBodyBn ? [memo.subjectEn, '', memo.memoBodyEn, ''] : [];
    const bnPart = showBn && memo.memoBodyBn ? [memo.subjectBn, '', memo.memoBodyBn, ''] : [];
    return [
      ...enPart,
      ...bnPart,
      'References:',
      ...memo.citedClauses.map((c) => `- ${c}`),
    ].join('\n');
  };

  const handleCopyMemo = async () => {
    try {
      await navigator.clipboard.writeText(getMemoPlainText());
      setCopiedMemo(true);
      setTimeout(() => setCopiedMemo(false), 2000);
    } catch {
      setCopiedMemo(false);
    }
  };

  const handleDownloadMemoTxt = () => {
    if (!memo) return;
    const blob = new Blob([getMemoPlainText()], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const safeName = (primaryFloor?.sourceFileName || project.id).replace(/\.dxf$/i, '');
    a.href = url;
    a.download = `${safeName}_draft_review_note.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadPdf = () => {
    const doc = new jsPDF({ unit: 'mm', format: 'a4' });
    const L = 15;
    const W = 180;
    let y = 18;
    const safe = (text: string) =>
      text
        .replace(/[^\x20-\x7E\n]/g, '-')
        .replace(/[–—]/g, '-')
        .replace(/[“”]/g, '"')
        .replace(/²/g, '2')
        .replace(/→/g, '->')
        .replace(/≥/g, '>=')
        .replace(/≤/g, '<=')
        .replace(/[^\x20-\x7E\xA0-\xFF]/g, '');
    const ensure = (need: number) => {
      if (y + need > 282) {
        doc.addPage();
        y = 18;
      }
    };
    const para = (text: string, size = 8.5, indent = 0, bold = false, gap = 1.5) => {
      doc.setFont('helvetica', bold ? 'bold' : 'normal');
      doc.setFontSize(size);
      const lines = doc.splitTextToSize(safe(text), W - indent) as string[];
      const lh = size * 0.45;
      ensure(lines.length * lh + gap);
      doc.text(lines, L + indent, y);
      y += lines.length * lh + gap;
    };
    const heading = (text: string) => {
      ensure(12);
      y += 3;
      doc.setTextColor(15, 23, 42);
      para(text, 11, 0, true, 2.5);
    };

    doc.setTextColor(15, 23, 42);
    para('DrawFix Ai: compliance audit report', 16, 0, true, 2);
    doc.setTextColor(80, 90, 105);
    para(
      `${project.name} | ${project.floors.length} floor${project.floors.length === 1 ? '' : 's'}, ${totalHeightM} m | plan ${primaryFloor.bounds.widthM} m x ${primaryFloor.bounds.heightM} m | ${totalRooms} rooms | ${new Date().toISOString().slice(0, 10)}`
    );
    doc.setDrawColor(180, 190, 200);
    doc.line(L, y + 1, L + W, y + 1);
    y += 5;
    doc.setTextColor(15, 23, 42);

    para('What this report is', 10, 0, true);
    para(
      'Advisory pre-submission compliance screening. This report is not a statutory approval and not an official RAJUK or Fire Service document. Every measurement was computed deterministically from the DXF geometry. Limits marked VERIFIED were read in the BNBC 2020 text (Part 3, Chapter 1). Limits marked SCREENING are advisory values that a qualified reviewer must confirm against the gazette. The source DXF file was not modified.'
    );

    heading(
      `Result: ${beforeAudit.failCount} fail, ${beforeAudit.warnCount} warn, ${beforeAudit.passedCount} checks passed`
    );
    if (m) {
      para(
        m.plotAreaSqM > 0
          ? `Zoning screening: plot ${m.plotAreaSqM} m2, ground floor ${m.groundFootprintSqM} m2, coverage ${m.mgcPercent}% (screening limit ${m.maxAllowedMgcPercent}%), FAR ${m.achievedFar} (screening limit ${m.maxAllowedFar}).`
          : 'Zoning not screened: plot data was not entered.'
      );
      para(
        `Estimates on assumed factors: peak floor load ${m.peakFloorLoad} persons (${m.totalOccupantLoad} in building), ground exit capacity ${m.groundExitCapacityPersons} persons, stair capacity ${m.stairCapacityPersons} persons.`
      );
    }
    if (beforeAudit.floorSummaries && beforeAudit.floorSummaries.length > 1) {
      beforeAudit.floorSummaries.forEach((fs) => {
        para(
          `[${fs.floorLabel}] ${fs.floorName}: ${fs.failCount} fail, ${fs.warnCount} warn, slowest escape ${fs.worstEscapeSec > 0 ? `${fs.worstEscapeSec.toFixed(1)} s` : 'not measured'}${fs.trappedRoomCount > 0 ? `, ${fs.trappedRoomCount} rooms with no route` : ''}`,
          8.5,
          3
        );
      });
    }

    heading('Findings');
    if (beforeAudit.violations.length === 0) para('Nothing was flagged.');
    beforeAudit.violations.forEach((v, idx) => {
      ensure(16);
      const flTag = v.floorLabel ? `[${v.floorLabel}] ` : '';
      para(`${idx + 1}. ${flTag}${v.status}: ${v.ruleName} (${v.roomName})`, 9.5, 0, true, 1);
      para(
        `${v.blocked ? 'No route found' : `Measured ${v.measuredValue} ${v.unit}, limit ${v.comparator} ${v.limitValue} ${v.unit}`} | ${(v.basis || 'screening').toUpperCase()} | ${v.citation}`,
        8,
        3,
        false,
        1
      );
      para(v.aiExplanation?.source === 'gemini' ? v.aiExplanation.en : v.description, 8.5, 3, false, 3);
    });

    heading('Not checked');
    const skipped = beforeAudit.notChecked || [];
    if (skipped.length === 0) {
      para('No check was skipped for missing data.');
    } else {
      skipped.forEach((n) => para(`- ${n.floorLabel ? `[${n.floorLabel}] ` : ''}${n.item}: ${n.reason}`, 8.5, 3));
    }
    para(
      'Outside this tool entirely: structural design, fire resistance of construction, detection and suppression systems, building services, accessibility, and anything not visible in a floor plan.',
      8.5,
      3
    );

    if (deltas.length > 0) {
      heading(
        `Proposed changes (applied to a copy of the geometry): ${afterAudit.failCount} fail, ${afterAudit.warnCount} warn afterwards`
      );
      deltas.forEach((d, idx) => para(`${idx + 1}. ${d.summary}`, 8.5, 3));
    }

    const safeName = (primaryFloor?.sourceFileName || project.id).replace(/\.dxf$/i, '');
    doc.save(`${safeName}_drawfix_report.pdf`);
  };

  const handleDownloadMarkup = () => {
    const safeName = (primaryFloor?.sourceFileName || project.id).replace(/\.dxf$/i, '');
    buildMarkupPdf(project, beforeAudit).save(`${safeName}_marked_up_drawing.pdf`);
  };

  const handleDownloadWorksheet = () => {
    const text = buildScrutinyObjectionSheetText(project, beforeAudit, reviewerRole);
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const safeName = (primaryFloor?.sourceFileName || project.id).replace(/\.dxf$/i, '');
    a.href = url;
    a.download =
      reviewerRole === 'government'
        ? `${safeName}_scrutiny_objection_sheet.txt`
        : `${safeName}_architect_validation_brief.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <main className="w-full max-w-[1080px] mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200/90 pb-5">
        <div className="space-y-1.5">
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
            {t('export.title')}
          </h1>
          <p className="text-sm text-slate-600">
            {roleLocked && reviewerRole === 'government' ? t('export.lead.officer') : t('export.lead')}
          </p>
        </div>

        <div className="flex flex-col items-start sm:items-end gap-1.5 shrink-0 self-start sm:self-auto">
        <div className={`${roleLocked ? 'hidden' : 'inline-flex'} items-center gap-1 p-1 bg-slate-200/70 rounded-lg text-xs`}>
          <button
            type="button"
            onClick={() => onChangeReviewerRole('architect')}
            className={`px-2.5 py-1.5 font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              reviewerRole === 'architect'
                ? 'bg-white text-slate-900 shadow-2xs font-semibold'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {t('export.role.arch')}
          </button>
          <button
            type="button"
            onClick={() => onChangeReviewerRole('government')}
            className={`px-2.5 py-1.5 font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              reviewerRole === 'government'
                ? 'bg-slate-900 text-white shadow-2xs font-semibold'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {t('export.role.gov')}
          </button>
        </div>
        <p className="text-[11px] text-slate-500 max-w-[16rem] sm:text-right">{t('export.role.note')}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* PDF Export Card */}
        <div className="bg-white border border-slate-200/90 rounded-2xl shadow-[0_10px_30px_-18px_rgba(15,23,42,0.28)] p-6 flex flex-col justify-between space-y-6">
          <div className="space-y-3">
            <h2 className="font-display text-lg font-semibold text-slate-900">
              {t('export.pdf.title')}
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              {t('export.pdf.lead')}
            </p>
            <div className="pt-2 grid grid-cols-1 sm:grid-cols-2 gap-2 text-sm text-slate-800 tabular-nums">
              <div className="rounded-xl bg-slate-50 border border-slate-200/70 px-3.5 py-2.5">
                {t('export.floorsAudited', { n: project.floors.length, h: num(totalHeightM) })}
              </div>
              <div className="rounded-xl bg-slate-50 border border-slate-200/70 px-3.5 py-2.5">
                {t('export.findings', { f: beforeAudit.failCount, w: beforeAudit.warnCount })}
              </div>
              <div className="rounded-xl bg-slate-50 border border-slate-200/70 px-3.5 py-2.5">{t('export.notChecked', { n: (beforeAudit.notChecked || []).length })}</div>
              <div className="rounded-xl bg-slate-50 border border-slate-200/70 px-3.5 py-2.5">{t('export.withChanges', { f: afterAudit.failCount })}</div>
            </div>
          </div>

          <div className="space-y-3">
            {(
              [
                {
                  key: 'pdf',
                  onClick: handleDownloadPdf,
                  label: t('export.pdf.download'),
                  note: t('export.pdf.note'),
                  cls: 'text-white bg-blue-700 hover:bg-blue-800 shadow-xs',
                  icon: <FileDown className="w-4 h-4" />,
                },
                {
                  key: 'markup',
                  onClick: handleDownloadMarkup,
                  label: t('export.markup.download'),
                  note: t('export.markup.note'),
                  cls: 'text-red-800 bg-red-50 border border-red-200 hover:bg-red-100',
                  icon: <FileDown className="w-4 h-4" />,
                },
                {
                  key: 'print',
                  onClick: () => setPrintAt(new Date()),
                  label: t('print.button'),
                  note: t('print.hint'),
                  cls: 'text-blue-800 bg-blue-50 border border-blue-200 hover:bg-blue-100',
                  icon: <FileText className="w-4 h-4" />,
                },
                {
                  key: 'txt',
                  onClick: handleDownloadWorksheet,
                  label: reviewerRole === 'government' ? t('export.sheet.gov') : t('export.sheet.arch'),
                  note: reviewerRole === 'government' ? t('export.sheet.govNote') : t('export.sheet.archNote'),
                  cls: 'text-slate-900 bg-white border border-slate-300 hover:bg-slate-50',
                  icon: <FileText className="w-4 h-4 text-slate-600" />,
                },
              ] as const
            ).map((row) => (
              <div key={row.key} className="grid grid-cols-1 sm:grid-cols-[minmax(0,15rem)_1fr] gap-2 sm:gap-4 items-center">
                <button
                  type="button"
                  onClick={row.onClick}
                  className={`inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${row.cls}`}
                >
                  {row.icon}
                  {row.label}
                </button>
                <p className="text-xs text-slate-600 leading-snug">{row.note}</p>
              </div>
            ))}
          </div>
          {printAt &&
            createPortal(
              <div className="print-report">
                <PrintReport
                  project={project}
                  beforeAudit={beforeAudit}
                  afterAudit={afterAudit}
                  deltas={deltas}
                  generatedAt={printAt}
                />
              </div>,
              document.body
            )}
        </div>

        {/* Shareable 3D Simulation URL (architects send this; officers send the objection sheet) */}
        {!(roleLocked && reviewerRole === 'government') && (
        <div className="bg-white border border-slate-200/90 rounded-2xl shadow-[0_10px_30px_-18px_rgba(15,23,42,0.28)] p-6 flex flex-col justify-between space-y-6">
          <div className="space-y-3">
            <h2 className="font-display text-lg font-semibold text-slate-900">
              {t('export.link.titleClient')}
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              {t('export.link.lead')}
            </p>
            {linkUrl && (
              <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 font-mono text-[11px] text-slate-700 break-all">
                {linkUrl}
              </div>
            )}
            {shareError && <p role="alert" className="text-xs text-red-700">{shareError}</p>}
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={sharedUrl ? handleCopyLink : handleCreateLink}
              disabled={sharing}
              className="disabled:opacity-40 disabled:cursor-not-allowed flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-semibold text-slate-900 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors cursor-pointer"
            >
              {copied ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
              {copied ? t('common.copied') : sharing ? t('export.link.creating') : sharedUrl ? t('export.copyLink') : t('export.link.create')}
            </button>
            <button
              type="button"
              onClick={onOpen3DView}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              {t('export.open3d')}
            </button>
          </div>
        </div>
        )}
      </div>

      {/* One-Click RAJUK / FSCD Scrutiny Deficiency Memo */}
      <div className="bg-white border border-slate-200/90 rounded-2xl shadow-[0_10px_30px_-18px_rgba(15,23,42,0.28)] p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 pb-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <FileText className="w-4 h-4 text-slate-600 shrink-0" />
              <h2 className="font-display text-lg font-semibold text-slate-900">
                {t('export.memo.title')}
              </h2>
            </div>
          </div>

          <button
            type="button"
            disabled={generatingMemo}
            onClick={() => void handleGenerateMemo()}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors cursor-pointer disabled:opacity-50 shrink-0 shadow-xs"
          >
            <FileText className="w-3.5 h-3.5" />
            {generatingMemo ? t('export.memo.drafting') : memo ? t('export.memo.again') : t('export.memo.title')}
          </button>
        </div>

        {memo && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3 text-xs font-mono">
                <span
                  className={`font-bold ${
                    memo.decisionStatus === 'OBJECTION_RAISED'
                      ? 'text-red-700'
                      : memo.decisionStatus === 'CONDITIONAL_REVIEW'
                        ? 'text-amber-700'
                        : 'text-emerald-700'
                  }`}
                >
                  {memo.decisionStatus === 'OBJECTION_RAISED'
                    ? t('export.memo.issues')
                    : memo.decisionStatus === 'CONDITIONAL_REVIEW'
                      ? t('export.memo.warnings')
                      : t('export.memo.nothing')}
                </span>
                <span className="text-slate-400">·</span>
                <span className="text-slate-500">
                  {t('export.memo.ready')}
                </span>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void handleCopyMemo()}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-800 border border-slate-300 bg-white hover:bg-slate-50 rounded-lg cursor-pointer"
                >
                  {copiedMemo ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                  {copiedMemo ? t('common.copied') : t('common.copy')}
                </button>
                <button
                  type="button"
                  onClick={handleDownloadMemoTxt}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-800 border border-slate-300 bg-white hover:bg-slate-50 rounded-lg cursor-pointer"
                >
                  <FileDown className="w-3.5 h-3.5" />
                  .TXT
                </button>
              </div>
            </div>

            <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 space-y-2">
              <Bi as="div" className="text-xs font-bold text-slate-900" en={memo.subjectEn} bn={memo.subjectBn} />
              <Bi
                as="div"
                className="whitespace-pre-wrap font-sans text-xs text-slate-800 leading-relaxed"
                en={memo.memoBodyEn}
                bn={memo.memoBodyBn}
              />
            </div>

            <div className="text-[11px] font-mono text-slate-600">
              <strong>References:</strong> {memo.citedClauses.join(' · ')}
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
