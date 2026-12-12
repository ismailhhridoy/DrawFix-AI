import { useLang } from '../i18n';
import { buildAuditRecord } from '../engine/auditRecord';
import { divisionById, useDivision } from '../engine/jurisdiction';
import type { BuildingProject, ComplianceAudit, RemediationDelta } from '../types/plan';

/** The facts that make a report defensible: when, by which engine and rule set, for which exact drawing. */
export function AuditRecordCard({ project, audit, deltas }: { project: BuildingProject; audit: ComplianceAudit; deltas: RemediationDelta[] }) {
  const { t, uiLang } = useLang();
  const [division] = useDivision();
  const r = buildAuditRecord(project, audit, deltas);
  const rows: [string, string][] = [
    [t('audit.checkedAt'), r.checkedAt],
    [t('audit.engine'), r.engine],
    [t('audit.ruleSet'), r.ruleSet],
    [t('ready.office'), `${uiLang === 'bn' ? divisionById(division.id).officeBn : division.office} (${uiLang === 'bn' ? division.bn : division.en})`],
    [t('audit.fingerprint'), r.fingerprint],
    [t('audit.approved'), deltas.length === 0 ? t('audit.none') : String(r.approvedFixes)],
  ];
  return (
    <section className="bg-white border border-slate-200/90 rounded-2xl shadow-[0_10px_30px_-18px_rgba(15,23,42,0.28)] p-5 space-y-3">
      <div>
        <h2 className="font-display text-base font-bold text-slate-900">{t('audit.title')}</h2>
        <p className="text-xs text-slate-600">{t('audit.lead')}</p>
      </div>
      <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-2 text-xs">
        {rows.map(([k, v]) => (
          <div key={k} className="flex justify-between gap-3 border-b border-slate-100 pb-1.5">
            <dt className="text-slate-500">{k}</dt>
            <dd className="font-mono font-semibold text-slate-900 text-right">{v}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
