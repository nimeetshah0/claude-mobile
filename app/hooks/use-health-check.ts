import { useState, useEffect, useCallback } from 'react';
import { createApi } from '@/lib/api';
import type { HealthResponse } from '@/lib/types';

export function useHealthCheck(serverUrl: string | null) {
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const check = useCallback(async () => {
    if (!serverUrl) return;
    setLoading(true);
    setError(null);
    try {
      const api = createApi(serverUrl);
      const result = await api.health();
      setHealth(result);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Connection failed');
      setHealth(null);
    } finally {
      setLoading(false);
    }
  }, [serverUrl]);

  useEffect(() => {
    check();
  }, [check]);

  return { health, error, loading, retry: check };
}
