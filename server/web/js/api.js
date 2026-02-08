// REST API client

const BASE = '';

export async function fetchJSON(path, options = {}) {
  const res = await fetch(`${BASE}${path}`, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });

  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error || `HTTP ${res.status}`);
  }

  return res.json();
}

export function getHealth() {
  return fetchJSON('/api/health');
}

export function listSessions() {
  return fetchJSON('/api/sessions');
}

export function getSession(id) {
  return fetchJSON(`/api/sessions/${id}`);
}

export function createSession({ workingDirectory, name, cols, rows }) {
  return fetchJSON('/api/sessions', {
    method: 'POST',
    body: JSON.stringify({ workingDirectory, name, cols, rows }),
  });
}

export function deleteSession(id) {
  return fetchJSON(`/api/sessions/${id}`, { method: 'DELETE' });
}

export function listDirectories(path = '') {
  const params = path ? `?path=${encodeURIComponent(path)}` : '';
  return fetchJSON(`/api/directories${params}`);
}
