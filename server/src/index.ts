import { mkdirSync } from 'fs';
import path from 'path';
import pino from 'pino';
import { loadConfig } from './config';
import { createServer } from './server';
import { execSync } from 'child_process';

async function main() {
  const config = loadConfig();

  // Ensure data directory exists
  mkdirSync(path.dirname(config.sessionMetadataPath), { recursive: true });

  const logger = pino({
    level: 'info',
    transport: {
      targets: [
        { target: 'pino/file', options: { destination: config.logPath, mkdir: true } },
        { target: 'pino/file', options: { destination: 1 } }, // stdout
      ],
    },
  });

  // Verify dependencies
  const checks: [string, string][] = [
    ['tmux', 'tmux -V'],
    ['tailscale', 'tailscale version'],
  ];

  for (const [name, cmd] of checks) {
    try {
      execSync(cmd, { encoding: 'utf-8', timeout: 5000 });
      logger.info(`${name}: available`);
    } catch {
      logger.warn(`${name}: not found — some features may not work`);
    }
  }

  try {
    execSync(`${config.claudePath} --version`, { encoding: 'utf-8', timeout: 5000 });
    logger.info('claude CLI: available');
  } catch {
    logger.warn('claude CLI: not found — sessions will fail to start');
  }

  const { server, ptyBridge } = createServer(config, logger);

  // Graceful shutdown
  const shutdown = (signal: string) => {
    logger.info({ signal }, 'Shutting down...');
    ptyBridge.disconnectAll();
    server.close(() => {
      logger.info('Server closed');
      process.exit(0);
    });
    // Force exit after 5s
    setTimeout(() => process.exit(1), 5000);
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));

  server.listen(config.port, config.host, () => {
    logger.info({ host: config.host, port: config.port }, 'Claude Mobile server started');
    console.log(`\n  Claude Mobile server running at http://${config.host}:${config.port}\n`);
  });
}

main().catch((err) => {
  console.error('Fatal error:', err);
  process.exit(1);
});
