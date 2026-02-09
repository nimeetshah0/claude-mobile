import { Expo, ExpoPushMessage } from 'expo-server-sdk';
import pino from 'pino';

const expo = new Expo();

export class PushService {
  private logger: pino.Logger;

  constructor(logger: pino.Logger) {
    this.logger = logger.child({ service: 'push-service' });
  }

  async sendWaitingNotification(
    tokens: string[],
    sessionId: string,
    sessionName?: string
  ): Promise<void> {
    const validTokens = tokens.filter((t) => Expo.isExpoPushToken(t));
    if (validTokens.length === 0) return;

    const body = sessionName
      ? `Session "${sessionName}" needs your attention`
      : 'A session needs your attention';

    const messages: ExpoPushMessage[] = validTokens.map((token) => ({
      to: token,
      title: 'Claude is waiting for input',
      body,
      data: { sessionId },
      sound: 'default',
    }));

    try {
      const chunks = expo.chunkPushNotifications(messages);
      for (const chunk of chunks) {
        await expo.sendPushNotificationsAsync(chunk);
      }
      this.logger.info({ sessionId, tokenCount: validTokens.length }, 'Push notification sent');
    } catch (err) {
      this.logger.error({ err, sessionId }, 'Failed to send push notification');
    }
  }
}
