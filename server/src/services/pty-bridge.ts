import * as pty from 'node-pty';
import WebSocket from 'ws';
import pino from 'pino';
import { Config } from '../config';
import { TmuxManager } from './tmux-manager';
import { ClientMessage, ServerMessage } from '../types/ws-messages';
import { IdleDetector } from './idle-detector';

export interface PtyConnection {
  sessionId: string;
  ws: WebSocket;
  ptyProcess: pty.IPty;
  alive: boolean;
}

export class PtyBridge {
  private connections: Map<string, PtyConnection> = new Map();
  private config: Config;
  private tmux: TmuxManager;
  private idleDetector: IdleDetector;
  private logger: pino.Logger;

  constructor(config: Config, tmux: TmuxManager, idleDetector: IdleDetector, logger: pino.Logger) {
    this.config = config;
    this.tmux = tmux;
    this.idleDetector = idleDetector;
    this.logger = logger.child({ service: 'pty-bridge' });
  }

  attach(sessionId: string, tmuxSessionName: string, ws: WebSocket): void {
    // Close existing connection if any (superseded)
    const existing = this.connections.get(sessionId);
    if (existing) {
      this.logger.info({ sessionId }, 'Superseding existing connection');
      this.sendMessage(existing.ws, { type: 'state', state: 'dead' });
      existing.ws.close(4001, 'superseded');
      this.cleanup(sessionId);
    }

    const size = this.tmux.getSessionSize(tmuxSessionName);

    // Spawn node-pty with tmux attach (use full path for posix_spawnp)
    // tmux attach will redraw the full screen — no separate snapshot needed
    const ptyProcess = pty.spawn(this.config.tmuxPath, [
      '-L', this.config.tmuxSocketName,
      'attach', '-t', tmuxSessionName
    ], {
      name: 'xterm-256color',
      cols: size?.cols || 80,
      rows: size?.rows || 24,
      cwd: process.env.HOME,
      env: process.env as { [key: string]: string },
    });

    const conn: PtyConnection = {
      sessionId,
      ws,
      ptyProcess,
      alive: true,
    };

    this.connections.set(sessionId, conn);
    this.idleDetector.trackSession(sessionId, tmuxSessionName);

    // PTY -> WebSocket
    ptyProcess.onData((data: string) => {
      this.idleDetector.onPtyOutput(sessionId);
      if (conn.alive && ws.readyState === WebSocket.OPEN) {
        this.sendMessage(ws, { type: 'output', data });
      }
    });

    ptyProcess.onExit(({ exitCode }) => {
      this.logger.info({ sessionId, exitCode }, 'PTY process exited');
      if (conn.alive && ws.readyState === WebSocket.OPEN) {
        this.sendMessage(ws, { type: 'state', state: 'dead' });
      }
      conn.alive = false;
    });

    // WebSocket -> PTY
    ws.on('message', (raw: WebSocket.RawData) => {
      try {
        const msg: ClientMessage = JSON.parse(raw.toString());
        this.handleClientMessage(sessionId, msg);
      } catch (err) {
        this.logger.warn({ sessionId, err }, 'Invalid WebSocket message');
      }
    });

    ws.on('close', () => {
      this.logger.info({ sessionId }, 'WebSocket closed');
      this.cleanup(sessionId);
    });

    ws.on('error', (err) => {
      this.logger.error({ sessionId, err }, 'WebSocket error');
      this.cleanup(sessionId);
    });

    // Send initial state
    this.sendMessage(ws, { type: 'state', state: 'running' });
  }

  private handleClientMessage(sessionId: string, msg: ClientMessage): void {
    const conn = this.connections.get(sessionId);
    if (!conn || !conn.alive) return;

    switch (msg.type) {
      case 'input':
        this.idleDetector.onClientInput(sessionId);
        conn.ptyProcess.write(msg.data);
        break;

      case 'resize':
        conn.ptyProcess.resize(msg.cols, msg.rows);
        // Also resize the tmux window so capture-pane works correctly on reconnect
        const tmuxSession = `cm-${sessionId}`;
        this.tmux.resizeWindow(tmuxSession, msg.cols, msg.rows);
        break;

      case 'ping':
        this.sendMessage(conn.ws, { type: 'pong', timestamp: msg.timestamp });
        break;
    }
  }

  private sendMessage(ws: WebSocket, msg: ServerMessage): void {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(msg));
    }
  }

  private cleanup(sessionId: string): void {
    const conn = this.connections.get(sessionId);
    if (!conn) return;

    conn.alive = false;
    this.idleDetector.untrackSession(sessionId);

    try {
      conn.ptyProcess.kill();
    } catch {
      // Already dead
    }

    this.connections.delete(sessionId);
  }

  isConnected(sessionId: string): boolean {
    return this.connections.has(sessionId);
  }

  disconnectAll(): void {
    for (const [sessionId] of this.connections) {
      this.cleanup(sessionId);
    }
  }
}
