import { Crown, Trophy } from 'lucide-react';
import type { RankingEntry } from '../../types/karaoke';

export function TvRankingView({ ranking }: { ranking: RankingEntry[] }) {
  const [first, second, third] = ranking;
  const rest = ranking.slice(3, 10);

  return (
    <div className="flex h-full w-full flex-col justify-between p-10 lg:p-14">
      <div className="text-center">
        <div className="mb-3 inline-flex items-center gap-2 rounded-full bg-amber-500/20 px-5 py-1.5 text-lg font-bold uppercase tracking-widest text-amber-200">
          <Trophy className="h-5 w-5" />
          Pódio Oficial da Noite
        </div>
        <h1 className="font-display text-5xl font-bold text-white">Ranking dos Cantores</h1>
      </div>

      {ranking.length === 0 ? (
        <div className="my-auto text-center text-3xl text-zinc-400">
          Ainda não há notas registradas hoje. Suba ao palco para estrear o pódio!
        </div>
      ) : (
        <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col justify-center gap-8">
          {/* Podium */}
          <div className="grid grid-cols-3 items-end gap-5 pt-6">
            {/* 2nd */}
            <div className="flex flex-col items-center">
              {second && (
                <>
                  <span className="text-6xl">{second.avatar}</span>
                  <p className="mt-2 truncate font-display text-3xl font-bold text-white">
                    {second.singer_name}
                  </p>
                  <p className="font-display text-3xl font-bold text-zinc-200">
                    {second.average_score.toFixed(1)}
                  </p>
                  <div className="mt-3 flex h-32 w-full items-center justify-center rounded-t-3xl border border-zinc-300/30 bg-gradient-to-t from-zinc-700/60 to-zinc-400/30 font-display text-5xl font-bold text-white">
                    2º
                  </div>
                </>
              )}
            </div>

            {/* 1st */}
            <div className="flex flex-col items-center">
              {first && (
                <>
                  <Crown className="mb-1 h-12 w-12 fill-amber-400 text-amber-400" />
                  <span className="text-7xl">{first.avatar}</span>
                  <p className="mt-2 truncate font-display text-4xl font-bold text-amber-200">
                    {first.singer_name}
                  </p>
                  <p className="font-display text-4xl font-bold text-amber-300">
                    {first.average_score.toFixed(1)}
                  </p>
                  <div className="mt-3 flex h-44 w-full items-center justify-center rounded-t-3xl border border-amber-400/50 bg-gradient-to-t from-amber-600/50 to-amber-300/30 font-display text-6xl font-bold text-white shadow-neon-purple">
                    1º
                  </div>
                </>
              )}
            </div>

            {/* 3rd */}
            <div className="flex flex-col items-center">
              {third && (
                <>
                  <span className="text-6xl">{third.avatar}</span>
                  <p className="mt-2 truncate font-display text-3xl font-bold text-white">
                    {third.singer_name}
                  </p>
                  <p className="font-display text-3xl font-bold text-amber-500">
                    {third.average_score.toFixed(1)}
                  </p>
                  <div className="mt-3 flex h-24 w-full items-center justify-center rounded-t-3xl border border-amber-700/40 bg-gradient-to-t from-amber-900/60 to-amber-600/30 font-display text-5xl font-bold text-white">
                    3º
                  </div>
                </>
              )}
            </div>
          </div>

          {/* 4th to 10th */}
          {rest.length > 0 && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {rest.map((entry, idx) => (
                <div
                  key={entry.key}
                  className="flex items-center justify-between rounded-2xl border border-white/10 bg-stage-card/85 px-5 py-3"
                >
                  <div className="flex items-center gap-3">
                    <span className="font-display text-2xl font-bold text-zinc-500">
                      #{idx + 4}
                    </span>
                    <span className="text-3xl">{entry.avatar}</span>
                    <span className="font-display text-2xl font-bold text-white">
                      {entry.singer_name}
                    </span>
                  </div>
                  <span className="font-display text-3xl font-bold text-neon-cyan">
                    {entry.average_score.toFixed(1)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
