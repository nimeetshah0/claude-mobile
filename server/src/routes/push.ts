import { Router } from 'express';
import { PushTokenStore } from '../services/push-token-store';

export function pushRouter(pushTokenStore: PushTokenStore): Router {
  const router = Router();

  router.post('/push-token', (req, res) => {
    const { token, sessionId } = req.body;

    if (!token || !sessionId) {
      res.status(400).json({ error: 'token and sessionId are required' });
      return;
    }

    pushTokenStore.register(sessionId, token);
    res.json({ ok: true });
  });

  return router;
}
