import { useState, useCallback } from 'react';
import { View, Text, Pressable } from 'react-native';
import * as Haptics from 'expo-haptics';
import { SymbolView } from 'expo-symbols';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useKeyboardHeight } from '@/hooks/use-keyboard-height';
import { colors } from '@/constants/theme';

interface Props {
  onSendKey: (data: string) => void;
  onMicPress?: () => void;
  isMicActive?: boolean;
}

interface KeyDef {
  label: string;
  getData: (ctrl: boolean) => string;
  isCtrl?: boolean;
}

const keys: KeyDef[] = [
  { label: 'Esc', getData: () => '\x1b' },
  { label: 'Tab', getData: () => '\t' },
  { label: 'Ctrl', getData: () => '', isCtrl: true },
  { label: '\u2191', getData: (ctrl) => (ctrl ? '\x1b[1;5A' : '\x1b[A') },
  { label: '\u2193', getData: (ctrl) => (ctrl ? '\x1b[1;5B' : '\x1b[B') },
  { label: '\u2190', getData: (ctrl) => (ctrl ? '\x1b[1;5D' : '\x1b[D') },
  { label: '\u2192', getData: (ctrl) => (ctrl ? '\x1b[1;5C' : '\x1b[C') },
  { label: 'PgUp', getData: () => '\x1b[5~' },
  { label: 'PgDn', getData: () => '\x1b[6~' },
];

export function SpecialKeysBar({ onSendKey, onMicPress, isMicActive }: Props) {
  const [ctrlActive, setCtrlActive] = useState(false);
  const keyboardHeight = useKeyboardHeight();
  const insets = useSafeAreaInsets();

  const handlePress = useCallback(
    (key: KeyDef) => {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

      if (key.isCtrl) {
        setCtrlActive((prev) => !prev);
        return;
      }

      const data = key.getData(ctrlActive);
      if (data) {
        onSendKey(data);
      }

      if (ctrlActive) {
        setCtrlActive(false);
      }
    },
    [ctrlActive, onSendKey]
  );

  const bottom = keyboardHeight > 0 ? keyboardHeight : insets.bottom;

  return (
    <View
      style={{
        position: 'absolute',
        left: 0,
        right: 0,
        bottom,
        flexDirection: 'row',
        backgroundColor: colors.background,
        paddingVertical: 6,
        paddingHorizontal: 4,
        borderTopWidth: 0.5,
        borderTopColor: colors.border,
      }}
    >
      {onMicPress && (
        <Pressable
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            onMicPress();
          }}
          style={({ pressed }) => ({
            flex: 1,
            alignItems: 'center',
            justifyContent: 'center',
            paddingVertical: 10,
            marginHorizontal: 1,
            borderRadius: 6,
            borderCurve: 'continuous',
            backgroundColor: isMicActive
              ? colors.keyBackgroundActive
              : pressed
                ? colors.surfacePressed
                : colors.keyBackground,
          })}
        >
          <SymbolView
            name="mic.fill"
            tintColor={isMicActive ? '#ffffff' : colors.text}
            size={14}
          />
        </Pressable>
      )}
      {keys.map((key) => (
        <Pressable
          key={key.label}
          onPress={() => handlePress(key)}
          style={({ pressed }) => ({
            flex: 1,
            alignItems: 'center',
            justifyContent: 'center',
            paddingVertical: 10,
            marginHorizontal: 1,
            borderRadius: 6,
            borderCurve: 'continuous',
            backgroundColor:
              key.isCtrl && ctrlActive
                ? colors.keyBackgroundActive
                : pressed
                  ? colors.surfacePressed
                  : colors.keyBackground,
          })}
        >
          <Text
            style={{
              color: key.isCtrl && ctrlActive ? '#ffffff' : colors.text,
              fontSize: 12,
              fontWeight: '600',
            }}
          >
            {key.label}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}
