import { useState } from 'react';
import { View, Text, TextInput, Pressable, ActivityIndicator, ScrollView } from 'react-native';
import { router } from 'expo-router';
import { useServerUrl } from '@/hooks/use-server-url';
import { useHealthCheck } from '@/hooks/use-health-check';
import { colors } from '@/constants/theme';

export default function Settings() {
  const { serverUrl, setServerUrl } = useServerUrl();
  const [input, setInput] = useState(serverUrl ?? (process.env.EXPO_PUBLIC_DEFAULT_SERVER_URL || 'http://localhost:3100'));
  const { health, error, loading, retry } = useHealthCheck(input);

  const handleSave = () => {
    const url = input.replace(/\/$/, '');
    setServerUrl(url);
    if (health) {
      router.replace('/(main)/sessions');
    }
  };

  return (
    <ScrollView
      contentContainerStyle={{ padding: 20, gap: 16 }}
      contentInsetAdjustmentBehavior="automatic"
    >
      <Text style={{ color: colors.textSecondary, fontSize: 13 }}>
        Server URL
      </Text>
      <TextInput
        value={input}
        onChangeText={setInput}
        placeholder={process.env.EXPO_PUBLIC_DEFAULT_SERVER_URL || "http://localhost:3100"}
        placeholderTextColor={colors.textMuted}
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType="url"
        returnKeyType="done"
        onSubmitEditing={() => retry()}
        style={{
          backgroundColor: colors.surfacePressed,
          color: colors.text,
          padding: 14,
          borderRadius: 10,
          borderCurve: 'continuous',
          fontSize: 16,
          borderWidth: 1,
          borderColor: colors.border,
        }}
      />

      <Pressable
        onPress={() => retry()}
        disabled={loading || !input}
        style={{
          backgroundColor: colors.surfacePressed,
          padding: 14,
          borderRadius: 10,
          borderCurve: 'continuous',
          alignItems: 'center',
          opacity: loading ? 0.6 : 1,
        }}
      >
        {loading ? (
          <ActivityIndicator color={colors.text} />
        ) : (
          <Text style={{ color: colors.text, fontSize: 16 }}>Test Connection</Text>
        )}
      </Pressable>

      {health && (
        <View
          style={{
            backgroundColor: colors.surfacePressed,
            padding: 14,
            borderRadius: 10,
            borderCurve: 'continuous',
          }}
        >
          <Text selectable style={{ color: colors.success, fontSize: 14, fontWeight: '600' }}>
            Connected
          </Text>
          <Text selectable style={{ color: colors.textSecondary, fontSize: 13, marginTop: 4 }}>
            tmux: {health.tmux ? 'yes' : 'no'} · claude: {health.claude ? 'yes' : 'no'}
          </Text>
        </View>
      )}

      {error && (
        <Text selectable style={{ color: colors.error, fontSize: 14 }}>{error}</Text>
      )}

      <Pressable
        onPress={handleSave}
        style={{
          backgroundColor: colors.primary,
          padding: 14,
          borderRadius: 10,
          borderCurve: 'continuous',
          alignItems: 'center',
          marginTop: 8,
          opacity: !input ? 0.5 : 1,
        }}
      >
        <Text style={{ color: '#ffffff', fontSize: 16, fontWeight: '600' }}>Save</Text>
      </Pressable>
    </ScrollView>
  );
}
