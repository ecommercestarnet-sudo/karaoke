import { useCallback, useEffect, useRef, useState } from 'react';
import { subscribeDemoSync } from '../lib/demoStore';
import { supabase } from '../lib/supabase';
import { isDemoMode, karaokeService } from '../services/karaokeService';
import type {
  BlockedVideoAlert,
  ConnectionStatus,
  Participant,
  Playlist,
  QueueItem,
  QuotaStatus,
  Room,
  Song,
  Vote,
} from '../types/karaoke';

export function useRoom(roomCode: string | undefined) {
  const cleanCode = (roomCode || '').toUpperCase().trim();
  const demo = isDemoMode(cleanCode);

  const [room, setRoom] = useState<Room | null>(null);
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [queue, setQueue] = useState<QueueItem[]>([]);
  const [votes, setVotes] = useState<Vote[]>([]);
  const [playlists, setPlaylists] = useState<Playlist[]>([]);
  const [catalog, setCatalog] = useState<Song[]>([]);
  const [quota, setQuota] = useState<QuotaStatus>({
    day: new Date().toISOString().slice(0, 10),
    search_calls: 0,
    limit: 90,
  });
  const [blockedAlerts, setBlockedAlerts] = useState<BlockedVideoAlert[]>([]);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [connectionStatus, setConnectionStatus] = useState<ConnectionStatus>(
    demo ? 'demo' : 'reconnecting'
  );

  const roomIdRef = useRef<string | null>(null);

  const refresh = useCallback(async () => {
    if (!cleanCode) return;
    try {
      const snap = await karaokeService.fetchRoomSnapshot(cleanCode);
      if (!snap) {
        setNotFound(true);
        setRoom(null);
      } else {
        setNotFound(false);
        setRoom(snap.room);
        roomIdRef.current = snap.room.id;
        setParticipants(snap.participants);
        setQueue(snap.queue);
        setVotes(snap.votes);
        setPlaylists(snap.playlists);
        setBlockedAlerts(snap.blockedAlerts);
      }
      const [cat, q] = await Promise.all([
        karaokeService.fetchCatalog(),
        karaokeService.fetchQuotaStatus(),
      ]);
      setCatalog(cat);
      setQuota(q);
    } catch {
      if (!demo) setConnectionStatus('reconnecting');
    } finally {
      setLoading(false);
    }
  }, [cleanCode, demo]);

  useEffect(() => {
    setLoading(true);
    void refresh();
  }, [refresh]);

  // Sincronização em tempo real: BroadcastChannel (Demo) ou Supabase Realtime + backoff
  useEffect(() => {
    if (!cleanCode) return;

    if (demo) {
      setConnectionStatus('demo');
      return subscribeDemoSync((msg) => {
        if (msg.type === 'db_updated' && (msg.roomCode === cleanCode || msg.roomCode === '*')) {
          void refresh();
        }
        if (msg.type === 'blocked_video' && msg.roomCode === cleanCode) {
          setBlockedAlerts((prev) => [msg.alert, ...prev].slice(0, 5));
        }
      });
    }

    if (!supabase) return;

    let cancelled = false;
    let retryAttempt = 0;
    let retryTimer: number | undefined;
    let activeChannel: ReturnType<typeof supabase.channel> | null = null;

    const connect = () => {
      if (cancelled) return;
      const roomId = roomIdRef.current;
      const channelName = `room-sync-${cleanCode}-${Date.now()}`;

      const ch = supabase!
        .channel(channelName)
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'rooms',
            filter: `code=eq.${cleanCode}`,
          },
          () => void refresh()
        )
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'queue_items',
            ...(roomId ? { filter: `room_id=eq.${roomId}` } : {}),
          },
          () => void refresh()
        )
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'votes',
            ...(roomId ? { filter: `room_id=eq.${roomId}` } : {}),
          },
          () => void refresh()
        )
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'participants',
            ...(roomId ? { filter: `room_id=eq.${roomId}` } : {}),
          },
          () => void refresh()
        )
        .subscribe((status) => {
          if (cancelled) return;
          if (status === 'SUBSCRIBED') {
            retryAttempt = 0;
            setConnectionStatus('connected');
            // Ressincroniza tudo ao voltar online para não perder eventos
            void refresh();
          } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
            setConnectionStatus('reconnecting');
            const delay = Math.min(15000, 1200 * Math.pow(2, retryAttempt));
            retryAttempt += 1;
            window.clearTimeout(retryTimer);
            retryTimer = window.setTimeout(() => {
              if (activeChannel) void supabase!.removeChannel(activeChannel);
              connect();
            }, delay);
          }
        });

      activeChannel = ch;
    };

    const startTimer = window.setTimeout(connect, 150);

    return () => {
      cancelled = true;
      window.clearTimeout(startTimer);
      window.clearTimeout(retryTimer);
      if (activeChannel) void supabase!.removeChannel(activeChannel);
    };
  }, [cleanCode, demo, refresh]);

  const currentItem =
    room?.current_queue_id
      ? queue.find((q) => q.id === room.current_queue_id) || null
      : null;

  return {
    room,
    participants,
    queue,
    votes,
    playlists,
    catalog,
    quota,
    blockedAlerts,
    currentItem,
    loading,
    notFound,
    isDemo: demo,
    connectionStatus,
    refresh,
  };
}
