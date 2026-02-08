import { readFileSync, writeFileSync, mkdirSync } from 'fs';
import path from 'path';
import { nanoid } from 'nanoid';
import pino from 'pino';
import { Session, SessionMetadata, SessionState, CreateSessionRequest } from '../types/session';
import { TmuxManager } from './tmux-manager';
import { Config } from '../config';

export class SessionStore {
  private sessions: Map<string, SessionMetadata> = new Map();
  private metadataPath: string;
  private tmux: TmuxManager;
  private config: Config;
  private logger: pino.Logger;

  constructor(config: Config, tmux: TmuxManager, logger: pino.Logger) {
    this.metadataPath = config.sessionMetadataPath;
    this.tmux = tmux;
    this.config = config;
    this.logger = logger.child({ service: 'session-store' });
    this.load();
    this.reconcile();
  }

  private load(): void {
    try {
      const raw = readFileSync(this.metadataPath, 'utf-8');
      const data: SessionMetadata[] = JSON.parse(raw);
      for (const s of data) {
        this.sessions.set(s.id, s);
      }
      this.logger.info({ count: this.sessions.size }, 'Loaded sessions from disk');
    } catch {
      this.logger.info('No existing sessions file, starting fresh');
    }
  }

  private save(): void {
    try {
      mkdirSync(path.dirname(this.metadataPath), { recursive: true });
      const data = Array.from(this.sessions.values());
      writeFileSync(this.metadataPath, JSON.stringify(data, null, 2));
    } catch (err) {
      this.logger.error({ err }, 'Failed to save sessions');
    }
  }

  /** Reconcile stored metadata with actual tmux sessions */
  private reconcile(): void {
    const tmuxSessions = new Set(this.tmux.listSessions());

    // Remove metadata for sessions whose tmux session no longer exists
    for (const [id, meta] of this.sessions) {
      if (!tmuxSessions.has(meta.tmuxSessionName)) {
        this.logger.info({ id, tmuxSession: meta.tmuxSessionName }, 'Removing orphaned session metadata');
        this.sessions.delete(id);
      }
    }

    this.save();
  }

  private getState(meta: SessionMetadata): SessionState {
    return this.tmux.sessionExists(meta.tmuxSessionName) ? 'running' : 'dead';
  }

  private toSession(meta: SessionMetadata): Session {
    return {
      ...meta,
      state: this.getState(meta),
    };
  }

  create(req: CreateSessionRequest): Session {
    if (this.sessions.size >= this.config.maxSessions) {
      throw new Error(`Maximum sessions (${this.config.maxSessions}) reached`);
    }

    const id = nanoid(10);
    const tmuxSessionName = `cm-${id}`;
    const name = req.name || path.basename(req.workingDirectory);
    const cols = req.cols || 80;
    const rows = req.rows || 24;

    this.tmux.createSession(
      tmuxSessionName,
      req.workingDirectory,
      cols,
      rows,
      this.config.claudePath
    );

    const meta: SessionMetadata = {
      id,
      name,
      workingDirectory: req.workingDirectory,
      tmuxSessionName,
      createdAt: new Date().toISOString(),
      lastConnectedAt: null,
    };

    this.sessions.set(id, meta);
    this.save();

    return this.toSession(meta);
  }

  get(id: string): Session | null {
    const meta = this.sessions.get(id);
    if (!meta) return null;
    return this.toSession(meta);
  }

  list(): Session[] {
    return Array.from(this.sessions.values()).map((m) => this.toSession(m));
  }

  delete(id: string): boolean {
    const meta = this.sessions.get(id);
    if (!meta) return false;

    this.tmux.killSession(meta.tmuxSessionName);
    this.sessions.delete(id);
    this.save();
    return true;
  }

  updateLastConnected(id: string): void {
    const meta = this.sessions.get(id);
    if (meta) {
      meta.lastConnectedAt = new Date().toISOString();
      this.save();
    }
  }

  getTmuxSessionName(id: string): string | null {
    return this.sessions.get(id)?.tmuxSessionName || null;
  }
}
