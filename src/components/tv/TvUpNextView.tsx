import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Mic2, Users } from 'lucide-react';
import { playStageCallChime } from '../../lib/sound';
import type { QueueItem } from '../../types/karaoke';

interface TvUpNextViewProps {
  item: QueueItem;
  avatar: string;
  durationSeconds: number;
  onCountdownEnd: () => void;
}

export function TvUpNextView({
  item,
  avatar,
  durationSeconds,
  onCountdownEnd,
}: TvUpNextViewProps) {
  const [secondsLeft, setSecondsLeft] = useState(durationSeconds);

  useEffect(() => {
    setSecondsLeft(durationSeconds);
    playStageCallChime();
  }, [item.id, durationSeconds]);

  useEffect(() => {
    if (secondsLeft <= 0) {
      onCountdownEnd();
      return;
    }
    const timer = window.setTimeout(() => setSecondsLeft((s) => s - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [secondsLeft, onCountdownEnd]);

  const progress = Math.max(0, Math.min(100, (secondsLeft / Math.max(1, durationSeconds)) * 100));

  return (
    <div className="flex h-full w-full flex-col items-center justify-center p-10 text-center">
      <motion.div
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        className="flex max-w-5xl flex-col items-center"
      >
        <div className="mb-6 inline-flex items-center gap-3 rounded-full border border-neon-magenta/40 bg-neon-magenta/20 px-6 py-2 text-lg font-bold uppercase tracking-[0.2em] text-pink-200 shadow-neon-magenta">
          <Mic2 className="h-6 w-6 animate-bounce" />
          Próximo no Palco
        </div>

        <motion.div
          animate={{ scale: [1, 1.08, 1] }}
          transition={{ duration: 1.8, repeat: Infinity }}
          className="mb-4 text-8xl drop-shadow-[0_0_30px_rgba(168,85,247,0.6)]"
        >
          {avatar}
        </motion.div>

        <h1 className="font-display text-6xl font-bold tracking-tight text-white sm:text-8xl">
          {item.singer_name}
        </h1>

        {(item.partner_name || item.table_label) && (
          <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
            {item.partner_name && (
              <span className="inline-flex items-center gap-2 rounded-full bg-neon-purple/25 px-5 py-1.5 text-2xl font-semibold text-purple-100">
                <Users className="h-5 w-5" />
                Com: {item.partner_name}
              </span>
            )}
            {item.table_label && (
              <span className="rounded-full bg-white/10 px-5 py-1.5 text-xl font-medium text-zinc-200">
                {item.table_label}
              </span>
            )}
          </div>
        )}

        <div className="mt-8 flex items-center gap-5 rounded-3xl border border-white/10 bg-stage-card/85 px-8 py-5 shadow-2xl">
          <img
            src={item.thumbnail_url}
            alt={item.song_title}
            className="h-24 w-36 rounded-xl object-cover"
          />
          <div className="text-left">
            <p className="font-display text-3xl font-bold text-white sm:text-4xl">
              {item.song_title}
            </p>
            <p className="mt-1 text-2xl text-zinc-300">{item.song_artist}</p>
          </div>
        </div>

        <p className="mt-8 font-display text-3xl font-semibold text-neon-cyan">
          Pegue o microfone! Começando em...
        </p>

        <div className="mt-4 flex h-28 w-28 items-center justify-center rounded-full border-4 border-neon-purple bg-stage-card font-display text-6xl font-bold text-white shadow-neon-purple">
          {secondsLeft}
        </div>

        <div className="mt-6 h-2.5 w-96 max-w-[80vw] overflow-hidden rounded-full bg-white/10">
          <div
            className="h-full bg-gradient-to-r from-neon-purple via-neon-magenta to-neon-cyan transition-all duration-1000 ease-linear"
            style={{ width: `${progress}%` }}
          />
        </div>
      </motion.div>
    </div>
  );
}
