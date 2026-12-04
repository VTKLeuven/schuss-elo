import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';

import { errorMessage } from '../api/client';

/**
 * Eén aanvraag voor een scherm: laden bij het openen, opnieuw wanneer het scherm
 * terug in beeld komt, en `reload` voor trek-om-te-verversen. Wat er al stond,
 * blijft staan tijdens het herladen, zodat het scherm niet flitst.
 */
export function useResource<T>(load: () => Promise<T>, deps: unknown[]) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const loadRef = useRef(load);
  loadRef.current = load;

  const run = useCallback(async (manual: boolean) => {
    if (manual) setRefreshing(true);
    try {
      setData(await loadRef.current());
      setError(null);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      if (manual) setRefreshing(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  useFocusEffect(
    useCallback(() => {
      void run(false);
    }, [run]),
  );

  return { data, setData, error, refreshing, reload: () => run(true) };
}
