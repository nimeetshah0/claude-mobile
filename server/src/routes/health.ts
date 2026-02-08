import { Router } from 'express';
import { execSync } from 'child_process';
import { TmuxManager } from '../services/tmux-manager';
import { Config } from '../config';

export function healthRouter(config: Config, tmux: TmuxManager): Router {
  const router = Router();

  router.get('/health', (_req, res) => {
    const tmuxAvailable = tmux.isTmuxAvailable();

    let claudeAvailable = false;
    try {
      execSync(`${config.claudePath} --version`, { encoding: 'utf-8', timeout: 5000 });
      claudeAvailable = true;
    } catch {
      // claude not available
    }

    let tailscaleUp = false;
    try {
      const status = execSync('tailscale status --json', { encoding: 'utf-8', timeout: 5000 });
      const parsed = JSON.parse(status);
      tailscaleUp = parsed.BackendState === 'Running';
    } catch {
      // tailscale not available
    }

    res.json({
      status: 'ok',
      tmux: tmuxAvailable,
      claude: claudeAvailable,
      tailscale: tailscaleUp,
      host: config.host,
      port: config.port,
    });
  });

  return router;
}
