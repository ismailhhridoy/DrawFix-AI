import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import { useLang } from '../i18n';
import type { MsgKey } from '../i18n/en';
import {
  accountApi, type AccountUser, type AuditRow, type ProjectStatus, type ProjectSummary, type Role,
} from '../engine/accountApi';
import type { BuildingProject } from '../types/plan';

type Tab = 'mine' | 'queue' | 'audit' | 'users';

const STATUS_CHIP: Record<ProjectStatus, string> = {
  draft: 'bg-slate-100 text-slate-700',
  submitted: 'bg-blue-100 text-blue-800',
  changes_requested: 'bg-amber-100 text-amber-800',
  approved: 'bg-emerald-100 text-emerald-800',
  rejected: 'bg-red-100 text-red-800',
};

interface Props {
  user: AccountUser | null;
  project: BuildingProject | null;
  cloudId: number | null;
  demoLogin: boolean;
  onUser: (user: AccountUser | null) => void;
  onSaved: (id: number) => void;
  onOpenProject: (project: BuildingProject, id: number) => void;
  onClose: () => void;
}

export function AccountDialog({ user, project, cloudId, demoLogin, onUser, onSaved, onOpenProject, onClose }: Props) {
  const { t } = useLang();
  const [tab, setTab] = useState<Tab>('mine');
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [projects, setProjects] = useState<ProjectSummary[]>([]);
  const [audit, setAudit] = useState<AuditRow[]>([]);
  const [chain, setChain] = useState<string>('');
  const [users, setUsers] = useState<{ id: number; email: string; name: string; role: Role }[]>([]);
  const [comment, setComment] = useState('');
  const staff = user?.role === 'officer' || user?.role === 'admin';

  const refresh = useCallback(async () => {
    if (!user) return;
    const p = await accountApi.listProjects();
    if (p.data) setProjects(p.data.projects);
    if (tab === 'audit' && staff) {
      const a = await accountApi.audit();
      if (a.data) setAudit(a.data.entries);
    }
    if (tab === 'users' && user.role === 'admin') {
      const u = await accountApi.users();
      if (u.data) setUsers(u.data.users);
    }
  }, [user, tab, staff]);
  useEffect(() => { void refresh(); }, [refresh]);

  const submitAuth = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true);
    setMessage('');
    const email = String(f.get('email'));
    const password = String(f.get('password'));
    const res = mode === 'login'
      ? await accountApi.login(email, password)
      : await accountApi.register(email, String(f.get('name')), password);
    setBusy(false);
    if (res.data) onUser(res.data.user);
    else setMessage(res.error);
  };

  const act = async (work: () => Promise<{ ok: boolean; error: string }>, done?: string) => {
    setBusy(true);
    setMessage('');
    const r = await work();
    setBusy(false);
    setMessage(r.ok ? done ?? '' : r.error);
    await refresh();
    return r.ok;
  };

  const saveCurrent = async () => {
    if (!project) return;
    setBusy(true);
    const r = await accountApi.saveProject(project, cloudId ?? undefined);
    setBusy(false);
    if (r.data) {
      onSaved(r.data.id);
      setMessage(t('account.saved'));
    } else setMessage(r.error);
    await refresh();
  };

  const open = async (id: number) => {
    setBusy(true);
    const r = await accountApi.openProject(id);
    setBusy(false);
    if (r.data) {
      onOpenProject(r.data.project, id);
      onClose();
    } else setMessage(r.error);
  };

  const decide = (id: number, d: 'approved' | 'rejected' | 'changes_requested') =>
    act(() => accountApi.decide(id, d, comment), t('account.decided')).then((ok) => ok && setComment(''));

  const input = 'w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus-visible:outline-2 focus-visible:outline-[#2563EB]';
  const btn = 'px-3 py-1.5 text-xs font-semibold rounded-lg cursor-pointer disabled:opacity-50';
  const tabs: [Tab, MsgKey, boolean][] = [
    ['mine', 'account.tab.mine', true],
    ['queue', 'account.tab.queue', Boolean(staff)],
    ['audit', 'account.tab.audit', Boolean(staff)],
    ['users', 'account.tab.users', user?.role === 'admin'],
  ];
  const rows = tab === 'queue' ? projects.filter((p) => p.status === 'submitted') : projects.filter((p) => p.owner === user?.email);

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-start justify-center p-4 overflow-y-auto" role="dialog" aria-modal="true" aria-label={t('account.title')}>
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-2xl mt-12 p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg font-semibold text-slate-900">{user ? user.name : t('account.title')}</h2>
          <div className="flex items-center gap-3">
            {user && (
              <button type="button" className="text-xs font-semibold text-slate-600 hover:underline cursor-pointer"
                onClick={async () => { await accountApi.logout(); onUser(null); }}>
                {t('account.signOut')}
              </button>
            )}
            <button type="button" aria-label={t('account.close')} onClick={onClose} className="cursor-pointer text-slate-500 hover:text-slate-900">
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {!user ? (
          <form onSubmit={submitAuth} className="space-y-3">
            {mode === 'register' && (
              <input name="name" required placeholder={t('account.name')} autoComplete="name" className={input} />
            )}
            <input name="email" type="email" required placeholder={t('account.email')} autoComplete="email" className={input} />
            <input name="password" type="password" required placeholder={t('account.password')} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} className={input} />
            {mode === 'register' && <p className="text-xs text-slate-500">{t('account.passwordHint')}</p>}
            <div className="flex items-center gap-3">
              <button type="submit" disabled={busy} className={`${btn} text-white bg-[#12111A] hover:bg-[#2563EB]`}>
                {mode === 'login' ? t('account.signIn') : t('account.create')}
              </button>
              <button type="button" className="text-xs text-blue-800 hover:underline cursor-pointer" onClick={() => { setMode(mode === 'login' ? 'register' : 'login'); setMessage(''); }}>
                {mode === 'login' ? t('account.needAccount') : t('account.haveAccount')}
              </button>
            </div>
            {demoLogin && (
              <div className="border-t border-slate-200 pt-3 space-y-2">
                <p className="text-xs text-slate-500">{t('account.demoHint')}</p>
                <div className="flex gap-2">
                  {(['applicant', 'officer'] as const).map((r) => (
                    <button key={r} type="button" disabled={busy} className={`${btn} bg-slate-100 text-slate-800 hover:bg-slate-200`}
                      onClick={async () => {
                        setBusy(true);
                        const res = await accountApi.demo(r);
                        setBusy(false);
                        if (res.data) onUser(res.data.user);
                        else setMessage(res.error);
                      }}>
                      {t(r === 'officer' ? 'account.demoOfficer' : 'account.demoApplicant')}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </form>
        ) : (
          <>
            <div className="flex flex-wrap gap-1 text-xs">
              {tabs.filter(([, , show]) => show).map(([id, label]) => (
                <button key={id} type="button" onClick={() => setTab(id)}
                  className={`px-3 py-1.5 rounded-full cursor-pointer ${tab === id ? 'bg-[#12111A] text-white font-semibold' : 'bg-slate-100 text-slate-700'}`}>
                  {t(label)}
                </button>
              ))}
              <span className="ml-auto self-center text-slate-500">{t(`account.role.${user.role}`)}</span>
            </div>

            {(tab === 'mine' || tab === 'queue') && (
              <div className="space-y-3">
                {tab === 'mine' && (
                  <button type="button" disabled={busy || !project} onClick={() => void saveCurrent()} className={`${btn} text-white bg-blue-700 hover:bg-blue-800`}>
                    {cloudId ? t('account.saveUpdate') : t('account.saveNew')}
                  </button>
                )}
                {tab === 'queue' && (
                  <textarea value={comment} onChange={(e) => setComment(e.target.value)} placeholder={t('account.comment')} rows={2} className={input} />
                )}
                {rows.length === 0 && <p className="text-xs text-slate-500">{t(tab === 'queue' ? 'account.queueEmpty' : 'account.none')}</p>}
                <ul className="divide-y divide-slate-100">
                  {rows.map((p) => (
                    <li key={p.id} className="py-2.5 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2 text-sm">
                        <span className="font-semibold text-slate-900">{p.name}</span>
                        <span className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${STATUS_CHIP[p.status]}`}>{t(`account.status.${p.status}`)}</span>
                        <span className="text-xs text-slate-500">{t('account.counts', { f: p.failCount, w: p.warnCount })}</span>
                        {tab === 'queue' && <span className="text-xs text-slate-500">{p.owner}</span>}
                      </div>
                      {p.decisionComment && <p className="text-xs text-slate-600">{p.decidedBy}: {p.decisionComment}</p>}
                      <div className="flex flex-wrap gap-2">
                        <button type="button" disabled={busy} onClick={() => void open(p.id)} className={`${btn} bg-slate-100 text-slate-800 hover:bg-slate-200`}>{t('account.open')}</button>
                        {tab === 'mine' && (p.status === 'draft' || p.status === 'changes_requested') && (
                          <button type="button" disabled={busy} onClick={() => void act(() => accountApi.submitProject(p.id), t('account.submitted'))} className={`${btn} text-white bg-emerald-700 hover:bg-emerald-800`}>{t('account.submit')}</button>
                        )}
                        {tab === 'mine' && p.status === 'draft' && (
                          <button type="button" disabled={busy} onClick={() => void act(() => accountApi.deleteProject(p.id))} className={`${btn} text-red-700 bg-red-50 hover:bg-red-100`}>{t('account.delete')}</button>
                        )}
                        {tab === 'queue' && (
                          <>
                            <button type="button" disabled={busy} onClick={() => void decide(p.id, 'approved')} className={`${btn} text-white bg-emerald-700 hover:bg-emerald-800`}>{t('account.approve')}</button>
                            <button type="button" disabled={busy} onClick={() => void decide(p.id, 'changes_requested')} className={`${btn} text-amber-900 bg-amber-100 hover:bg-amber-200`}>{t('account.changes')}</button>
                            <button type="button" disabled={busy} onClick={() => void decide(p.id, 'rejected')} className={`${btn} text-red-800 bg-red-100 hover:bg-red-200`}>{t('account.reject')}</button>
                          </>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {tab === 'audit' && (
              <div className="space-y-2">
                <div className="flex items-center gap-3">
                  <button type="button" className={`${btn} bg-slate-100 text-slate-800 hover:bg-slate-200`}
                    onClick={async () => {
                      const r = await accountApi.verifyAudit();
                      setChain(r.data ? (r.data.ok ? t('account.chainOk', { n: r.data.checked }) : t('account.chainBad', { n: r.data.brokenAt ?? 0 })) : r.error);
                    }}>
                    {t('account.verify')}
                  </button>
                  <span role="status" className="text-xs text-slate-700">{chain}</span>
                </div>
                <ul className="max-h-72 overflow-y-auto text-xs divide-y divide-slate-100 font-mono">
                  {audit.map((a) => (
                    <li key={a.id} className="py-1.5">{a.at.slice(0, 19).replace('T', ' ')} · {a.actor_email} · {a.action} · {a.target}{a.detail ? ` · ${a.detail}` : ''}</li>
                  ))}
                </ul>
              </div>
            )}

            {tab === 'users' && (
              <ul className="divide-y divide-slate-100 text-sm">
                {users.map((u) => (
                  <li key={u.id} className="py-2 flex items-center justify-between gap-3">
                    <span>{u.name} <span className="text-xs text-slate-500">{u.email}</span></span>
                    <select value={u.role} disabled={u.id === user.id || busy} aria-label={t('account.roleOf', { n: u.name })}
                      onChange={(e) => void act(() => accountApi.setRole(u.id, e.target.value as Role))}
                      className="rounded-lg border border-slate-300 px-2 py-1 text-xs">
                      {(['applicant', 'officer', 'admin'] as Role[]).map((r) => <option key={r} value={r}>{t(`account.role.${r}`)}</option>)}
                    </select>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
        {message && <p role="status" className="text-xs text-amber-800">{message}</p>}
      </div>
    </div>
  );
}
