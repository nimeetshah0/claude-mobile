// Mobile special keys toolbar — Esc, Tab, Ctrl (sticky), arrows, Home, End

export class SpecialKeys {
  constructor(terminal) {
    this.terminal = terminal;
    this.ctrlActive = false;
    this.ctrlBtn = document.getElementById('ctrl-btn');
    this.toolbar = document.getElementById('special-keys');

    this._init();
  }

  _init() {
    // Prevent focus stealing from terminal
    this.toolbar.addEventListener('touchstart', (e) => {
      e.preventDefault();
    }, { passive: false });

    this.toolbar.addEventListener('mousedown', (e) => {
      e.preventDefault();
    });

    // Handle button presses via touchend (touchstart preventDefault blocks click on iOS)
    this.toolbar.addEventListener('touchend', (e) => {
      const btn = e.target.closest('button');
      if (!btn) return;
      this._handleKey(btn.dataset.key);
    });

    // Fallback for non-touch (desktop)
    this.toolbar.addEventListener('click', (e) => {
      const btn = e.target.closest('button');
      if (!btn) return;
      this._handleKey(btn.dataset.key);
    });
  }

  _handleKey(key) {
    switch (key) {
      case 'escape':
        this.terminal.sendInput('\x1b');
        this._releaseCtrl();
        break;

      case 'tab':
        this.terminal.sendInput('\t');
        this._releaseCtrl();
        break;

      case 'ctrl':
        this.ctrlActive = !this.ctrlActive;
        this.ctrlBtn.classList.toggle('active', this.ctrlActive);
        break;

      case 'up':
        this.terminal.sendInput(this.ctrlActive ? '\x1b[1;5A' : '\x1b[A');
        this._releaseCtrl();
        break;

      case 'down':
        this.terminal.sendInput(this.ctrlActive ? '\x1b[1;5B' : '\x1b[B');
        this._releaseCtrl();
        break;

      case 'left':
        this.terminal.sendInput(this.ctrlActive ? '\x1b[1;5D' : '\x1b[D');
        this._releaseCtrl();
        break;

      case 'right':
        this.terminal.sendInput(this.ctrlActive ? '\x1b[1;5C' : '\x1b[C');
        this._releaseCtrl();
        break;

      case 'home':
        this.terminal.sendInput('\x01'); // Ctrl-A
        this._releaseCtrl();
        break;

      case 'end':
        this.terminal.sendInput('\x05'); // Ctrl-E
        this._releaseCtrl();
        break;

      default:
        // If ctrl is active and a letter key is somehow pressed
        if (this.ctrlActive && key.length === 1) {
          const code = key.toUpperCase().charCodeAt(0) - 64;
          if (code > 0 && code < 27) {
            this.terminal.sendInput(String.fromCharCode(code));
          }
          this._releaseCtrl();
        }
        break;
    }

    // Refocus terminal
    this.terminal.focus();
  }

  _releaseCtrl() {
    if (this.ctrlActive) {
      this.ctrlActive = false;
      this.ctrlBtn.classList.remove('active');
    }
  }

  // Called from terminal.js when a regular key is pressed while ctrl is active
  interceptKey(key) {
    if (this.ctrlActive && key.length === 1) {
      const code = key.toUpperCase().charCodeAt(0) - 64;
      if (code > 0 && code < 27) {
        this._releaseCtrl();
        return String.fromCharCode(code);
      }
    }
    return null;
  }
}
