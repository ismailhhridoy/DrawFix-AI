/** Browser calls for accounts, saved projects, officer decisions and the audit log. */
import type { BuildingProject } from '../types/plan';

export type Role = 'applicant' | 'officer' | 'admin';
export interface AccountUser { id: number; email: string; name: string; role: Role }
export type ProjectStatus = 'draft' | 'submitted' | 'changes_requested' | 'approved' | 'rejected';
export interface ProjectSummary {
  id: number; name: string; status: ProjectStatus; failCount: number; warnCount: number;
  owner: string; decidedBy: string | null; decisionComment: string | null; updatedAt: string;
}
export interface AuditRow { id: number; at: string; actor_email: string; action: string; target: string; detail: string }

export interface Reply<T> { ok: boolean; data: T | null; error: string }

async function call<T>(method: string, path: string, body?: unknown): Promise<Reply<T>> {
  try {
    const res = await fetch(path, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const json = await res.json().catch(() => ({}));
    return res.ok ? { ok: true, data: json as T, error: '' } : { ok: false, data: null, error: String(json?.error || res.statusText) };
  } catch {
    return { ok: false, data: null, error: 'Could not reach the server.' };
  }
}

export const accountApi = {
  me: () => call<{ accounts: boolean; demoLogin?: boolean; user: AccountUser | null }>('GET', '/api/auth/me'),
  demo: (role: 'applicant' | 'officer') => call<{ user: AccountUser }>('POST', '/api/auth/demo', { role }),
  register: (email: string, name: string, password: string) => call<{ user: AccountUser }>('POST', '/api/auth/register', { email, name, password }),
  login: (email: string, password: string) => call<{ user: AccountUser }>('POST', '/api/auth/login', { email, password }),
  logout: () => call<{ ok: boolean }>('POST', '/api/auth/logout', {}),
  listProjects: () => call<{ projects: ProjectSummary[] }>('GET', '/api/projects'),
  saveProject: (project: BuildingProject, id?: number) => call<{ id: number; status: ProjectStatus }>('POST', '/api/projects', { project, id }),
  openProject: (id: number) => call<ProjectSummary & { project: BuildingProject }>('GET', `/api/projects/${id}`),
  deleteProject: (id: number) => call<{ ok: boolean }>('DELETE', `/api/projects/${id}`),
  submitProject: (id: number) => call<{ status: ProjectStatus }>('POST', `/api/projects/${id}/submit`, {}),
  decide: (id: number, decision: 'approved' | 'rejected' | 'changes_requested', comment: string) =>
    call<{ status: ProjectStatus }>('POST', `/api/projects/${id}/decision`, { decision, comment }),
  audit: () => call<{ entries: AuditRow[] }>('GET', '/api/audit'),
  verifyAudit: () => call<{ ok: boolean; checked: number; brokenAt?: number }>('GET', '/api/audit/verify'),
  users: () => call<{ users: (AccountUser & { created_at: string })[] }>('GET', '/api/admin/users'),
  setRole: (id: number, role: Role) => call<{ ok: boolean }>('POST', `/api/admin/users/${id}/role`, { role }),
};
