// Auto-reconnecting WebSocket with exponential backoff and iOS resilience

export class ReconnectingWebSocket {
  constructor(url, options = {}) {
    this.url = url;
    this.baseDelay = options.baseDelay || 500;
    this.maxDelay = options.maxDelay || 30000;
    this.multiplier = options.multiplier || 2;
    this.heartbeatInterval = options.heartbeatInterval || 15000;
    this.heartbeatTimeout = options.heartbeatTimeout || 5000;

    this.ws = null;
    this.attempt = 0;
    this.intentionallyClosed = false;
    this._heartbeatTimer = null;
    this._heartbeatTimeoutTimer = null;
    this._reconnectTimer = null;

    // Event callbacks
    this.onopen = null;
    this.onclose = null;
    this.onmessage = null;
    this.onerror = null;
    this.onreconnecting = null;

    // iOS visibility handling
    this._onVisibilityChange = this._handleVisibilityChange.bind(this);
    this._onOnline = this._handleOnline.bind(this);
    document.addEventListener('visibilitychange', this._onVisibilityChange);
    window.addEventListener('online', this._onOnline);
  }

  connect() {
    this.intentionallyClosed = false;
    this._doConnect();
  }

  _doConnect() {
    if (this.ws && (this.ws.readyState === WebSocket.CONNECTING || this.ws.readyState === WebSocket.OPEN)) {
      return;
    }

    try {
      this.ws = new WebSocket(this.url);
    } catch (err) {
      this._scheduleReconnect();
      return;
    }

    this.ws.onopen = () => {
      this.attempt = 0;
      this._startHeartbeat();
      if (this.onopen) this.onopen();
    };

    this.ws.onclose = (event) => {
      this._stopHeartbeat();
      if (this.onclose) this.onclose(event);

      if (!this.intentionallyClosed && event.code !== 4001) {
        this._scheduleReconnect();
      }
    };

    this.ws.onmessage = (event) => {
      const msg = JSON.parse(event.data);

      // Handle pong for heartbeat
      if (msg.type === 'pong') {
        clearTimeout(this._heartbeatTimeoutTimer);
        return;
      }

      if (this.onmessage) this.onmessage(msg);
    };

    this.ws.onerror = (err) => {
      if (this.onerror) this.onerror(err);
    };
  }

  send(data) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(typeof data === 'string' ? data : JSON.stringify(data));
    }
  }

  close() {
    this.intentionallyClosed = true;
    clearTimeout(this._reconnectTimer);
    this._stopHeartbeat();
    if (this.ws) {
      this.ws.close();
    }
  }

  get readyState() {
    return this.ws ? this.ws.readyState : WebSocket.CLOSED;
  }

  _scheduleReconnect() {
    if (this.intentionallyClosed) return;

    const jitter = Math.random() * 0.3 + 0.85; // 0.85-1.15x
    const delay = Math.min(
      this.baseDelay * Math.pow(this.multiplier, this.attempt) * jitter,
      this.maxDelay
    );
    this.attempt++;

    if (this.onreconnecting) {
      this.onreconnecting(this.attempt, delay);
    }

    this._reconnectTimer = setTimeout(() => this._doConnect(), delay);
  }

  _startHeartbeat() {
    this._heartbeatTimer = setInterval(() => {
      if (this.ws && this.ws.readyState === WebSocket.OPEN) {
        this.send({ type: 'ping', timestamp: Date.now() });

        this._heartbeatTimeoutTimer = setTimeout(() => {
          // Pong not received — connection is dead
          if (this.ws) {
            this.ws.close();
          }
        }, this.heartbeatTimeout);
      }
    }, this.heartbeatInterval);
  }

  _stopHeartbeat() {
    clearInterval(this._heartbeatTimer);
    clearTimeout(this._heartbeatTimeoutTimer);
  }

  _handleVisibilityChange() {
    if (document.visibilityState === 'visible') {
      // Page became visible — check connection health
      if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
        this.attempt = 0; // Reset backoff
        this._doConnect();
      } else {
        // Send a ping to verify connection is alive
        this.send({ type: 'ping', timestamp: Date.now() });
        this._heartbeatTimeoutTimer = setTimeout(() => {
          if (this.ws) this.ws.close();
        }, this.heartbeatTimeout);
      }
    }
  }

  _handleOnline() {
    if (!this.intentionallyClosed) {
      this.attempt = 0; // Reset backoff on network restore
      clearTimeout(this._reconnectTimer);
      this._doConnect();
    }
  }

  destroy() {
    document.removeEventListener('visibilitychange', this._onVisibilityChange);
    window.removeEventListener('online', this._onOnline);
    this.close();
  }
}
