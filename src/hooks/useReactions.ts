import { useCallback, useEffect, useRef, useState } from 'react';
import { demoStore, subscribeDemoSync } from '../lib/demoStore';
import { supabase } from '../lib/supabase';
import { isDemoMode } from '../services/karaokeService';
import type { ReactionEvent } from '../types/karaoke';

const COOLDOWN_MS = 1500;

export function useReactions(roomCode: string | undefined) {
  const cleanCode = (roomCode || '').toUpperCase().trim();
  const demo = isDemoMode(cleanCode);

  const [reactions, setReactions] = useState<ReactionEvent[]>([]);
  const [cooldownLeft, setCooldownLeft] = useState(0);
  const channelRef = useRef<ReturnType<NonNullable<typeof supabase>['channel']> | null>(null);
  const lastSentRef = useRef(0);

  const pushReaction = useCallback((rx: ReactionEvent) => {
    setReactions((prev) => [...prev.slice(-24), rx]);
    window.setTimeout(() => {
      setReactions((prev) => prev.filter((item) => item.id !== rx.id));
    }, 3600);
  }, []);

  useEffect(() => {
    if (!cleanCode) return;

    if (demo) {
      return subscribeDemoSync((msg) => {
        if (msg.type === 'reaction' && msg.roomCode === cleanCode) {
          pushReaction(msg.reaction);
        }
      });
    }

    if (!supabase) return;
    const ch = supabase.channel(`reactions-${cleanCode}`, {
      config: { broadcast: { self: true } },
    });

    ch.on('broadcast', { event: 'reaction' }, ({ payload }) => {
      if (payload && typeof payload === 'object') {
        pushReaction(payload as ReactionEvent);
      }
    }).subscribe();

    channelRef.current = ch;

    return () => {
      void supabase!.removeChannel(ch);
      channelRef.current = null;
    };
  }, [cleanCode, demo, pushReaction]);

  const sendReaction = useCallback(
    async (emoji: string, senderName?: string): Promise<boolean> => {
      const now = Date.now();
      if (now - lastSentRef.current < COOLDOWN_MS) return false;
      lastSentRef.current = now;

      setCooldownLeft(COOLDOWN_MS);
      const started = now;
      const tick = window.setInterval(() => {
        const remaining = Math.max(0, COOLDOWN_MS - (Date.now() - started));
        setCooldownLeft(remaining);
        if (remaining === 0) window.clearInterval(tick);
      }, 100);

      if (demo) {
        demoStore.sendReaction(cleanCode, emoji, senderName);
        return true;
      }

      const rx: ReactionEvent = {
        id: `rx-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        emoji,
        senderName,
        createdAt: Date.now(),
      };

      await channelRef.current?.send({
        type: 'broadcast',
        event: 'reaction',
        payload: rx,
      });
      return true;
    },
    [cleanCode, demo]
  );

  return {
    reactions,
    sendReaction,
    cooldownActive: cooldownLeft > 0,
    cooldownProgress: cooldownLeft / COOLDOWN_MS,
  };
}
