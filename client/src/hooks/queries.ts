/**
 * TanStack Query hooks for all server state. Query keys are centralised in `qk`
 * so socket events can invalidate exactly what changed.
 */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import type {
  Band,
  BandMember,
  Cluster,
  Cue,
  Difficulty,
  Instrument,
  LoopQueue,
  QueueItem,
  Song,
  SongSummary,
  Trace,
  User,
  Version,
  VersionSummary,
} from '@/lib/types';

export const qk = {
  me: ['me'] as const,
  band: (bandId: string) => ['band', bandId] as const,
  songs: (bandId: string) => ['songs', bandId] as const,
  song: (songId: string) => ['song', songId] as const,
  traces: (songId: string, scope: 'mine' | 'shared') => ['traces', songId, scope] as const,
  clusters: (songId: string) => ['clusters', songId] as const,
  queue: (songId: string) => ['queue', songId] as const,
  versions: (songId: string) => ['versions', songId] as const,
  version: (songId: string, id: string) => ['version', songId, id] as const,
};

// ---------- reads ----------
export const useMe = (enabled = true) =>
  useQuery({ queryKey: qk.me, queryFn: () => api<{ user: User; bands: Band[] }>('/me'), enabled });

export const useSongs = (bandId: string | null | undefined) =>
  useQuery({ queryKey: qk.songs(bandId ?? ''), queryFn: () => api<SongSummary[]>(`/bands/${bandId}/songs`), enabled: !!bandId });

export const useSong = (songId: string | null | undefined) =>
  useQuery({ queryKey: qk.song(songId ?? ''), queryFn: () => api<Song>(`/songs/${songId}`), enabled: !!songId });

export const useTraces = (songId: string | null | undefined, scope: 'mine' | 'shared') =>
  useQuery({
    queryKey: qk.traces(songId ?? '', scope),
    queryFn: () => api<Trace[]>(`/songs/${songId}/traces?scope=${scope}`),
    enabled: !!songId,
  });

export const useClusters = (songId: string | null | undefined) =>
  useQuery({ queryKey: qk.clusters(songId ?? ''), queryFn: () => api<Cluster[]>(`/songs/${songId}/clusters`), enabled: !!songId });

export const useQueue = (songId: string | null | undefined) =>
  useQuery({ queryKey: qk.queue(songId ?? ''), queryFn: () => api<LoopQueue>(`/songs/${songId}/queue`), enabled: !!songId });

export const useVersions = (songId: string | null | undefined) =>
  useQuery({ queryKey: qk.versions(songId ?? ''), queryFn: () => api<VersionSummary[]>(`/songs/${songId}/versions`), enabled: !!songId });

export const useVersion = (songId: string, id: string | null) =>
  useQuery({ queryKey: qk.version(songId, id ?? ''), queryFn: () => api<Version>(`/songs/${songId}/versions/${id}`), enabled: !!id });

// ---------- bands ----------
export function useBandMutations() {
  const qc = useQueryClient();
  const refresh = () => qc.invalidateQueries({ queryKey: qk.me });
  return {
    create: useMutation({
      mutationFn: (body: { name: string; instrument: Instrument }) => api<Band>('/bands', { body }),
      onSuccess: refresh,
    }),
    join: useMutation({
      mutationFn: (body: { inviteCode: string; instrument: Instrument }) => api<Band>('/bands/join', { body }),
      onSuccess: refresh,
    }),
    rename: useMutation({
      mutationFn: ({ bandId, name }: { bandId: string; name: string }) => api<Band>(`/bands/${bandId}`, { method: 'PATCH', body: { name } }),
      onSuccess: refresh,
    }),
    rotateInvite: useMutation({
      mutationFn: (bandId: string) => api<Band>(`/bands/${bandId}/invite/rotate`, { method: 'POST' }),
      onSuccess: refresh,
    }),
    updateMember: useMutation({
      mutationFn: ({ bandId, memberId, instrument }: { bandId: string; memberId: string; instrument: Instrument }) =>
        api<BandMember>(`/bands/${bandId}/members/${memberId}`, { method: 'PATCH', body: { instrument } }),
      onSuccess: refresh,
    }),
    removeMember: useMutation({
      mutationFn: ({ bandId, memberId }: { bandId: string; memberId: string }) =>
        api<void>(`/bands/${bandId}/members/${memberId}`, { method: 'DELETE' }),
      onSuccess: refresh,
    }),
    updateProfile: useMutation({
      mutationFn: (displayName: string) => api<User>('/me', { method: 'PATCH', body: { displayName } }),
      onSuccess: refresh,
    }),
  };
}

// ---------- traces ----------
type TracePatch = Partial<Pick<Trace, 'difficulty' | 'note' | 'isShared' | 'bar' | 'beat'>>;

export function useTraceMutations(songId: string, bandId?: string) {
  const qc = useQueryClient();
  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ['traces', songId] });
    qc.invalidateQueries({ queryKey: qk.clusters(songId) });
    if (bandId) qc.invalidateQueries({ queryKey: qk.songs(bandId) });
  };
  const mineKey = qk.traces(songId, 'mine');

  return {
    create: useMutation({
      mutationFn: (body: { bar: number; beat: number; difficulty?: Difficulty | null; note?: string | null; isShared?: boolean }) =>
        api<Trace>(`/songs/${songId}/traces`, { body }),
      onSuccess: (t) => {
        qc.setQueryData<Trace[]>(mineKey, (old) => (old ? [t, ...old.filter((x) => x.id !== t.id)] : [t]));
        invalidate();
      },
    }),
    update: useMutation({
      mutationFn: ({ id, ...patch }: TracePatch & { id: string }) =>
        api<Trace>(`/songs/${songId}/traces/${id}`, { method: 'PATCH', body: patch }),
      onMutate: async ({ id, ...patch }) => {
        await qc.cancelQueries({ queryKey: mineKey });
        const prev = qc.getQueryData<Trace[]>(mineKey);
        qc.setQueryData<Trace[]>(mineKey, (old) => old?.map((t) => (t.id === id ? { ...t, ...patch } : t)));
        return { prev };
      },
      onError: (_e, _v, ctx) => ctx?.prev && qc.setQueryData(mineKey, ctx.prev),
      onSettled: invalidate,
    }),
    remove: useMutation({
      mutationFn: (id: string) => api<void>(`/songs/${songId}/traces/${id}`, { method: 'DELETE' }),
      onMutate: async (id) => {
        await qc.cancelQueries({ queryKey: mineKey });
        const prev = qc.getQueryData<Trace[]>(mineKey);
        qc.setQueryData<Trace[]>(mineKey, (old) => old?.filter((t) => t.id !== id));
        return { prev };
      },
      onError: (_e, _v, ctx) => ctx?.prev && qc.setQueryData(mineKey, ctx.prev),
      onSettled: invalidate,
    }),
    shareAll: useMutation({
      mutationFn: (isShared: boolean) => api<{ updated: number }>(`/songs/${songId}/traces/share-all`, { body: { isShared } }),
      onSettled: invalidate,
    }),
    clearPrivate: useMutation({
      mutationFn: async (ids: string[]) => {
        await Promise.all(ids.map((id) => api<void>(`/songs/${songId}/traces/${id}`, { method: 'DELETE' })));
      },
      onSettled: invalidate,
    }),
  };
}

// ---------- queue ----------
export function useQueueMutations(songId: string) {
  const qc = useQueryClient();
  const key = qk.queue(songId);
  const invalidate = () => qc.invalidateQueries({ queryKey: key });
  return {
    add: useMutation({
      mutationFn: (body: Omit<QueueItem, 'id' | 'order'>) => api<QueueItem>(`/songs/${songId}/queue/items`, { body }),
      onSettled: invalidate,
    }),
    update: useMutation({
      mutationFn: ({ id, ...patch }: Partial<QueueItem> & { id: string }) =>
        api<QueueItem>(`/songs/${songId}/queue/items/${id}`, { method: 'PATCH', body: patch }),
      onMutate: ({ id, ...patch }) => {
        const prev = qc.getQueryData<LoopQueue>(key);
        qc.setQueryData<LoopQueue>(key, (q) => q && { ...q, items: q.items.map((i) => (i.id === id ? { ...i, ...patch } : i)) });
        return { prev };
      },
      onError: (_e, _v, ctx) => ctx?.prev && qc.setQueryData(key, ctx.prev),
      onSettled: invalidate,
    }),
    remove: useMutation({
      mutationFn: (id: string) => api<void>(`/songs/${songId}/queue/items/${id}`, { method: 'DELETE' }),
      onMutate: (id) => {
        const prev = qc.getQueryData<LoopQueue>(key);
        qc.setQueryData<LoopQueue>(key, (q) => q && { ...q, items: q.items.filter((i) => i.id !== id) });
        return { prev };
      },
      onError: (_e, _v, ctx) => ctx?.prev && qc.setQueryData(key, ctx.prev),
      onSettled: invalidate,
    }),
    reorder: useMutation({
      mutationFn: (ids: string[]) => api<LoopQueue>(`/songs/${songId}/queue/items/reorder`, { method: 'PUT', body: { ids } }),
      onMutate: (ids) => {
        const prev = qc.getQueryData<LoopQueue>(key);
        qc.setQueryData<LoopQueue>(key, (q) => q && { ...q, items: ids.map((id) => q.items.find((i) => i.id === id)!).filter(Boolean) });
        return { prev };
      },
      onError: (_e, _v, ctx) => ctx?.prev && qc.setQueryData(key, ctx.prev),
      onSettled: invalidate,
    }),
    clear: useMutation({
      mutationFn: () => api<void>(`/songs/${songId}/queue`, { method: 'DELETE' }),
      onSettled: invalidate,
    }),
  };
}

// ---------- cues ----------
export function useCueMutations(songId: string) {
  const qc = useQueryClient();
  const invalidate = () => qc.invalidateQueries({ queryKey: qk.song(songId) });
  return {
    create: useMutation({ mutationFn: (body: { bar: number; text: string }) => api<Cue>(`/songs/${songId}/cues`, { body }), onSettled: invalidate }),
    remove: useMutation({ mutationFn: (id: string) => api<void>(`/songs/${songId}/cues/${id}`, { method: 'DELETE' }), onSettled: invalidate }),
  };
}
