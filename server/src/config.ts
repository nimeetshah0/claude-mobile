import { execSync } from 'child_process';
import { readFileSync } from 'fs';
import path from 'path';

export interface Config {
  host: string;
  port: number;
  tmuxSocketName: string;
  tmuxPath: string;
  idleTimeoutMinutes: number;
  maxSessions: number;
  claudePath: string;
  sessionMetadataPath: string;
  logPath: string;
  idleSilenceThresholdMs: number;
  idleCooldownMs: number;
}

const DEFAULTS: Config = {
  host: '0.0.0.0',
  port: 3100,
  tmuxSocketName: 'claude-mobile',
  tmuxPath: 'tmux',
  idleTimeoutMinutes: 480,
  maxSessions: 10,
  claudePath: 'claude',
  sessionMetadataPath: './data/sessions.json',
  logPath: './data/server.log',
  idleSilenceThresholdMs: 3000,
  idleCooldownMs: 30000,
};

function detectTailscaleIP(): string {
  try {
    const ip = execSync('tailscale ip -4', { encoding: 'utf-8', timeout: 5000 }).trim();
    return ip;
  } catch {
    console.warn('Could not detect Tailscale IP, binding to 0.0.0.0');
    return '0.0.0.0';
  }
}

function detectClaudePath(): string {
  try {
    return execSync('which claude', { encoding: 'utf-8', timeout: 5000 }).trim();
  } catch {
    return 'claude';
  }
}

function detectTmuxPath(): string {
  try {
    return execSync('which tmux', { encoding: 'utf-8', timeout: 5000 }).trim();
  } catch {
    return '/opt/homebrew/bin/tmux';
  }
}

export function loadConfig(): Config {
  const configPath = path.join(__dirname, '..', 'config.json');
  let fileConfig: Partial<Config> = {};

  try {
    const raw = readFileSync(configPath, 'utf-8');
    fileConfig = JSON.parse(raw);
  } catch {
    // Use defaults if no config file
  }

  // Env vars override config.json (priority: env > config.json > defaults)
  const env = process.env;
  const envConfig: Partial<Config & { host: string }> = {};
  if (env.HOST) envConfig.host = env.HOST;
  if (env.PORT) envConfig.port = parseInt(env.PORT, 10);
  if (env.TMUX_SOCKET_NAME) envConfig.tmuxSocketName = env.TMUX_SOCKET_NAME;
  if (env.CLAUDE_PATH) envConfig.claudePath = env.CLAUDE_PATH;
  if (env.MAX_SESSIONS) envConfig.maxSessions = parseInt(env.MAX_SESSIONS, 10);
  if (env.IDLE_TIMEOUT_MINUTES) envConfig.idleTimeoutMinutes = parseInt(env.IDLE_TIMEOUT_MINUTES, 10);

  const merged = { ...fileConfig, ...envConfig };
  const config: Config = { ...DEFAULTS, ...merged };

  // Auto-detect host
  if (merged.host === 'auto' || (!merged.host && !fileConfig.host)) {
    config.host = detectTailscaleIP();
  }

  // Auto-detect claude path
  if (merged.claudePath === 'auto' || (!merged.claudePath && !fileConfig.claudePath)) {
    config.claudePath = detectClaudePath();
  }

  // Auto-detect tmux path
  if (!merged.tmuxPath && !fileConfig.tmuxPath) {
    config.tmuxPath = detectTmuxPath();
  }

  // Resolve relative paths from server directory
  const serverDir = path.join(__dirname, '..');
  if (!path.isAbsolute(config.sessionMetadataPath)) {
    config.sessionMetadataPath = path.resolve(serverDir, config.sessionMetadataPath);
  }
  if (!path.isAbsolute(config.logPath)) {
    config.logPath = path.resolve(serverDir, config.logPath);
  }

  return config;
}
