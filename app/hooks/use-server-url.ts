import { useSyncExternalStore, useCallback } from 'react';
import { getItem, setItem, subscribe } from '@/utils/storage';

const STORAGE_KEY = 'serverUrl';

function getSnapshot(): string | null {
  return getItem(STORAGE_KEY);
}

function subscribeToUrl(callback: () => void): () => void {
  return subscribe(STORAGE_KEY, callback);
}

export function useServerUrl() {
  const serverUrl = useSyncExternalStore(subscribeToUrl, getSnapshot);

  const setServerUrl = useCallback((url: string) => {
    setItem(STORAGE_KEY, url);
  }, []);

  return { serverUrl, setServerUrl };
}
