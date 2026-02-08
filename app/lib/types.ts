export interface Session {
  id: string;
  name: string;
  workingDirectory: string;
  tmuxSessionName: string;
  createdAt: string;
  lastConnectedAt: string | null;
  state: 'running' | 'dead';
}

export interface CreateSessionRequest {
  workingDirectory: string;
  name?: string;
  cols?: number;
  rows?: number;
}

export interface DirectoryEntry {
  name: string;
  path: string;
  isDirectory: boolean;
}

export interface DirectoryListing {
  current: string;
  entries: DirectoryEntry[];
  parent: string | null;
}

export interface HealthResponse {
  status: string;
  tmux: boolean;
  claude: boolean;
  tailscale: boolean;
  host: string;
  port: number;
}

// Server → Client messages
export interface OutputMessage {
  type: 'output';
  data: string;
}

export interface SnapshotMessage {
  type: 'snapshot';
  data: string;
  cols: number;
  rows: number;
}

export interface StateMessage {
  type: 'state';
  state: 'running' | 'dead';
}

export interface PongMessage {
  type: 'pong';
  timestamp: number;
}

export interface WaitingForInputMessage {
  type: 'waiting_for_input';
  sessionId: string;
  timestamp: number;
}

export type ServerMessage = OutputMessage | SnapshotMessage | StateMessage | PongMessage | WaitingForInputMessage;

// Client → Server messages
export interface InputMessage {
  type: 'input';
  data: string;
}

export interface ResizeMessage {
  type: 'resize';
  cols: number;
  rows: number;
}

export interface PingMessage {
  type: 'ping';
  timestamp: number;
}

export type ClientMessage = InputMessage | ResizeMessage | PingMessage;
