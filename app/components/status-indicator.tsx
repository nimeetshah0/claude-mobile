import { View, Text } from 'react-native';
import { colors } from '@/constants/theme';

interface Props {
  status: string;
}

const statusColors: Record<string, string> = {
  connected: colors.success,
  connecting: colors.warning,
  reconnecting: colors.warning,
  disconnected: colors.error,
};

export function StatusIndicator({ status }: Props) {
  const color = statusColors[status] ?? colors.textMuted;

  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
      <View
        style={{
          width: 8,
          height: 8,
          borderRadius: 4,
          backgroundColor: color,
        }}
      />
      <Text style={{ color: colors.textSecondary, fontSize: 12, textTransform: 'capitalize' }}>
        {status}
      </Text>
    </View>
  );
}
