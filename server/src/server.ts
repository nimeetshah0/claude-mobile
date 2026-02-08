import express from 'express';
import http from 'http';
import WebSocket, { WebSocketServer } from 'ws';
import path from 'path';
import pino from 'pino';
import { Config } from './config';
import { TmuxManager } from './services/tmux-manager';
import { SessionStore } from './services/session-store';
import { PtyBridge } from './services/pty-bridge';
import { DirectoryBrowser } from './services/directory-browser';
import { IdleDetector } from './services/idle-detector';
import { healthRouter } from './routes/health';
import { sessionsRouter } from './routes/sessions';
import { directoriesRouter } from './routes/directories';

export function createServer(config: Config, logger: pino.Logger) {
  const app = express();
  const server = http.createServer(app);

  // Services
  const tmux = new TmuxManager(config, logger);
  const sessionStore = new SessionStore(config, tmux, logger);
  const directoryBrowser = new DirectoryBrowser();

  // Track active WebSocket connections per session for idle notifications
  const activeConnections = new Map<string, WebSocket>();

  const idleDetector = new IdleDetector(config, tmux, logger, (sessionId) => {
    const ws = activeConnections.get(sessionId);
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({
        type: 'waiting_for_input',
        sessionId,
        timestamp: Date.now(),
      }));
    }
  });

  const ptyBridge = new PtyBridge(config, tmux, idleDetector, logger);

  // Middleware
  app.use(express.json());

  // Serve PWA static files
  const webDir = path.join(__dirname, '..', 'web');

  // Serve sw.js with no-cache (before static middleware)
  app.get('/sw.js', (_req, res) => {
    res.setHeader('Cache-Control', 'no-cache, no-store');
    res.sendFile(path.join(webDir, 'sw.js'));
  });

  app.use(express.static(webDir, { maxAge: '1h' }));

  // API routes
  app.use('/api', healthRouter(config, tmux));
  app.use('/api', sessionsRouter(sessionStore, directoryBrowser));
  app.use('/api', directoriesRouter(directoryBrowser));

  // SPA fallback — serve index.html for non-API, non-file routes
  app.get('*', (_req, res) => {
    res.sendFile(path.join(webDir, 'index.html'));
  });

  // WebSocket server
  const wss = new WebSocketServer({ noServer: true });

  server.on('upgrade', (request, socket, head) => {
    const url = new URL(request.url || '', `http://${request.headers.host}`);
    const match = url.pathname.match(/^\/api\/sessions\/([^/]+)\/terminal$/);

    if (!match) {
      socket.destroy();
      return;
    }

    const sessionId = match[1];
    const session = sessionStore.get(sessionId);

    if (!session) {
      socket.write('HTTP/1.1 404 Not Found\r\n\r\n');
      socket.destroy();
      return;
    }

    if (session.state !== 'running') {
      socket.write('HTTP/1.1 410 Gone\r\n\r\n');
      socket.destroy();
      return;
    }

    wss.handleUpgrade(request, socket, head, (ws) => {
      logger.info({ sessionId }, 'WebSocket connection established');
      sessionStore.updateLastConnected(sessionId);

      activeConnections.set(sessionId, ws);
      ws.on('close', () => {
        if (activeConnections.get(sessionId) === ws) {
          activeConnections.delete(sessionId);
        }
      });

      const tmuxSessionName = sessionStore.getTmuxSessionName(sessionId);
      if (tmuxSessionName) {
        ptyBridge.attach(sessionId, tmuxSessionName, ws);
      } else {
        ws.close(4004, 'Session not found');
      }
    });
  });

  return { app, server, ptyBridge };
}
