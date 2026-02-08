import { useState, useEffect, useCallback } from 'react';
import { View, Text, FlatList, Pressable, ActivityIndicator, Alert } from 'react-native';
import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useServerUrl } from '@/hooks/use-server-url';
import { createApi } from '@/lib/api';
import { DirectoryItem } from '@/components/directory-item';
import { colors } from '@/constants/theme';
import type { DirectoryEntry } from '@/lib/types';

export default function NewSession() {
  const { serverUrl } = useServerUrl();
  const insets = useSafeAreaInsets();
  const [currentPath, setCurrentPath] = useState<string | null>(null);
  const [entries, setEntries] = useState<DirectoryEntry[]>([]);
  const [parentPath, setParentPath] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);

  const loadDirectory = useCallback(
    async (path?: string) => {
      if (!serverUrl) return;
      setLoading(true);
      try {
        const api = createApi(serverUrl);
        const result = await api.listDirectories(path);
        setCurrentPath(result.current);
        setEntries(result.entries);
        setParentPath(result.parent);
      } catch {
        Alert.alert('Error', 'Failed to load directories');
      } finally {
        setLoading(false);
      }
    },
    [serverUrl]
  );

  useEffect(() => {
    loadDirectory();
  }, [loadDirectory]);

  const handleNewFolder = useCallback(() => {
    if (!serverUrl || !currentPath) return;
    Alert.prompt('New Folder', 'Enter folder name:', async (name) => {
      if (!name?.trim()) return;
      try {
        const api = createApi(serverUrl);
        const { path: created } = await api.createDirectory(currentPath, name.trim());
        await loadDirectory(created);
      } catch (e) {
        Alert.alert('Error', e instanceof Error ? e.message : 'Failed to create folder');
      }
    });
  }, [serverUrl, currentPath, loadDirectory]);

  const handleCreate = async () => {
    if (!serverUrl || !currentPath) return;
    setCreating(true);
    try {
      const api = createApi(serverUrl);
      const session = await api.createSession({ workingDirectory: currentPath });
      router.replace(`/(main)/terminal/${session.id}`);
    } catch (e) {
      Alert.alert('Error', e instanceof Error ? e.message : 'Failed to create session');
      setCreating(false);
    }
  };

  return (
    <View style={{ flex: 1 }}>
      {loading ? (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <ActivityIndicator color={colors.text} />
        </View>
      ) : (
        <FlatList
          data={entries}
          keyExtractor={(item) => item.path}
          contentInsetAdjustmentBehavior="automatic"
          ListHeaderComponent={
            parentPath ? (
              <DirectoryItem
                name=".."
                isParent
                onPress={() => loadDirectory(parentPath)}
              />
            ) : null
          }
          renderItem={({ item }) => (
            <DirectoryItem
              name={item.name}
              onPress={() => loadDirectory(item.path)}
            />
          )}
        />
      )}

      {/* Bottom bar */}
      <View
        style={{
          paddingHorizontal: 16,
          paddingTop: 10,
          paddingBottom: Math.max(insets.bottom, 10),
          borderTopWidth: 0.5,
          borderTopColor: colors.border,
          gap: 10,
        }}
      >
        <Text
          selectable
          style={{ color: colors.textSecondary, fontSize: 13 }}
          numberOfLines={1}
        >
          {currentPath ?? 'Loading...'}
        </Text>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Pressable
            onPress={handleNewFolder}
            disabled={!currentPath}
            style={({ pressed }) => ({
              flex: 1,
              paddingVertical: 10,
              borderRadius: 8,
              borderCurve: 'continuous',
              borderWidth: 1,
              borderColor: colors.primary,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 6,
              opacity: pressed ? 0.7 : 1,
            })}
          >
            <SymbolView name="folder.badge.plus" tintColor={colors.primary} size={16} />
            <Text style={{ color: colors.primary, fontWeight: '600', fontSize: 14 }}>
              New Folder
            </Text>
          </Pressable>
          <Pressable
            onPress={handleCreate}
            disabled={creating || !currentPath}
            style={{
              flex: 1,
              backgroundColor: colors.primary,
              paddingVertical: 10,
              borderRadius: 8,
              borderCurve: 'continuous',
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 6,
              opacity: creating ? 0.6 : 1,
            }}
          >
            {creating ? (
              <ActivityIndicator color="#ffffff" size="small" />
            ) : (
              <>
                <SymbolView name="play.fill" tintColor="#ffffff" size={14} />
                <Text style={{ color: '#ffffff', fontWeight: '600', fontSize: 14 }}>
                  Start Here
                </Text>
              </>
            )}
          </Pressable>
        </View>
      </View>
    </View>
  );
}
