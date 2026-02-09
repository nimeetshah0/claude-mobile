import { useState, useCallback, useRef, useLayoutEffect, useEffect } from 'react';
import { View, Alert } from 'react-native';
import { useLocalSearchParams, router, useNavigation } from 'expo-router';
import { useKeepAwake } from 'expo-keep-awake';
import TerminalView from '@/components/dom/terminal-view';
import { SpecialKeysBar } from '@/components/special-keys-bar';
import { DictationOverlay } from '@/components/dictation-overlay';
import { StatusIndicator } from '@/components/status-indicator';
import { useServerUrl } from '@/hooks/use-server-url';
import { useKeyboardHeight } from '@/hooks/use-keyboard-height';
import { useAppState } from '@/hooks/use-app-state';
import { useSpeechRecognition } from '@/hooks/use-speech-recognition';
import { useNotifications } from '@/contexts/notifications-context';
import { colors } from '@/constants/theme';

const KEYS_BAR_HEIGHT = 44;

export default function TerminalScreen() {
  useKeepAwake();

  const { id } = useLocalSearchParams<{ id: string }>();
  const { serverUrl } = useServerUrl();
  const navigation = useNavigation();
  const keyboardHeight = useKeyboardHeight();
  const isActive = useAppState();
  const { scheduleWaitingNotification, registerPushToken } = useNotifications();

  const [connectionStatus, setConnectionStatus] = useState('connecting');
  const [specialKeyInput, setSpecialKeyInput] = useState<{
    data: string;
    seq: number;
  } | null>(null);
  const seqRef = useRef(0);

  const handleSendKey = useCallback((data: string) => {
    seqRef.current++;
    setSpecialKeyInput({ data, seq: seqRef.current });
  }, []);

  const { isListening, transcript, toggle: toggleMic, cancel: cancelMic } = useSpeechRecognition({
    onResult: handleSendKey,
  });

  useEffect(() => {
    if (serverUrl && id) {
      registerPushToken(serverUrl, id);
    }
  }, [serverUrl, id, registerPushToken]);

  const handleConnectionChange = useCallback(async (status: string) => {
    setConnectionStatus(status);
  }, []);

  const handleSessionDead = useCallback(async () => {
    Alert.alert('Session Ended', 'This session has ended.', [
      { text: 'OK', onPress: () => router.replace('/(main)/sessions') },
    ]);
  }, []);

  const handleWaitingForInput = useCallback(async (sessionId: string) => {
    scheduleWaitingNotification(sessionId);
  }, [scheduleWaitingNotification]);

  useLayoutEffect(() => {
    navigation.setOptions({
      headerRight: () => <StatusIndicator status={connectionStatus} />,
    });
  }, [navigation, connectionStatus]);

  if (!serverUrl || !id) return null;

  const bottomPadding = keyboardHeight > 0 ? keyboardHeight : 0;
  const terminalBottom = bottomPadding + KEYS_BAR_HEIGHT;

  return (
    <View style={{ flex: 1, backgroundColor: colors.terminalBackground }}>
      <View
        style={{
          flex: 1,
          marginBottom: terminalBottom,
        }}
      >
        <TerminalView
          serverUrl={serverUrl}
          sessionId={id}
          specialKeyInput={specialKeyInput}
          isActive={isActive}
          onConnectionChange={handleConnectionChange}
          onSessionDead={handleSessionDead}
          onWaitingForInput={handleWaitingForInput}
          dom={{ scrollEnabled: false }}
        />
      </View>

      <DictationOverlay isVisible={isListening} transcript={transcript} bottom={terminalBottom} onCancel={cancelMic} />
      <SpecialKeysBar
        onSendKey={handleSendKey}
        onMicPress={toggleMic}
        isMicActive={isListening}
      />
    </View>
  );
}
