import { useEffect, useRef } from 'react';
import { MessageCircle, Send, X } from 'lucide-react';
import { Bi, useLang } from '../i18n';
import { usePersist } from '../ai/persist';
import { requestRagQuery } from '../engine/aiFallback';
import type { BuildingProject, ComplianceAudit, RagQueryResponse } from '../types/plan';

interface Turn {
  q: string;
  a: RagQueryResponse | null;
}

/** Shared by any screen: set a question here and the assistant opens with it asked. */
export function useAssistantInbox() {
  return usePersist<string>('assistant:ask', '');
}

/** Rule help as a chat on the right of every screen. Answers come from the code notes and this plan's measurements. */
export function RuleAssistant({ project, audit }: { project?: BuildingProject | null; audit?: ComplianceAudit | null }) {
  const { t } = useLang();
  const k = `assistant:${project?.id ?? 'home'}`;
  const [open, setOpen] = usePersist(`${k}:open`, false);
  const [turns, setTurns] = usePersist<Turn[]>(`${k}:turns`, []);
  const [draft, setDraft] = usePersist(`${k}:draft`, '');
  const [busy, setBusy] = usePersist(`${k}:busy`, false);
  const [inbox, setInbox] = useAssistantInbox();
  const endRef = useRef<HTMLDivElement>(null);

  const ask = async (text: string) => {
    const q = text.trim();
    if (!q || busy) return;
    setDraft('');
    setBusy(true);
    setTurns((p) => [...p, { q, a: null }]);
    const a = await requestRagQuery(q, project, audit);
    setTurns((p) => p.map((x, i) => (i === p.length - 1 ? { ...x, a } : x)));
    setBusy(false);
  };

  // A screen can send a question here (for example "Ask about this finding").
  useEffect(() => {
    if (!inbox) return;
    setOpen(true);
    setInbox('');
    void ask(inbox);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inbox]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'end' });
  }, [turns, open]);

  const presets = [t('report.q1'), t('report.q2'), t('report.q3'), t('report.q4'), t('assistant.q5'), t('assistant.q6'), t('assistant.q7'), t('assistant.q8')];

  return (
    <>
      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label={t('assistant.button')}
          className="fixed right-4 bottom-4 z-40 inline-flex items-center gap-2.5 px-5 py-3 rounded-full bg-[#2563EB] text-white text-sm font-semibold shadow-xl shadow-blue-900/30 hover:bg-[#12111A] transition-colors cursor-pointer print:hidden"
        >
          <MessageCircle className="w-5 h-5" aria-hidden="true" />
          {t('assistant.button')}
        </button>
      )}
      {open && (
        <aside
          aria-label={t('assistant.title')}
          className="fixed right-0 top-0 bottom-0 z-50 w-full sm:w-[380px] bg-white border-l border-slate-200 shadow-2xl flex flex-col print:hidden"
        >
          <div className="flex items-center justify-between gap-3 px-4 py-3 bg-[#12111A] text-white">
            <div className="flex items-center gap-3">
              <span className="w-9 h-9 rounded-full bg-[#2563EB] flex items-center justify-center shrink-0"><MessageCircle className="w-5 h-5" aria-hidden="true" /></span>
              <div>
                <h2 className="font-display text-sm font-bold">{t('assistant.title')}</h2>
                <p className="text-[11px] text-white/70">{t('assistant.lead')}</p>
              </div>
            </div>
            <button type="button" onClick={() => setOpen(false)} aria-label={t('assistant.close')} className="p-1.5 rounded-md hover:bg-white/15 cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3">
            {turns.length === 0 && <p className="text-xs text-slate-600">{t('assistant.empty')}</p>}
            {turns.map((turn, i) => (
              <div key={i} className="space-y-2">
                <div className="ml-8 rounded-xl rounded-tr-sm bg-[#2563EB] text-white text-xs px-3 py-2">{turn.q}</div>
                <div className="mr-4 rounded-xl rounded-tl-sm bg-slate-50 border border-slate-200 text-xs text-slate-900 px-3 py-2 space-y-2">
                  {turn.a ? (
                    <>
                      <Bi className="leading-relaxed" en={turn.a.answerEn} bn={turn.a.answerBn} />
                      {turn.a.citations.length > 0 && (
                        <div className="text-[11px] font-mono text-blue-800">{turn.a.citations.map((c) => c.clause).join(' · ')}</div>
                      )}
                    </>
                  ) : (
                    <span className="text-slate-500">{t('report.lookup.loading')}</span>
                  )}
                </div>
              </div>
            ))}
            <div ref={endRef} />
          </div>
          <div className="px-3 pt-2 pb-1 border-t border-slate-200 bg-slate-50">
            <div className="text-[11px] font-semibold text-slate-500 mb-1">{t('assistant.more')}</div>
            <div className="flex gap-1.5 overflow-x-auto pb-1.5">
              {presets.map((q) => (
                <button key={q} type="button" disabled={busy} onClick={() => void ask(q)} className="shrink-0 max-w-[16rem] text-left text-[11px] px-2.5 py-1.5 rounded-full border border-[#2563EB]/30 bg-white text-[#12111A] hover:bg-blue-50 disabled:opacity-50 cursor-pointer">
                  {q}
                </button>
              ))}
            </div>
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void ask(draft);
            }}
            className="flex gap-2 p-3 border-t border-slate-200"
          >
            <input
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              aria-label={t('report.lookup.placeholder')}
              placeholder={t('report.lookup.placeholder')}
              className="flex-1 bg-white border border-slate-300 rounded-lg px-3 py-2 text-xs"
            />
            <button type="submit" disabled={busy || !draft.trim()} className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-[#2563EB] hover:bg-[#12111A] rounded-lg disabled:opacity-40 cursor-pointer">
              <Send className="w-3.5 h-3.5" /> {t('report.lookup.ask')}
            </button>
          </form>
        </aside>
      )}
    </>
  );
}
