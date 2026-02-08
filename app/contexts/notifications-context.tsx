import { createContext, useContext, useEffect, useRef, useCallback } from 'react';
import { AppState, Platform } from 'react-native';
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
}

const NotificationsContext = createContext<NotificationsContextValue>({
  scheduleWaitingNotification: () => {},
});

export function useNotifications() {
  return useContext(NotificationsContext);
}

export function NotificationsProvider({ children }: { children: React.ReactNode }) {
  const appStateRef = useRef(AppState.currentState);

  useEffect(() => {
    // Request permissions
    Notifications.requestPermissionsAsync();

    // Track app state
    const sub = AppState.addEventListener('change', (state) => {
      appStateRef.current = state;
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
      sub.remove();
      responseSub.remove();
    };
  }, []);

  const scheduleWaitingNotification = useCallback((sessionId: string, sessionName?: string) => {
    // Only notify when app is backgrounded
    if (appStateRef.current === 'active') return;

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

  return (
    <NotificationsContext.Provider value={{ scheduleWaitingNotification }}>
      {children}
    </NotificationsContext.Provider>
  );
}
