import { ExpoConfig, ConfigContext } from 'expo/config';

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: 'Claude Mobile',
  slug: 'claude-mobile',
  owner: process.env.EXPO_OWNER || 'nvme978',
  version: '1.0.0',
  orientation: 'portrait',
  icon: './assets/icon.png',
  userInterfaceStyle: 'dark',
  newArchEnabled: true,
  scheme: 'claude-mobile',
  splash: {
    image: './assets/splash-icon.png',
    resizeMode: 'contain',
    backgroundColor: '#000000',
  },
  ios: {
    supportsTablet: true,
    bundleIdentifier: process.env.IOS_BUNDLE_IDENTIFIER || 'com.nimeet.claude-mobile',
    infoPlist: {
      NSAppTransportSecurity: {
        NSAllowsArbitraryLoads: true,
      },
      ITSAppUsesNonExemptEncryption: false,
      NSMicrophoneUsageDescription:
        'Microphone access is needed for voice dictation.',
    },
  },
  web: {
    bundler: 'metro',
    favicon: './assets/favicon.png',
  },
  plugins: [
    'expo-router',
    'expo-sqlite',
    ['expo-notifications', { sounds: [] }],
  ],
  extra: {
    router: {},
    eas: {
      projectId: process.env.EAS_PROJECT_ID || '59337a59-08ad-4d26-b239-4724c9091df0',
    },
  },
});
