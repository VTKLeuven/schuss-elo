import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';

import { ApiError, getToken, setToken } from '../api/client';
import type { SchussHome, SchussSession } from '../api/contract';
import { schuss } from '../api/schuss';

/**
 * Wie er kijkt, en het beginscherm, op één plek.
 *
 * `status` beslist welk scherm er staat: `out` toont het welkomscherm met de
 * login, `needsKring` de kringkeuze, `in` de app. Het beginscherm (`home`) wordt
 * hier bijgehouden en niet in het scherm zelf, omdat drie schermen het nodig
 * hebben: Home, "Nieuw potje" (voor "nog eens") en de tabbalk (de teller op
 * "te bevestigen").
 *
 * **Waarom het ververst wanneer de app terug opengaat.** De vier spelers staan
 * rond dezelfde tafel: wie een potje ingeeft, roept "bevestig even". Wie dan zijn
 * telefoon bovenhaalt, moet het potje meteen zien staan, zonder te moeten
 * verversen. Pushberichten werken niet in Expo Go, dus dit is de weg.
 */

type Status = 'loading' | 'out' | 'needsKring' | 'in' | 'offline';

type Session = {
  status: Status;
  home: SchussHome | null;
  refresh: () => Promise<void>;
  setHome: (home: SchussHome) => void;
  /** Na registreren of inloggen: het token bewaren en het beginscherm laden. */
  signIn: (session: SchussSession) => Promise<void>;
  /** Uitloggen op de server en het token vergeten. */
  signOut: () => Promise<void>;
  /** Een korte melding onderaan, bv. na het ingeven van een potje. */
  toast: string | null;
  showToast: (message: string) => void;
};

const SessionContext = createContext<Session | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<Status>('loading');
  const [home, setHomeState] = useState<SchussHome | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const setHome = useCallback((next: SchussHome) => {
    setHomeState(next);
    setStatus(next.me.profile ? 'in' : 'needsKring');
  }, []);

  const refresh = useCallback(async () => {
    if (!getToken()) {
      setHomeState(null);
      setStatus('out');
      return;
    }
    try {
      setHome(await schuss.home());
    } catch (error) {
      if (error instanceof ApiError && error.isUnauthenticated) {
        setToken(null);
        setHomeState(null);
        setStatus('out');
      } else {
        setStatus((s) => (s === 'loading' ? 'offline' : s));
      }
    }
  }, [setHome]);

  useEffect(() => {
    void refresh();
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') void refresh();
    });
    return () => sub.remove();
  }, [refresh]);

  const showToast = useCallback((message: string) => {
    setToast(message);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 3200);
  }, []);

  const signIn = useCallback(
    async (session: SchussSession) => {
      setToken(session.token);
      await refresh();
    },
    [refresh],
  );

  const signOut = useCallback(async () => {
    await schuss.logout().catch(() => undefined);
    setToken(null);
    setHomeState(null);
    setStatus('out');
  }, []);

  const value = useMemo(
    () => ({ status, home, refresh, setHome, signIn, signOut, toast, showToast }),
    [status, home, refresh, setHome, signIn, signOut, toast, showToast],
  );
  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): Session {
  const value = useContext(SessionContext);
  if (!value) throw new Error('useSession buiten SessionProvider');
  return value;
}
