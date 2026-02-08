import { Stack } from 'expo-router/stack';
import { StatusBar } from 'expo-status-bar';
import { colors } from '@/constants/theme';
import { NotificationsProvider } from '@/contexts/notifications-context';

export default function RootLayout() {
  return (
    <NotificationsProvider>
      <StatusBar style="light" />
      <Stack
        screenOptions={{
          headerTransparent: true,
          headerBlurEffect: 'none',
          headerShadowVisible: false,
          headerTintColor: colors.text,
          headerTitleStyle: { color: colors.text },
          contentStyle: { backgroundColor: colors.background },
        }}
      >
        <Stack.Screen name="index" options={{ headerShown: false }} />
        <Stack.Screen
          name="settings"
          options={{
            title: 'Server Settings',
            presentation: 'formSheet',
            sheetGrabberVisible: true,
            sheetAllowedDetents: [0.5],
            contentStyle: { backgroundColor: 'transparent' },
          }}
        />
        <Stack.Screen name="(main)" options={{ headerShown: false }} />
      </Stack>
    </NotificationsProvider>
  );
}
