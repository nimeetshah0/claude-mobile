export interface Session {
  id: string;
  name: string;
  workingDirectory: string;
  tmuxSessionName: string;
  createdAt: string;
  lastConnectedAt: string | null;
  state: SessionState;
}

export type SessionState = 'running' | 'dead';

export interface CreateSessionRequest {
  workingDirectory: string;
  name?: string;
  cols?: number;
  rows?: number;
}

export interface SessionMetadata {
  id: string;
  name: string;
  workingDirectory: string;
  tmuxSessionName: string;
  createdAt: string;
  lastConnectedAt: string | null;
}
