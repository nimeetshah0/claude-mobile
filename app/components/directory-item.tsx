import { Text, Pressable } from 'react-native';
import { SymbolView } from 'expo-symbols';
import { colors } from '@/constants/theme';

interface Props {
  name: string;
  onPress: () => void;
  isParent?: boolean;
}

export function DirectoryItem({ name, onPress, isParent }: Props) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        padding: 14,
        paddingLeft: 16,
        gap: 12,
        backgroundColor: pressed ? colors.surfacePressed : 'transparent',
        borderBottomWidth: 0.5,
        borderBottomColor: colors.border,
      })}
    >
      <SymbolView
        name={isParent ? 'arrow.up.doc' : 'folder'}
        tintColor={isParent ? colors.textSecondary : colors.primary}
        size={20}
      />
      <Text
        style={{
          color: isParent ? colors.textSecondary : colors.text,
          fontSize: 16,
          flex: 1,
        }}
        numberOfLines={1}
      >
        {isParent ? '..' : name}
      </Text>
      <SymbolView name="chevron.right" tintColor={colors.textMuted} size={14} />
    </Pressable>
  );
}
