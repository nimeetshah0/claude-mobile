// Directory picker dialog

import { listDirectories } from './api.js';

export class DirectoryPicker {
  constructor() {
    this.dialog = document.getElementById('directory-picker');
    this.currentPathEl = document.getElementById('dir-current-path');
    this.listingEl = document.getElementById('dir-listing');
    this.selectBtn = document.getElementById('dir-select-btn');
    this.closeBtn = document.getElementById('dir-picker-close');

    this.currentPath = '';
    this.onSelect = null;

    this._init();
  }

  _init() {
    this.closeBtn.addEventListener('click', () => this.close());

    this.selectBtn.addEventListener('click', () => {
      if (this.onSelect && this.currentPath) {
        this.onSelect(this.currentPath);
      }
      this.close();
    });

    // Close on backdrop click
    this.dialog.addEventListener('click', (e) => {
      if (e.target === this.dialog) this.close();
    });
  }

  async open(initialPath) {
    this.dialog.showModal();
    this.listingEl.innerHTML = '<div style="padding: 24px; text-align: center; color: var(--text-muted);">Loading...</div>';
    await this.navigate(initialPath || '');
  }

  close() {
    this.dialog.close();
  }

  async navigate(dirPath) {
    try {
      console.log('[dir-picker] fetching:', dirPath || '(home)');
      const data = await listDirectories(dirPath);
      console.log('[dir-picker] got:', data.current, data.entries.length, 'entries');
      this.currentPath = data.current;
      this.currentPathEl.textContent = data.current;

      let html = '';

      // Parent directory entry
      if (data.parent) {
        html += '<div class="dir-item" data-path="' + this._escAttr(data.parent) + '">' +
          '<span class="icon">..</span>' +
          '<span class="name">(parent)</span>' +
          '</div>';
      }

      // Directory entries
      for (const entry of data.entries) {
        html += '<div class="dir-item" data-path="' + this._escAttr(entry.path) + '">' +
          '<span class="icon">&#128193;</span>' +
          '<span class="name">' + this._escape(entry.name) + '</span>' +
          '</div>';
      }

      if (data.entries.length === 0 && !data.parent) {
        html = '<div style="padding: 24px; text-align: center; color: var(--text-muted);">Empty directory</div>';
      }

      this.listingEl.innerHTML = html;

      // Click handlers
      this.listingEl.querySelectorAll('.dir-item').forEach((el) => {
        el.addEventListener('click', () => {
          this.navigate(el.dataset.path);
        });
      });
    } catch (err) {
      console.error('[dir-picker] error:', err);
      // Show error inside the dialog so it's visible above the backdrop
      this.listingEl.innerHTML = '<div style="padding: 24px; text-align: center; color: #ef4444;">Error: ' + this._escape(err.message) + '</div>';
    }
  }

  _escape(str) {
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  }

  _escAttr(str) {
    return str.replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }
}
