import { Router } from 'express';
import { DirectoryBrowser } from '../services/directory-browser';

export function directoriesRouter(directoryBrowser: DirectoryBrowser): Router {
  const router = Router();

  router.get('/directories', (req, res) => {
    const dirPath = req.query.path as string | undefined;
    const result = directoryBrowser.list(dirPath);
    res.json(result);
  });

  router.post('/directories', (req, res) => {
    const { parentPath, name } = req.body;
    if (!parentPath || !name) {
      res.status(400).json({ error: 'parentPath and name are required' });
      return;
    }
    try {
      const created = directoryBrowser.create(parentPath, name);
      res.json({ path: created });
    } catch (e) {
      res.status(400).json({ error: e instanceof Error ? e.message : 'Failed to create directory' });
    }
  });

  return router;
}
