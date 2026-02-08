// xterm.js wrapper + WebSocket wiring

import { ReconnectingWebSocket } from './reconnect.js';
import { showToast, setStatus } from './ui.js';

export class TerminalManager {
  constructor(containerId) {
    this.container = document.getElementById(containerId);
    this.term = null;
    this.fitAddon = null;
    this.rws = null;
    this.sessionId = null;
    this._resizeObserver = null;
    this._resizeTimeout = null;
    this._dataDisposable = null;
    this._opened = false;
  }

  init() {
    // Create terminal instance but don't open yet —
    // opening with zero-size container causes permanent rendering issues
    this.term = new Terminal({
      cursorBlink: true,
      fontSize: 14,
      fontFamily: "'SF Mono', Menlo, Monaco, 'Courier New', monospace",
      theme: {
        background: '#000000',
        foreground: '#e0e0e0',
        cursor: '#e94560',
        selectionBackground: 'rgba(233, 69, 96, 0.3)',
        black: '#1a1a2e',
        red: '#e94560',
        green: '#4ade80',
        yellow: '#fbbf24',
        blue: '#60a5fa',
        magenta: '#c084fc',
        cyan: '#22d3ee',
        white: '#e0e0e0',
        brightBlack: '#888888',
        brightRed: '#ff6b81',
        brightGreen: '#86efac',
        brightYellow: '#fde68a',
        brightBlue: '#93c5fd',
        brightMagenta: '#d8b4fe',
        brightCyan: '#67e8f9',
        brightWhite: '#ffffff',
      },
      scrollback: 5000,
      allowProposedApi: true,
    });

    this.fitAddon = new FitAddon.FitAddon();
    this.term.loadAddon(this.fitAddon);
  }

  _ensureOpened() {
    if (this._opened) return;
    this._opened = true;

    this.term.open(this.container);

    // Suppress iOS autofill bar on the hidden textarea
    const textarea = this.container.querySelector('.xterm-helper-textarea');
    if (textarea) {
      textarea.setAttribute('autocomplete', 'off');
      textarea.setAttribute('autocorrect', 'off');
      textarea.setAttribute('autocapitalize', 'none');
      textarea.setAttribute('spellcheck', 'false');
      textarea.setAttribute('data-form-type', 'other');
    }

    // Resize observer with debounce
    this._resizeObserver = new ResizeObserver(() => {
      clearTimeout(this._resizeTimeout);
      this._resizeTimeout = setTimeout(() => {
        this._fit();
        this._sendResize();
      }, 150);
    });
    this._resizeObserver.observe(this.container);

    // Initial fit after DOM settles
    requestAnimationFrame(() => {
      this._fit();
    });
  }

  _fit() {
    try {
      this.fitAddon.fit();
    } catch {
      // fit can throw if container has zero dimensions
    }
  }

  connectToSession(sessionId) {
    // Disconnect previous
    if (this.rws) {
      this.rws.destroy();
    }

    // Clean up previous input listener
    if (this._dataDisposable) {
      this._dataDisposable.dispose();
      this._dataDisposable = null;
    }

    this.sessionId = sessionId;

    // Open terminal into DOM now (empty state should be removed already)
    this._ensureOpened();
    this.term.clear();

    const wsProtocol = location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${wsProtocol}//${location.host}/api/sessions/${sessionId}/terminal`;

    this.rws = new ReconnectingWebSocket(wsUrl);

    this.rws.onopen = () => {
      setStatus('Connected', 'connected');
      // Fit after connection — let DOM settle first
      setTimeout(() => {
        this._fit();
        this._sendResize();
        this.term.focus();
      }, 200);
    };

    this.rws.onclose = (event) => {
      if (event.code === 4001) {
        showToast('Session opened in another tab', 'error');
        setStatus('Superseded', 'disconnected');
      } else {
        setStatus('Disconnected', 'disconnected');
      }
    };

    this.rws.onreconnecting = (attempt, delay) => {
      setStatus(`Reconnecting (${attempt})...`, 'connecting');
    };

    this.rws.onmessage = (msg) => {
      switch (msg.type) {
        case 'output':
          this.term.write(msg.data);
          break;

        case 'state':
          if (msg.state === 'dead') {
            setStatus('Session ended', 'disconnected');
            showToast('Session has ended', 'error');
          }
          break;
      }
    };

    this.rws.onerror = () => {
      // Errors are handled by reconnect logic
    };

    // Terminal input -> WebSocket (single listener)
    this._dataDisposable = this.term.onData((data) => {
      if (this.rws) {
        this.rws.send({ type: 'input', data });
      }
    });

    this.rws.connect();
  }

  sendInput(data) {
    if (this.rws) {
      this.rws.send({ type: 'input', data });
    }
  }

  _sendResize() {
    if (this.rws && this.rws.readyState === WebSocket.OPEN && this.term) {
      this.rws.send({
        type: 'resize',
        cols: this.term.cols,
        rows: this.term.rows,
      });
    }
  }

  disconnect() {
    if (this.rws) {
      this.rws.destroy();
      this.rws = null;
    }
    this.sessionId = null;
  }

  focus() {
    if (this.term) {
      this.term.focus();
    }
  }

  destroy() {
    this.disconnect();
    if (this._dataDisposable) {
      this._dataDisposable.dispose();
    }
    if (this._resizeObserver) {
      this._resizeObserver.disconnect();
    }
    if (this.term) {
      this.term.dispose();
    }
  }
}
