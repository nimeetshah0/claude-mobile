import { View, Text, Pressable } from 'react-native';
import { SymbolView } from 'expo-symbols';
import { colors } from '@/constants/theme';
import type { Session } from '@/lib/types';

interface Props {
  session: Session;
  onPress: () => void;
  onDelete: () => void;
}

export function SessionListItem({ session, onPress, onDelete }: Props) {
  const timeAgo = session.lastConnectedAt
    ? formatTimeAgo(new Date(session.lastConnectedAt))
    : 'Never connected';

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => ({
        backgroundColor: pressed ? colors.surfacePressed : 'transparent',
        padding: 16,
        borderBottomWidth: 0.5,
        borderBottomColor: colors.border,
        flexDirection: 'row',
        alignItems: 'center',
      })}
    >
      <View style={{ flex: 1 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <View
            style={{
              width: 8,
              height: 8,
              borderRadius: 4,
              backgroundColor:
                session.state === 'running' ? colors.success : colors.textMuted,
            }}
          />
          <Text
            style={{ color: colors.text, fontSize: 16, fontWeight: '500', flex: 1 }}
            numberOfLines={1}
          >
            {session.name}
          </Text>
        </View>
        <Text
          selectable
          style={{ color: colors.textMuted, fontSize: 13, marginTop: 4, marginLeft: 16 }}
          numberOfLines={1}
        >
          {session.workingDirectory}
        </Text>
        <Text style={{ color: colors.textMuted, fontSize: 12, marginTop: 2, marginLeft: 16 }}>
          {timeAgo}
        </Text>
      </View>
      <Pressable
        onPress={onDelete}
        hitSlop={12}
        style={({ pressed }) => ({
          padding: 8,
          opacity: pressed ? 0.5 : 1,
        })}
      >
        <SymbolView name="trash" tintColor={colors.error} size={18} />
      </Pressable>
    </Pressable>
  );
}

function formatTimeAgo(date: Date): string {
  const seconds = Math.floor((Date.now() - date.getTime()) / 1000);
  if (seconds < 60) return 'Just now';
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}
