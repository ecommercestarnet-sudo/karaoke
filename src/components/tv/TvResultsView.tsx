import { useEffect, useState } from 'react';
import confetti from 'canvas-confetti';
import { motion } from 'framer-motion';
import { Sparkles, Star } from 'lucide-react';
import { getScoreTier } from '../../lib/ranking';
import { playCelebrationFanfare } from '../../lib/sound';
import type { QueueItem } from '../../types/karaoke';

interface TvResultsViewProps {
  item: QueueItem;
  avatar: string;
  durationSeconds: number;
  autoAdvance: boolean;
  onFinished: () => void;
}

export function TvResultsView({
  item,
  avatar,
  durationSeconds,
  autoAdvance,
  onFinished,
}: TvResultsViewProps) {
  const targetScore = Number(item.average_score || 0);
  const [displayScore, setDisplayScore] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(durationSeconds);
  const tier = getScoreTier(targetScore);

  useEffect(() => {
    setSecondsLeft(durationSeconds);
    const start = performance.now();
    const animMs = 1400;

    const frame = (now: number) => {
      const t = Math.min(1, (now - start) / animMs);
      const eased = 1 - Math.pow(1 - t, 3);
      setDisplayScore(targetScore * eased);
      if (t < 1) requestAnimationFrame(frame);
    };
    const raf = requestAnimationFrame(frame);

    if (targetScore >= 8.5 && item.votes_count > 0) {
      playCelebrationFanfare();
      confetti({
        particleCount: 140,
        spread: 85,
        origin: { y: 0.55 },
        colors: ['#A855F7', '#EC4899', '#06B6D4', '#F59E0B'],
      });
    }

    return () => cancelAnimationFrame(raf);
  }, [item.id, targetScore, item.votes_count, durationSeconds]);

  useEffect(() => {
    if (!autoAdvance) return;
    if (secondsLeft <= 0) {
      onFinished();
      return;
    }
    const timer = window.setTimeout(() => setSecondsLeft((s) => s - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [secondsLeft, autoAdvance, onFinished]);

  return (
    <div className="flex h-full w-full flex-col items-center justify-center p-10 text-center">
      <motion.div
        initial={{ opacity: 0, scale: 0.85 }}
        animate={{ opacity: 1, scale: 1 }}
        className="flex max-w-4xl flex-col items-center"
      >
        <div className="mb-4 inline-flex items-center gap-2 rounded-full bg-white/10 px-5 py-2 text-lg font-bold uppercase tracking-widest text-zinc-200">
          <Sparkles className="h-5 w-5 text-amber-400" />
          Nota da Apresentação
        </div>

        <div className="flex items-center gap-4">
          <span className="text-6xl">{avatar}</span>
          <div className="text-left">
            <h2 className="font-display text-5xl font-bold text-white">{item.singer_name}</h2>
            <p className="text-2xl text-zinc-300">
              {item.song_title} — {item.song_artist}
            </p>
          </div>
        </div>

        <div className="mt-8 flex items-baseline justify-center gap-2 rounded-3xl border border-white/10 bg-stage-card/90 px-14 py-8 shadow-neon-purple">
          <Star className="mr-2 h-14 w-14 self-center fill-amber-400 text-amber-400" />
          <span className="font-display text-9xl font-bold tabular-nums text-white">
            {item.votes_count > 0 ? displayScore.toFixed(1) : '--'}
          </span>
          <span className="font-display text-4xl font-bold text-zinc-500">/10</span>
        </div>

        <p className={`mt-6 font-display text-5xl font-bold ${tier.colorClass}`}>
          {item.votes_count > 0 ? `${tier.emoji} ${tier.label}` : '👏👏👏 Obrigado pelo show!'}
        </p>

        <p className="mt-2 text-2xl text-zinc-300">
          {item.votes_count > 0
            ? `Baseado em ${item.votes_count} voto(s) da plateia`
            : 'Nenhum voto registrado nesta apresentação'}
        </p>

        {autoAdvance ? (
          <p className="mt-8 text-lg text-zinc-400">
            Próxima apresentação em <strong className="text-white">{secondsLeft}s</strong>...
          </p>
        ) : (
          <p className="mt-8 text-lg text-zinc-400">
            Aguardando o KJ chamar o próximo cantor...
          </p>
        )}
      </motion.div>
    </div>
  );
}
