import type {
  Session,
  CreateSessionRequest,
  DirectoryListing,
  HealthResponse,
} from './types';

async function fetchJSON<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...options?.headers,
    },
  });
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`${res.status}: ${body}`);
  }
  return res.json();
}

export function createApi(baseUrl: string) {
  const api = baseUrl.replace(/\/$/, '');

  return {
    health: () => fetchJSON<HealthResponse>(`${api}/api/health`),

    listSessions: () => fetchJSON<Session[]>(`${api}/api/sessions`),

    getSession: (id: string) => fetchJSON<Session>(`${api}/api/sessions/${id}`),

    createSession: (req: CreateSessionRequest) =>
      fetchJSON<Session>(`${api}/api/sessions`, {
        method: 'POST',
        body: JSON.stringify(req),
      }),

    deleteSession: (id: string) =>
      fetchJSON<{ ok: boolean }>(`${api}/api/sessions/${id}`, {
        method: 'DELETE',
      }),

    listDirectories: (path?: string) => {
      const params = path ? `?path=${encodeURIComponent(path)}` : '';
      return fetchJSON<DirectoryListing>(`${api}/api/directories${params}`);
    },

    createDirectory: (parentPath: string, name: string) =>
      fetchJSON<{ path: string }>(`${api}/api/directories`, {
        method: 'POST',
        body: JSON.stringify({ parentPath, name }),
      }),

    wsUrl: (sessionId: string) => {
      const wsBase = api.replace(/^http/, 'ws');
      return `${wsBase}/api/sessions/${sessionId}/terminal`;
    },
  };
}
