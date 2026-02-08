'use dom';

import { useEffect, useRef } from 'react';
import { Terminal } from '@xterm/xterm';
import { FitAddon } from '@xterm/addon-fit';
import type { DOMProps } from 'expo/dom';

interface Props {
  serverUrl: string;
  sessionId: string;
  specialKeyInput: { data: string; seq: number } | null;
  isActive: boolean;
  onConnectionChange: (status: string) => Promise<void>;
  onSessionDead: () => Promise<void>;
  onWaitingForInput: (sessionId: string) => Promise<void>;
  dom: DOMProps;
}

const HEARTBEAT_INTERVAL = 15000;
const HEARTBEAT_TIMEOUT = 5000;
const BASE_DELAY = 500;
const MAX_DELAY = 30000;
const MULTIPLIER = 2;

const XTERM_CSS = `
.xterm { position: relative; user-select: none; -ms-user-select: none; -webkit-user-select: none; cursor: text; }
.xterm.focus, .xterm:focus { outline: none; }
.xterm .xterm-helpers { position: absolute; top: 0; z-index: 5; }
.xterm .xterm-helper-textarea { padding: 0; border: 0; margin: 0; position: absolute; opacity: 0; left: -9999em; top: 0; width: 0; height: 0; z-index: -5; white-space: nowrap; overflow: hidden; resize: none; caret-color: transparent; }
.xterm .composition-view { background: #000; color: #FFF; display: none; position: absolute; white-space: nowrap; z-index: 1; }
.xterm .composition-view.active { display: block; }
.xterm .xterm-viewport { background-color: #000; overflow-y: scroll; -webkit-overflow-scrolling: touch; cursor: default; position: absolute; right: 0; left: 0; top: 0; bottom: 0; scrollbar-width: none; }
.xterm .xterm-viewport::-webkit-scrollbar { display: none; }
.xterm .xterm-screen { position: relative; }
.xterm .xterm-screen canvas { position: absolute; left: 0; top: 0; }
.xterm .xterm-scroll-area { visibility: hidden; }
.xterm-char-measure-element { display: inline-block; visibility: hidden; position: absolute; top: 0; left: -9999em; line-height: normal; }
.xterm.enable-mouse-events { cursor: default; }
.xterm.xterm-cursor-pointer, .xterm .xterm-cursor-pointer { cursor: pointer; }
.xterm.column-select.focus { cursor: crosshair; }
.xterm .xterm-accessibility:not(.debug), .xterm .xterm-message { position: absolute; left: 0; top: 0; bottom: 0; right: 0; z-index: 10; color: transparent; pointer-events: none; }
.xterm .xterm-accessibility-tree:not(.debug) *::selection { color: transparent; }
.xterm .xterm-accessibility-tree { user-select: text; white-space: pre; }
.xterm .live-region { position: absolute; left: -9999px; width: 1px; height: 1px; overflow: hidden; }
.xterm-dim { opacity: 1 !important; }
.xterm-underline-1 { text-decoration: underline; }
.xterm-underline-2 { text-decoration: double underline; }
.xterm-underline-3 { text-decoration: wavy underline; }
.xterm-underline-4 { text-decoration: dotted underline; }
.xterm-underline-5 { text-decoration: dashed underline; }
.xterm-overline { text-decoration: overline; }
.xterm-overline.xterm-underline-1 { text-decoration: overline underline; }
.xterm-overline.xterm-underline-2 { text-decoration: overline double underline; }
.xterm-overline.xterm-underline-3 { text-decoration: overline wavy underline; }
.xterm-overline.xterm-underline-4 { text-decoration: overline dotted underline; }
.xterm-overline.xterm-underline-5 { text-decoration: overline dashed underline; }
.xterm-strikethrough { text-decoration: line-through; }
.xterm-screen .xterm-decoration-container .xterm-decoration { z-index: 6; position: absolute; }
.xterm-screen .xterm-decoration-container .xterm-decoration.xterm-decoration-top-layer { z-index: 7; }
.xterm-decoration-overview-ruler { z-index: 8; position: absolute; top: 0; right: 0; pointer-events: none; }
.xterm-decoration-top { z-index: 2; position: relative; }
`;

export default function TerminalView({
  serverUrl,
  sessionId,
  specialKeyInput,
  isActive,
  onConnectionChange,
  onSessionDead,
  onWaitingForInput,
}: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const termRef = useRef<Terminal | null>(null);
  const fitAddonRef = useRef<FitAddon | null>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const heartbeatRef = useRef<number | null>(null);
  const pongTimeoutRef = useRef<number | null>(null);
  const reconnectTimeoutRef = useRef<number | null>(null);
  const attemptRef = useRef(0);
  const intentionalCloseRef = useRef(false);
  const supersededRef = useRef(false);

  // Store callbacks in refs so they don't cause effect re-runs
  const onConnectionChangeRef = useRef(onConnectionChange);
  const onSessionDeadRef = useRef(onSessionDead);
  const onWaitingForInputRef = useRef(onWaitingForInput);
  onConnectionChangeRef.current = onConnectionChange;
  onSessionDeadRef.current = onSessionDead;
  onWaitingForInputRef.current = onWaitingForInput;

  // Store serverUrl/sessionId in refs for use inside connect()
  const serverUrlRef = useRef(serverUrl);
  const sessionIdRef = useRef(sessionId);
  serverUrlRef.current = serverUrl;
  sessionIdRef.current = sessionId;

  // Initialize terminal + WebSocket — runs once on mount
  useEffect(() => {
    // Inject CSS
    const style = document.createElement('style');
    style.textContent = XTERM_CSS;
    document.head.appendChild(style);

    document.documentElement.style.height = '100%';
    document.documentElement.style.margin = '0';
    document.documentElement.style.padding = '0';
    document.body.style.height = '100%';
    document.body.style.margin = '0';
    document.body.style.padding = '0';
    document.body.style.backgroundColor = '#000000';
    document.body.style.overflow = 'hidden';

    const term = new Terminal({
      cursorBlink: true,
      fontSize: 14,
      fontFamily: "'SF Mono', Menlo, Monaco, 'Courier New', monospace",
      scrollback: 5000,
      allowProposedApi: true,
      overviewRuler: { width: 0 },
      theme: {
        background: '#000000',
        foreground: '#e0e0e0',
        cursor: '#e94560',
        selectionBackground: 'rgba(233, 69, 96, 0.3)',
        black: '#000000',
        red: '#e94560',
        green: '#4caf50',
        yellow: '#ff9800',
        blue: '#0f3460',
        magenta: '#c850c0',
        cyan: '#00bcd4',
        white: '#e0e0e0',
        brightBlack: '#666666',
        brightRed: '#ff6b81',
        brightGreen: '#69f0ae',
        brightYellow: '#ffd740',
        brightBlue: '#448aff',
        brightMagenta: '#ea80fc',
        brightCyan: '#84ffff',
        brightWhite: '#ffffff',
      },
    });

    const fitAddon = new FitAddon();
    term.loadAddon(fitAddon);
    termRef.current = term;
    fitAddonRef.current = fitAddon;

    if (containerRef.current) {
      term.open(containerRef.current);

      const textarea = containerRef.current.querySelector('textarea');
      if (textarea) {
        textarea.setAttribute('autocomplete', 'off');
        textarea.setAttribute('autocorrect', 'off');
        textarea.setAttribute('autocapitalize', 'none');
        textarea.setAttribute('spellcheck', 'false');
      }

      // Retry fit until container has real dimensions
      function retryFit(attempts: number) {
        if (attempts <= 0) return;
        try {
          const rect = containerRef.current?.getBoundingClientRect();
          if (rect && rect.width > 50 && rect.height > 50) {
            fitAddon.fit();
          } else {
            setTimeout(() => retryFit(attempts - 1), 100);
          }
        } catch {
          setTimeout(() => retryFit(attempts - 1), 100);
        }
      }
      retryFit(10);
    }

    // Helper functions (closed over refs, not props)
    function sendWs(msg: object) {
      const ws = wsRef.current;
      if (ws && ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify(msg));
      }
    }

    function clearHeartbeat() {
      if (heartbeatRef.current) {
        clearInterval(heartbeatRef.current);
        heartbeatRef.current = null;
      }
      if (pongTimeoutRef.current) {
        clearTimeout(pongTimeoutRef.current);
        pongTimeoutRef.current = null;
      }
    }

    function startHeartbeat() {
      clearHeartbeat();
      heartbeatRef.current = window.setInterval(() => {
        sendWs({ type: 'ping', timestamp: Date.now() });
        pongTimeoutRef.current = window.setTimeout(() => {
          wsRef.current?.close();
        }, HEARTBEAT_TIMEOUT);
      }, HEARTBEAT_INTERVAL);
    }

    function fit() {
      try {
        fitAddon.fit();
      } catch {
        // ignore zero-dimension
      }
    }

    function connect() {
      if (supersededRef.current || intentionalCloseRef.current) return;

      // Close any existing connection first
      if (wsRef.current) {
        wsRef.current.onclose = null;
        wsRef.current.onerror = null;
        wsRef.current.onmessage = null;
        wsRef.current.close();
        wsRef.current = null;
      }

      const wsBase = serverUrlRef.current.replace(/^http/, 'ws');
      const url = `${wsBase}/api/sessions/${sessionIdRef.current}/terminal`;
      const ws = new WebSocket(url);
      wsRef.current = ws;

      onConnectionChangeRef.current('connecting');

      ws.onopen = () => {
        attemptRef.current = 0;
        onConnectionChangeRef.current('connected');
        startHeartbeat();
        // Fit and send resize after layout settles
        function fitAndResize(attempts: number) {
          fit();
          if (term.cols > 5 && term.rows > 2) {
            sendWs({ type: 'resize', cols: term.cols, rows: term.rows });
          } else if (attempts > 0) {
            setTimeout(() => fitAndResize(attempts - 1), 150);
          }
        }
        setTimeout(() => fitAndResize(5), 200);
      };

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data);
          switch (msg.type) {
            case 'output':
              term.write(msg.data);
              break;
            case 'snapshot':
              term.reset();
              term.write(msg.data);
              if (msg.cols && msg.rows) {
                term.resize(msg.cols, msg.rows);
              }
              break;
            case 'state':
              if (msg.state === 'dead') {
                onSessionDeadRef.current();
              }
              break;
            case 'waiting_for_input':
              onWaitingForInputRef.current(msg.sessionId);
              break;
            case 'pong':
              if (pongTimeoutRef.current) {
                clearTimeout(pongTimeoutRef.current);
                pongTimeoutRef.current = null;
              }
              break;
          }
        } catch {
          // ignore
        }
      };

      ws.onclose = (event) => {
        clearHeartbeat();
        onConnectionChangeRef.current('disconnected');

        if (event.code === 4001) {
          supersededRef.current = true;
          return;
        }

        if (!intentionalCloseRef.current && !supersededRef.current) {
          const jitter = 0.85 + Math.random() * 0.3;
          const delay = Math.min(
            BASE_DELAY * Math.pow(MULTIPLIER, attemptRef.current) * jitter,
            MAX_DELAY
          );
          attemptRef.current++;
          onConnectionChangeRef.current('reconnecting');
          reconnectTimeoutRef.current = window.setTimeout(connect, delay);
        }
      };

      ws.onerror = () => {
        // onclose will fire after this
      };
    }

    // Wire terminal input
    term.onData((data) => {
      sendWs({ type: 'input', data });
    });

    const container = containerRef.current;

    // Wheel event → send PgUp/PgDn sequences (works with trackpad on simulator)
    let wheelAccum = 0;
    const WHEEL_THRESHOLD = 50;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      wheelAccum += e.deltaY;
      if (Math.abs(wheelAccum) >= WHEEL_THRESHOLD) {
        const seq = wheelAccum > 0 ? '\x1b[6~' : '\x1b[5~'; // PgDn : PgUp
        sendWs({ type: 'input', data: seq });
        wheelAccum = 0;
      }
    };
    if (container) {
      container.addEventListener('wheel', onWheel, { passive: false });
    }

    // Touch scroll → send PgUp/PgDn sequences (for real device)
    let touchStartY = 0;
    let touchAccum = 0;
    let isScrolling = false;
    const TOUCH_THRESHOLD = 8;
    const TOUCH_LINE_HEIGHT = 60;

    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length === 1) {
        touchStartY = e.touches[0].clientY;
        touchAccum = 0;
        isScrolling = false;
      }
    };
    const onTouchMove = (e: TouchEvent) => {
      if (e.touches.length !== 1) return;
      const currentY = e.touches[0].clientY;
      const dy = touchStartY - currentY;

      if (!isScrolling && Math.abs(dy) > TOUCH_THRESHOLD) {
        isScrolling = true;
        touchAccum = 0;
      }

      if (isScrolling) {
        e.preventDefault();
        touchAccum += dy;
        touchStartY = currentY;
        if (Math.abs(touchAccum) >= TOUCH_LINE_HEIGHT) {
          const seq = touchAccum > 0 ? '\x1b[6~' : '\x1b[5~'; // PgDn : PgUp
          sendWs({ type: 'input', data: seq });
          touchAccum = 0;
        }
      }
    };
    const onTouchEnd = () => {
      isScrolling = false;
    };

    document.addEventListener('touchstart', onTouchStart, { passive: true });
    document.addEventListener('touchmove', onTouchMove, { passive: false });
    document.addEventListener('touchend', onTouchEnd, { passive: true });

    // Fit + resize helper that debounces and sends new dimensions
    let resizeTimeout: number | null = null;
    function debouncedFitAndResize() {
      if (resizeTimeout) clearTimeout(resizeTimeout);
      resizeTimeout = window.setTimeout(() => {
        fit();
        sendWs({ type: 'resize', cols: term.cols, rows: term.rows });
      }, 150);
    }

    // ResizeObserver on container div
    const observer = new ResizeObserver(() => {
      debouncedFitAndResize();
    });
    if (containerRef.current) {
      observer.observe(containerRef.current);
    }

    // Window resize listener — fires when webview frame changes (keyboard show/hide)
    const onWindowResize = () => {
      debouncedFitAndResize();
    };
    window.addEventListener('resize', onWindowResize);

    // Store connect in a ref so other effects can call it
    (connectRef as { current: () => void }).current = connect;

    // Connect!
    connect();

    return () => {
      intentionalCloseRef.current = true;
      observer.disconnect();
      window.removeEventListener('resize', onWindowResize);
      if (container) {
        container.removeEventListener('wheel', onWheel);
      }
      document.removeEventListener('touchstart', onTouchStart);
      document.removeEventListener('touchmove', onTouchMove);
      document.removeEventListener('touchend', onTouchEnd);
      if (resizeTimeout) clearTimeout(resizeTimeout);
      if (reconnectTimeoutRef.current) clearTimeout(reconnectTimeoutRef.current);
      clearHeartbeat();
      if (wsRef.current) {
        wsRef.current.onclose = null;
        wsRef.current.close();
      }
      term.dispose();
      style.remove();
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []); // Run once on mount

  // Ref to expose connect() to other effects
  const connectRef = useRef<(() => void) | null>(null);

  // Handle special key input from native side
  useEffect(() => {
    if (specialKeyInput && specialKeyInput.data) {
      const ws = wsRef.current;
      if (ws && ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ type: 'input', data: specialKeyInput.data }));
      }
    }
  }, [specialKeyInput?.seq]); // eslint-disable-line react-hooks/exhaustive-deps

  // Handle app active state changes — reconnect on foreground
  useEffect(() => {
    if (isActive && wsRef.current?.readyState !== WebSocket.OPEN && !supersededRef.current) {
      attemptRef.current = 0;
      if (reconnectTimeoutRef.current) {
        clearTimeout(reconnectTimeoutRef.current);
      }
      connectRef.current?.();
    }
  }, [isActive]);

  return (
    <div
      ref={containerRef}
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        backgroundColor: '#000000',
        overflow: 'hidden',
      }}
    />
  );
}
