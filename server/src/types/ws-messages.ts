// Server -> Client messages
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

// Client -> Server messages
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
