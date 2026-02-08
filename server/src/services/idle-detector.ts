import pino from 'pino';
import { Config } from '../config';
import { TmuxManager } from './tmux-manager';

interface SessionState {
  tmuxSessionName: string;
  silenceTimer: ReturnType<typeof setTimeout> | null;
  isWaiting: boolean;
  lastNotifiedAt: number;
}

const PROMPT_PATTERNS = [
  /^>\s*$/,           // Claude's standard `> ` prompt
  /^\s{0,4}>\s*$/,    // with leading whitespace
  /\(y\/n\)\s*$/,     // yes/no confirmation
  /\?\s*$/,           // question prompt
];

export class IdleDetector {
  private sessions: Map<string, SessionState> = new Map();
  private config: Config;
  private tmux: TmuxManager;
  private logger: pino.Logger;
  private onWaitingForInput: (sessionId: string) => void;

  constructor(
    config: Config,
    tmux: TmuxManager,
    logger: pino.Logger,
    onWaitingForInput: (sessionId: string) => void
  ) {
    this.config = config;
    this.tmux = tmux;
    this.logger = logger.child({ service: 'idle-detector' });
    this.onWaitingForInput = onWaitingForInput;
  }

  trackSession(sessionId: string, tmuxSessionName: string): void {
    this.untrackSession(sessionId);
    this.sessions.set(sessionId, {
      tmuxSessionName,
      silenceTimer: null,
      isWaiting: false,
      lastNotifiedAt: 0,
    });
  }

  untrackSession(sessionId: string): void {
    const state = this.sessions.get(sessionId);
    if (state?.silenceTimer) {
      clearTimeout(state.silenceTimer);
    }
    this.sessions.delete(sessionId);
  }

  onPtyOutput(sessionId: string): void {
    const state = this.sessions.get(sessionId);
    if (!state) return;

    state.isWaiting = false;

    if (state.silenceTimer) {
      clearTimeout(state.silenceTimer);
    }

    state.silenceTimer = setTimeout(() => {
      this.checkForPrompt(sessionId);
    }, this.config.idleSilenceThresholdMs);
  }

  onClientInput(sessionId: string): void {
    const state = this.sessions.get(sessionId);
    if (!state) return;

    state.isWaiting = false;

    if (state.silenceTimer) {
      clearTimeout(state.silenceTimer);
      state.silenceTimer = null;
    }
  }

  private checkForPrompt(sessionId: string): void {
    const state = this.sessions.get(sessionId);
    if (!state) return;

    const plainText = this.tmux.capturePanePlain(state.tmuxSessionName);
    if (!plainText) return;

    // Get the last non-empty line
    const lines = plainText.split('\n');
    let lastLine = '';
    for (let i = lines.length - 1; i >= 0; i--) {
      if (lines[i].trim().length > 0) {
        lastLine = lines[i];
        break;
      }
    }

    if (!lastLine) return;

    const isPrompt = PROMPT_PATTERNS.some((pattern) => pattern.test(lastLine));
    if (!isPrompt) return;

    const now = Date.now();
    if (now - state.lastNotifiedAt < this.config.idleCooldownMs) return;

    state.isWaiting = true;
    state.lastNotifiedAt = now;
    this.logger.info({ sessionId, lastLine: lastLine.trim() }, 'Detected waiting for input');
    this.onWaitingForInput(sessionId);
  }

  dispose(): void {
    for (const [sessionId] of this.sessions) {
      this.untrackSession(sessionId);
    }
  }
}
