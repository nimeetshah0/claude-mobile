import { execSync, execFileSync } from 'child_process';
import { Config } from '../config';
import pino from 'pino';

export class TmuxManager {
  private socketName: string;
  private logger: pino.Logger;

  constructor(config: Config, logger: pino.Logger) {
    this.socketName = config.tmuxSocketName;
    this.logger = logger.child({ service: 'tmux-manager' });
  }

  private tmux(...args: string[]): string {
    try {
      return execFileSync('tmux', ['-L', this.socketName, ...args], {
        encoding: 'utf-8',
        timeout: 10000,
      }).trim();
    } catch (err: any) {
      // tmux returns exit code 1 for "no sessions" which is not an error
      if (err.status === 1 && args[0] === 'list-sessions') {
        return '';
      }
      throw err;
    }
  }

  createSession(
    sessionName: string,
    workingDirectory: string,
    cols: number,
    rows: number,
    claudePath: string
  ): void {
    this.logger.info({ sessionName, workingDirectory, cols, rows }, 'Creating tmux session');

    // Create detached tmux session
    this.tmux(
      'new-session',
      '-d',
      '-s', sessionName,
      '-x', String(cols),
      '-y', String(rows),
      '-c', workingDirectory
    );

    // Set generous scrollback
    this.tmux('set-option', '-t', sessionName, 'history-limit', '50000');

    // Enable mouse support (allows scroll gestures to enter copy-mode)
    this.tmux('set-option', '-t', sessionName, 'mouse', 'on');

    // Bind PgUp to enter copy-mode and scroll (global for this tmux server)
    try {
      this.tmux('bind-key', '-T', 'root', 'PPage', 'if-shell',
        '-F', '#{alternate_on}', 'send-keys PPage', 'copy-mode -eu');
    } catch {
      // ignore if binding already exists
    }

    // Launch claude in the session
    this.tmux('send-keys', '-t', sessionName, claudePath, 'Enter');
  }

  killSession(sessionName: string): void {
    this.logger.info({ sessionName }, 'Killing tmux session');
    try {
      this.tmux('kill-session', '-t', sessionName);
    } catch (err) {
      this.logger.warn({ sessionName, err }, 'Failed to kill tmux session (may already be dead)');
    }
  }

  listSessions(): string[] {
    const output = this.tmux('list-sessions', '-F', '#{session_name}');
    if (!output) return [];
    return output.split('\n').filter(Boolean);
  }

  sessionExists(sessionName: string): boolean {
    return this.listSessions().includes(sessionName);
  }

  capturePane(sessionName: string): string {
    try {
      return this.tmux(
        'capture-pane',
        '-p',     // print to stdout
        '-e',     // include escape sequences (colors)
        '-S', '-', // from start of scrollback
        '-t', sessionName
      );
    } catch (err) {
      this.logger.warn({ sessionName, err }, 'Failed to capture pane');
      return '';
    }
  }

  capturePanePlain(sessionName: string): string {
    try {
      return this.tmux(
        'capture-pane',
        '-p',     // print to stdout
        '-t', sessionName
      );
    } catch (err) {
      this.logger.warn({ sessionName, err }, 'Failed to capture pane (plain)');
      return '';
    }
  }

  resizeWindow(sessionName: string, cols: number, rows: number): void {
    try {
      this.tmux('resize-window', '-t', sessionName, '-x', String(cols), '-y', String(rows));
    } catch (err) {
      this.logger.warn({ sessionName, cols, rows, err }, 'Failed to resize tmux window');
    }
  }

  getSessionSize(sessionName: string): { cols: number; rows: number } | null {
    try {
      const width = this.tmux('display-message', '-t', sessionName, '-p', '#{window_width}');
      const height = this.tmux('display-message', '-t', sessionName, '-p', '#{window_height}');
      return { cols: parseInt(width, 10), rows: parseInt(height, 10) };
    } catch {
      return null;
    }
  }

  isTmuxAvailable(): boolean {
    try {
      execSync('which tmux', { encoding: 'utf-8', timeout: 5000 });
      return true;
    } catch {
      return false;
    }
  }
}
