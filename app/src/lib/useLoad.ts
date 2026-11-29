import { useCallback, useState } from "react";
import { useFocusEffect } from "expo-router";
import { api } from "./api";
import { OfflineError, recall, remember } from "./offline";

/**
 * No loading screens: a screen opens straight away with what it showed last time on this device, and the fresh copy
 * replaces it quietly once the server answers (on every focus, so numbers are fresh when you come back to a tab).
 * Only a screen never opened on this device before waits. With no signal, the last copy simply stays.
 */
export function useLoad<T>(path: string | null) {
  const [shown, setShown] = useState(path);
  const [data, setData] = useState<T | null>(() => (path ? recall<T>(path) : null));
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  // a different path (another month, a filter): start from that one's last copy, not the previous path's numbers
  if (path !== shown) {
    setShown(path);
    setData(path ? recall<T>(path) : null);
    setError(null);
  }

  const reload = useCallback(async () => {
    if (!path) return;
    setLoading(true);
    try {
      const fresh = await api<T>(path);
      setData(fresh);
      setError(null);
      remember(path, fresh);
    } catch (e) {
      // no signal: what this screen showed last time, if it has been opened on this device before
      const last = e instanceof OfflineError ? recall<T>(path) : null;
      if (last) {
        setData(last);
        setError(null);
      } else setError(e instanceof OfflineError ? "You're offline, and this screen hasn't been opened on this device yet." : (e as Error).message);
    } finally {
      setLoading(false);
    }
  }, [path]);

  useFocusEffect(
    useCallback(() => {
      reload();
    }, [reload]),
  );

  return { data, error, loading, reload };
}
