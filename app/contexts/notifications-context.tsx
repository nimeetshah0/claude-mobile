import { createContext, useContext, useEffect, useRef, useCallback } from 'react';
import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: false,
    shouldSetBadge: false,
  }),
});

interface NotificationsContextValue {
  scheduleWaitingNotification: (sessionId: string, sessionName?: string) => void;
  registerPushToken: (serverUrl: string, sessionId: string) => void;
}

const NotificationsContext = createContext<NotificationsContextValue>({
  scheduleWaitingNotification: () => {},
  registerPushToken: () => {},
});

export function useNotifications() {
  return useContext(NotificationsContext);
}

const PROJECT_ID = '59337a59-08ad-4d26-b239-4724c9091df0';

export function NotificationsProvider({ children }: { children: React.ReactNode }) {
  const pushTokenRef = useRef<string | null>(null);

  useEffect(() => {
    // Request permissions
    Notifications.requestPermissionsAsync();

    // Get Expo push token
    Notifications.getExpoPushTokenAsync({ projectId: PROJECT_ID })
      .then((tokenData) => {
        pushTokenRef.current = tokenData.data;
      })
      .catch(() => {
        // Push tokens not available (e.g. simulator, Expo Go)
      });

    // Handle notification tap -> deep link to terminal
    const responseSub = Notifications.addNotificationResponseReceivedListener((response) => {
      const sessionId = response.notification.request.content.data?.sessionId as string;
      if (sessionId) {
        router.push(`/(main)/terminal/${sessionId}`);
      }
    });

    // Handle cold-start deep link
    Notifications.getLastNotificationResponseAsync().then((response) => {
      if (response) {
        const sessionId = response.notification.request.content.data?.sessionId as string;
        if (sessionId) {
          setTimeout(() => {
            router.push(`/(main)/terminal/${sessionId}`);
          }, 500);
        }
      }
    });

    return () => {
      responseSub.remove();
    };
  }, []);

  const scheduleWaitingNotification = useCallback((sessionId: string, sessionName?: string) => {
    const title = 'Claude is waiting for input';
    const body = sessionName
      ? `Session "${sessionName}" needs your attention`
      : 'A session needs your attention';

    Notifications.scheduleNotificationAsync({
      identifier: `waiting-${sessionId}`,
      content: {
        title,
        body,
        data: { sessionId },
        ...(Platform.OS === 'ios' ? { sound: false } : {}),
      },
      trigger: null, // fire immediately
    });
  }, []);

  const registerPushToken = useCallback((serverUrl: string, sessionId: string) => {
    const token = pushTokenRef.current;
    if (!token) return;

    fetch(`${serverUrl}/api/push-token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token, sessionId }),
    }).catch(() => {
      // Silently fail — will retry on next mount
    });
  }, []);

  return (
    <NotificationsContext.Provider value={{ scheduleWaitingNotification, registerPushToken }}>
      {children}
    </NotificationsContext.Provider>
  );
}
