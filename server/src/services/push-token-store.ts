import pino from 'pino';

export class PushTokenStore {
  private sessionTokens: Map<string, Set<string>> = new Map();
  private logger: pino.Logger;

  constructor(logger: pino.Logger) {
    this.logger = logger.child({ service: 'push-token-store' });
  }

  register(sessionId: string, token: string): void {
    let tokens = this.sessionTokens.get(sessionId);
    if (!tokens) {
      tokens = new Set();
      this.sessionTokens.set(sessionId, tokens);
    }
    tokens.add(token);
    this.logger.info({ sessionId, token: token.slice(-8) }, 'Push token registered');
  }

  getTokens(sessionId: string): string[] {
    const tokens = this.sessionTokens.get(sessionId);
    return tokens ? Array.from(tokens) : [];
  }

  removeSession(sessionId: string): void {
    this.sessionTokens.delete(sessionId);
  }
}
