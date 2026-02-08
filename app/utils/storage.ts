import { Storage } from 'expo-sqlite/kv-store';

type Listener = () => void;

const listeners = new Map<string, Set<Listener>>();

export function getItem(key: string): string | null {
  return Storage.getItemSync(key);
}

export function setItem(key: string, value: string): void {
  Storage.setItemSync(key, value);
  const keyListeners = listeners.get(key);
  if (keyListeners) {
    keyListeners.forEach((fn) => fn());
  }
}

export function removeItem(key: string): void {
  Storage.removeItemSync(key);
  const keyListeners = listeners.get(key);
  if (keyListeners) {
    keyListeners.forEach((fn) => fn());
  }
}

export function subscribe(key: string, listener: Listener): () => void {
  if (!listeners.has(key)) {
    listeners.set(key, new Set());
  }
  listeners.get(key)!.add(listener);
  return () => {
    listeners.get(key)?.delete(listener);
  };
}
