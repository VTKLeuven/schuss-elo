import { apiFetch } from './client';
import type {
  SchussAuthConfig,
  SchussCreateGameInput,
  SchussCreateGameResult,
  SchussGame,
  SchussGameList,
  SchussHome,
  SchussKring,
  SchussKringStanding,
  SchussKringWithCount,
  SchussLeaderboard,
  SchussLoginInput,
  SchussMe,
  SchussPlayerProfile,
  SchussPlayerSearch,
  SchussRegisterInput,
  SchussSession,
  SchussShop,
} from './contract';

/** De endpoints van de server, één functie per stuk. */
export const schuss = {
  authConfig: () => apiFetch<SchussAuthConfig>('/auth/config'),
  register: (input: SchussRegisterInput) => apiFetch<SchussSession>('/auth/register', { method: 'POST', body: input }),
  login: (input: SchussLoginInput) => apiFetch<SchussSession>('/auth/login', { method: 'POST', body: input }),
  vtkExchange: (code: string, verifier: string) =>
    apiFetch<SchussSession>('/auth/vtk/exchange', { method: 'POST', body: { code, verifier } }),
  logout: () => apiFetch<unknown>('/auth/logout', { method: 'POST', body: {} }),
  deleteAccount: () => apiFetch<unknown>('/me', { method: 'DELETE' }),

  home: () => apiFetch<SchussHome>('/home'),
  setKring: (kringId: string | null) => apiFetch<SchussMe>('/me', { method: 'PUT', body: { kringId } }),
  setName: (name: string) => apiFetch<SchussMe>('/me', { method: 'PUT', body: { name } }),

  kringen: () => apiFetch<{ kringen: SchussKringWithCount[] }>('/kringen'),
  createKring: (name: string) => apiFetch<SchussKring>('/kringen', { method: 'POST', body: { name } }),
  kringStand: () => apiFetch<{ standings: SchussKringStanding[] }>('/kringen/stand'),

  leaderboard: (kring?: string) =>
    apiFetch<SchussLeaderboard>(`/ranglijst${kring ? `?kring=${encodeURIComponent(kring)}` : ''}`),
  players: (q: string) => apiFetch<SchussPlayerSearch>(`/spelers?q=${encodeURIComponent(q)}`),
  player: (id: string) => apiFetch<SchussPlayerProfile>(`/spelers/${encodeURIComponent(id)}`),

  games: (cursor?: string) => apiFetch<SchussGameList>(`/potjes${cursor ? `?cursor=${encodeURIComponent(cursor)}` : ''}`),
  game: (id: string) => apiFetch<SchussGame>(`/potjes/${encodeURIComponent(id)}`),
  createGame: (input: SchussCreateGameInput) =>
    apiFetch<SchussCreateGameResult>('/potjes', { method: 'POST', body: input }),
  vote: (id: string, approve: boolean) =>
    apiFetch<SchussGame>(`/potjes/${encodeURIComponent(id)}/stem`, { method: 'POST', body: { approve } }),
  shop: () => apiFetch<SchussShop>('/shop'),
  buyMat: (matId: string) => apiFetch<SchussShop>('/shop/kopen', { method: 'POST', body: { matId } }),
  useMat: (matId: string) => apiFetch<SchussShop>('/shop/gebruiken', { method: 'POST', body: { matId } }),
  cancel: (id: string) => apiFetch<SchussGame>(`/potjes/${encodeURIComponent(id)}`, { method: 'DELETE' }),
};
