import { Router } from 'express';
import { SessionStore } from '../services/session-store';
import { DirectoryBrowser } from '../services/directory-browser';
import { IdleDetector } from '../services/idle-detector';
import { CreateSessionRequest } from '../types/session';

export function sessionsRouter(
  sessionStore: SessionStore,
  directoryBrowser: DirectoryBrowser,
  idleDetector: IdleDetector
): Router {
  const router = Router();

  // List all sessions
  router.get('/sessions', (_req, res) => {
    const sessions = sessionStore.list();
    res.json(sessions);
  });

  // Get single session
  router.get('/sessions/:id', (req, res) => {
    const session = sessionStore.get(req.params.id);
    if (!session) {
      res.status(404).json({ error: 'Session not found' });
      return;
    }
    res.json(session);
  });

  // Create session
  router.post('/sessions', (req, res) => {
    const body: CreateSessionRequest = req.body;

    if (!body.workingDirectory) {
      res.status(400).json({ error: 'workingDirectory is required' });
      return;
    }

    if (!directoryBrowser.isValidDirectory(body.workingDirectory)) {
      res.status(400).json({ error: 'Invalid working directory' });
      return;
    }

    try {
      const session = sessionStore.create(body);
      idleDetector.trackSession(session.id, session.tmuxSessionName);
      res.status(201).json(session);
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  });

  // Delete session
  router.delete('/sessions/:id', (req, res) => {
    idleDetector.untrackSession(req.params.id);
    const deleted = sessionStore.delete(req.params.id);
    if (!deleted) {
      res.status(404).json({ error: 'Session not found' });
      return;
    }
    res.json({ ok: true });
  });

  return router;
}
