import { useLang } from '../i18n';
import { checkCompleteness } from '../engine/completeness';
import { DIVISIONS, RULE_SET, useDivision, type DivisionId } from '../engine/jurisdiction';
import type { BuildingProject } from '../types/plan';

/** What the drawing contains and who approves it, shown before any rule runs. */
export function ReadinessCard({ project }: { project: BuildingProject }) {
  const { t, num, uiLang } = useLang();
  const [division, setDivision] = useDivision();
  const items = checkCompleteness(project);
  const missing = items.filter((i) => !i.ok);
  const sum = (pick: (f: BuildingProject['floors'][number]) => number) => project.floors.reduce((s, f) => s + pick(f), 0);
  const exits = sum((f) => f.doors.filter((d) => d.isExit).length);
  const facts: [string, string][] = [
    [t('ready.floors'), num(project.floors.length)],
    [t('ready.height'), `${num(project.storyHeightM, 1)} m`],
    [t('ready.total'), `${num(project.floors.length * project.storyHeightM, 1)} m`],
    [t('ready.rooms'), num(sum((f) => f.rooms.length))],
    [t('ready.doors'), num(sum((f) => f.doors.length))],
    [t('ready.exits'), num(exits)],
    [t('ready.stairs'), num(sum((f) => f.stairs.length))],
    [t('ready.checks'), `${num(items.length - missing.length)}/${num(items.length)}`],
  ];
  return (
    <div className="bg-white border border-slate-200/90 rounded-2xl shadow-[0_10px_30px_-18px_rgba(15,23,42,0.28)] p-5 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-base font-bold text-slate-900">{t('ready.title')}</h2>
          <p className="text-xs text-slate-600">{t('ready.lead')}</p>
        </div>
        <label className="text-xs">
          <span className="block text-slate-600 font-medium mb-1">{t('upload.division')}</span>
          <select
            value={division.id}
            onChange={(e) => setDivision(e.target.value as DivisionId)}
            className="bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-slate-900"
          >
            {DIVISIONS.map((d) => (
              <option key={d.id} value={d.id}>{uiLang === 'bn' ? d.bn : d.en}</option>
            ))}
          </select>
        </label>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 tabular-nums">
        {facts.map(([label, value]) => (
          <div key={label} className="rounded-xl bg-slate-50 border border-slate-200/70 px-3 py-2">
            <div className="text-[11px] text-slate-500">{label}</div>
            <div className="text-sm font-semibold text-slate-900">{value}</div>
          </div>
        ))}
      </div>
      <p className="text-xs text-slate-700">
        <span className="font-semibold">{t('ready.office')}:</span> {uiLang === 'bn' ? division.officeBn : division.office} + FSCD
        {' · '}
        <span className="font-semibold">{t('ready.ruleset')}:</span> {RULE_SET}
        {division.localAmendments.length === 0 && (
          <span className="block text-slate-500 mt-0.5">{t('ready.local', { d: uiLang === 'bn' ? division.bn : division.en })}</span>
        )}
      </p>
      {missing.length === 0 ? (
        <p className="text-xs text-emerald-800">{t('complete.all')}</p>
      ) : (
        <ul className="space-y-1 text-xs text-slate-700">
          {missing.map((item) => (
            <li key={item.id}>
              <span className="font-semibold text-amber-800">
                {t(`complete.${item.id}`)}
                {project.floors.length > 1 && item.floors.length > 0 ? ` (${item.floors.join(', ')})` : ''}
              </span>{' '}
              {t(`complete.${item.id}.fix`)}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
