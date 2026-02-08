// Entry point — bootstraps everything

import { TerminalManager } from './terminal.js';
import { SessionManager } from './session-manager.js';
import { DirectoryPicker } from './directory-picker.js';
import { SpecialKeys } from './special-keys.js';
import { createSession, getHealth } from './api.js';
import { showToast, setStatus } from './ui.js';

class App {
  constructor() {
    this.terminal = new TerminalManager('terminal-container');
    this.sessionManager = new SessionManager();
    this.directoryPicker = new DirectoryPicker();
    this.specialKeys = null;
  }

  async init() {
    // Initialize terminal
    this.terminal.init();

    // Initialize special keys (needs terminal)
    this.specialKeys = new SpecialKeys(this.terminal);

    // Wire up session manager
    this.sessionManager.onSessionSelect = (id) => this._connectToSession(id);
    this.sessionManager.onNewSession = () => this._showNewSessionDialog();

    // Wire up directory picker
    this.directoryPicker.onSelect = (dir) => this._createSession(dir);

    // Register service worker
    this._registerSW();

    // Check server health
    await this._checkHealth();

    // Show empty state or auto-connect
    this._showEmptyState();

    // Prevent form submission (form wrapper suppresses Chrome autofill)
    document.getElementById('terminal-form').addEventListener('submit', (e) => e.preventDefault());

    // Focus terminal on tap (mobile)
    document.getElementById('terminal-container').addEventListener('click', () => {
      this.terminal.focus();
    });

    // Visual Viewport API: reposition special keys above iOS keyboard
    this._setupKeyboardTracking();
  }

  _setupKeyboardTracking() {
    const viewport = window.visualViewport;
    if (!viewport) return;

    const root = document.documentElement;
    let lastOffset = 0;

    const update = () => {
      // keyboard height = difference between layout viewport and visual viewport
      const keyboardOffset = Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop);

      if (Math.abs(keyboardOffset - lastOffset) < 2) return;
      lastOffset = keyboardOffset;

      if (keyboardOffset > 50) {
        // Keyboard is open — no safe-bottom needed (keyboard covers home indicator)
        root.style.setProperty('--keyboard-offset', keyboardOffset + 'px');
        document.getElementById('special-keys').style.paddingBottom = '0';
        document.getElementById('special-keys').style.height = 'var(--special-keys-height)';
      } else {
        // Keyboard closed — restore defaults
        root.style.setProperty('--keyboard-offset', '0px');
        document.getElementById('special-keys').style.paddingBottom = '';
        document.getElementById('special-keys').style.height = '';
      }

      // Refit terminal after layout changes
      clearTimeout(this._kbFitTimeout);
      this._kbFitTimeout = setTimeout(() => {
        if (this.terminal.fitAddon) {
          this.terminal._fit();
          this.terminal._sendResize();
        }
      }, 100);
    };

    viewport.addEventListener('resize', update);
    viewport.addEventListener('scroll', update);
  }

  async _checkHealth() {
    try {
      const health = await getHealth();
      if (!health.claude) {
        showToast('Claude CLI not found on server', 'error');
      }
      if (!health.tmux) {
        showToast('tmux not found on server', 'error');
      }
    } catch (err) {
      showToast('Cannot reach server', 'error');
      setStatus('Server unreachable', 'disconnected');
    }
  }

  _connectToSession(id) {
    // Remove empty state if present
    const empty = document.getElementById('empty-state');
    if (empty) empty.remove();

    this.sessionManager.setActiveSession(id);
    this.terminal.connectToSession(id);
    setStatus('Connecting...', 'connecting');
  }

  _showNewSessionDialog() {
    this.directoryPicker.open();
  }

  async _createSession(workingDirectory) {
    try {
      setStatus('Creating session...', 'connecting');
      const session = await createSession({
        workingDirectory,
        cols: this.terminal.term?.cols || 80,
        rows: this.terminal.term?.rows || 24,
      });
      showToast(`Session created: ${session.name}`, 'success');
      this._connectToSession(session.id);
    } catch (err) {
      showToast(`Failed to create session: ${err.message}`, 'error');
      setStatus('Error', 'disconnected');
    }
  }

  _showEmptyState() {
    const container = document.getElementById('terminal-container');
    // Only show if no active session
    if (!this.terminal.sessionId) {
      const empty = document.createElement('div');
      empty.className = 'empty-state';
      empty.id = 'empty-state';
      empty.innerHTML = `
        <h2>Claude Mobile</h2>
        <p>Tap the menu button or the button below to create a new Claude Code session.</p>
        <button class="btn-primary" id="empty-new-btn">New Session</button>
      `;
      container.appendChild(empty);

      document.getElementById('empty-new-btn').addEventListener('click', () => {
        this._showNewSessionDialog();
      });
    }
  }

  _registerSW() {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => {
        // SW registration failed — not critical
      });
    }
  }
}

// Bootstrap
const app = new App();
app.init().catch((err) => {
  console.error('App init failed:', err);
});
