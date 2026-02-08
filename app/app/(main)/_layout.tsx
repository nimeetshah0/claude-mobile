import { Stack } from 'expo-router/stack';
import { colors } from '@/constants/theme';

export default function MainLayout() {
  return (
    <Stack
      screenOptions={{
        headerTransparent: true,
        headerShadowVisible: false,
        headerLargeTitleShadowVisible: false,
        headerLargeStyle: { backgroundColor: 'transparent' },
        headerBlurEffect: 'none',
        headerTintColor: colors.text,
        headerTitleStyle: { color: colors.text },
        headerBackButtonDisplayMode: 'minimal',
        contentStyle: { backgroundColor: colors.background },
      }}
    >
      <Stack.Screen
        name="sessions"
        options={{
          title: 'Sessions',
          headerBackVisible: false,
          headerLargeTitle: true,
          headerLargeTitleStyle: { color: colors.text },
        }}
      />
      <Stack.Screen name="new-session" options={{ title: 'New Session' }} />
      <Stack.Screen
        name="terminal/[id]"
        options={{
          title: '',
          headerTransparent: false,
          headerStyle: { backgroundColor: colors.terminalBackground },
        }}
      />
    </Stack>
  );
}
