// Toast notifications and status bar

const statusText = document.getElementById('status-text');
const statusIndicator = document.getElementById('status-indicator');
const toastContainer = document.getElementById('toast-container');

export function setStatus(text, state) {
  statusText.textContent = text;
  statusIndicator.className = `indicator ${state}`;
}

export function showToast(message, type = 'info') {
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.textContent = message;
  toastContainer.appendChild(toast);

  setTimeout(() => {
    toast.style.transition = 'opacity 0.3s';
    toast.style.opacity = '0';
    setTimeout(() => toast.remove(), 300);
  }, 3000);
}
