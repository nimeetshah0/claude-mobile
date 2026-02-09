import { useEffect, useRef } from 'react';
import { View, Text, Pressable, Animated } from 'react-native';
import { SymbolView } from 'expo-symbols';
import { colors } from '@/constants/theme';

interface Props {
  isVisible: boolean;
  transcript: string;
  bottom: number;
  onCancel?: () => void;
}

export function DictationOverlay({ isVisible, transcript, bottom, onCancel }: Props) {
  const opacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(opacity, {
      toValue: isVisible ? 1 : 0,
      duration: 150,
      useNativeDriver: true,
    }).start();
  }, [isVisible, opacity]);

  if (!isVisible) return null;

  return (
    <Animated.View
      style={{
        position: 'absolute',
        left: 0,
        right: 0,
        bottom,
        opacity,
        paddingHorizontal: 12,
        paddingVertical: 8,
        backgroundColor: colors.surface,
        borderTopWidth: 0.5,
        borderTopColor: colors.border,
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <View
          style={{
            width: 6,
            height: 6,
            borderRadius: 3,
            backgroundColor: colors.primary,
            marginRight: 8,
          }}
        />
        <Text
          style={{
            color: colors.text,
            fontSize: 14,
            flex: 1,
          }}
          numberOfLines={2}
        >
          {transcript || 'Listening...'}
        </Text>
        {onCancel && (
          <Pressable
            onPress={onCancel}
            hitSlop={8}
            style={{
              marginLeft: 8,
              padding: 4,
            }}
          >
            <SymbolView name="xmark.circle.fill" tintColor={colors.textSecondary} size={18} />
          </Pressable>
        )}
      </View>
    </Animated.View>
  );
}
