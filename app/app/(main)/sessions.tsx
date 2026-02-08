import { useState, useCallback } from 'react';
import { View, FlatList, Pressable, Alert } from 'react-native';
import { router, Link } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useServerUrl } from '@/hooks/use-server-url';
import { createApi } from '@/lib/api';
import { SessionListItem } from '@/components/session-list-item';
import { EmptyState } from '@/components/empty-state';
import { colors } from '@/constants/theme';
import type { Session } from '@/lib/types';
import { useFocusEffect } from 'expo-router';

export default function Sessions() {
  const { serverUrl } = useServerUrl();
  const [sessions, setSessions] = useState<Session[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  const loadSessions = useCallback(async () => {
    if (!serverUrl) return;
    try {
      const api = createApi(serverUrl);
      const list = await api.listSessions();
      setSessions(list);
    } catch {
      // silently fail on refresh
    }
  }, [serverUrl]);

  useFocusEffect(
    useCallback(() => {
      loadSessions();
    }, [loadSessions])
  );

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await loadSessions();
    setRefreshing(false);
  }, [loadSessions]);

  const handleDelete = useCallback(
    (session: Session) => {
      Alert.alert('Delete Session', `Delete "${session.name}"?`, [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            if (!serverUrl) return;
            try {
              const api = createApi(serverUrl);
              await api.deleteSession(session.id);
              setSessions((prev) => prev.filter((s) => s.id !== session.id));
            } catch {
              Alert.alert('Error', 'Failed to delete session');
            }
          },
        },
      ]);
    },
    [serverUrl]
  );

  return (
    <View style={{ flex: 1 }}>
      <FlatList
        data={sessions}
        keyExtractor={(item) => item.id}
        contentInsetAdjustmentBehavior="automatic"
        refreshing={refreshing}
        onRefresh={onRefresh}
        ListEmptyComponent={
          <EmptyState title="No Sessions" subtitle="Tap + to create a new session" />
        }
        renderItem={({ item }) => (
          <SessionListItem
            session={item}
            onPress={() => router.push(`/(main)/terminal/${item.id}`)}
            onDelete={() => handleDelete(item)}
          />
        )}
      />
      <Link href="/(main)/new-session" asChild>
        <Pressable
          style={{
            position: 'absolute',
            right: 20,
            bottom: 40,
            width: 56,
            height: 56,
            borderRadius: 28,
            borderCurve: 'continuous',
            backgroundColor: colors.primary,
            alignItems: 'center',
            justifyContent: 'center',
            boxShadow: '0 4px 8px rgba(0, 0, 0, 0.3)',
          }}
        >
          <SymbolView name="plus" tintColor="#ffffff" size={24} />
        </Pressable>
      </Link>
    </View>
  );
}
