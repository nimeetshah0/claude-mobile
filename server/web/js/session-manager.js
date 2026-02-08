// Session list UI — sidebar with session management

import { listSessions, deleteSession } from './api.js';
import { showToast } from './ui.js';

export class SessionManager {
  constructor() {
    this.sessionList = document.getElementById('session-list');
    this.sidebar = document.getElementById('sidebar');
    this.overlay = document.getElementById('sidebar-overlay');
    this.toggleBtn = document.getElementById('sidebar-toggle');
    this.newBtn = document.getElementById('new-session-btn');

    this.activeSessionId = null;
    this.sessions = [];

    // Callbacks
    this.onSessionSelect = null;
    this.onNewSession = null;

    this._init();
  }

  _init() {
    this.toggleBtn.addEventListener('click', () => this.toggle());
    this.overlay.addEventListener('click', () => this.close());

    this.newBtn.addEventListener('click', () => {
      this.close();
      if (this.onNewSession) this.onNewSession();
    });
  }

  toggle() {
    const visible = this.sidebar.classList.contains('visible');
    if (visible) {
      this.close();
    } else {
      this.open();
    }
  }

  open() {
    this.sidebar.classList.remove('hidden');
    this.sidebar.classList.add('visible');
    this.overlay.classList.remove('hidden');
    this.overlay.classList.add('visible');
    this.refresh();
  }

  close() {
    this.sidebar.classList.remove('visible');
    this.sidebar.classList.add('hidden');
    this.overlay.classList.remove('visible');
    this.overlay.classList.add('hidden');
  }

  async refresh() {
    try {
      this.sessions = await listSessions();
      this._render();
    } catch (err) {
      showToast(`Failed to load sessions: ${err.message}`, 'error');
    }
  }

  setActiveSession(id) {
    this.activeSessionId = id;
    this._render();
  }

  _render() {
    if (this.sessions.length === 0) {
      this.sessionList.innerHTML = `
        <div style="padding: 24px; text-align: center; color: var(--text-muted); font-size: 14px;">
          No sessions yet
        </div>
      `;
      return;
    }

    this.sessionList.innerHTML = this.sessions.map((s) => `
      <div class="session-item ${s.id === this.activeSessionId ? 'active' : ''}"
           data-id="${s.id}">
        <div class="session-info">
          <div class="session-name">${this._escape(s.name)}</div>
          <div class="session-dir">${this._escape(s.workingDirectory)}</div>
        </div>
        <button class="session-delete" data-delete="${s.id}" title="Delete session">&times;</button>
      </div>
    `).join('');

    // Click handlers
    this.sessionList.querySelectorAll('.session-item').forEach((el) => {
      el.addEventListener('click', (e) => {
        if (e.target.closest('.session-delete')) return;
        const id = el.dataset.id;
        this.close();
        if (this.onSessionSelect) this.onSessionSelect(id);
      });
    });

    this.sessionList.querySelectorAll('.session-delete').forEach((btn) => {
      btn.addEventListener('click', async (e) => {
        e.stopPropagation();
        const id = btn.dataset.delete;
        if (confirm('Delete this session? The Claude process will be terminated.')) {
          try {
            await deleteSession(id);
            showToast('Session deleted', 'success');
            if (id === this.activeSessionId) {
              this.activeSessionId = null;
            }
            await this.refresh();
          } catch (err) {
            showToast(`Delete failed: ${err.message}`, 'error');
          }
        }
      });
    });
  }

  _escape(str) {
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  }
}
