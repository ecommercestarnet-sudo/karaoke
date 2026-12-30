import { Crown, Trophy } from 'lucide-react';
import type { RankingEntry } from '../../types/karaoke';

export function RankingTab({ ranking }: { ranking: RankingEntry[] }) {
  if (ranking.length === 0) {
    return (
      <div className="glass-panel rounded-3xl p-8 text-center">
        <Trophy className="mx-auto mb-3 h-10 w-10 text-amber-400/60" />
        <h2 className="font-display text-lg font-bold text-white">Sem notas ainda</h2>
        <p className="mt-1 text-sm text-zinc-400">
          Assim que as apresentações receberem votos, o ranking ao vivo aparece aqui!
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 px-1">
        <Trophy className="h-5 w-5 text-amber-400" />
        <h2 className="font-display text-lg font-bold text-white">Ranking da Noite</h2>
      </div>

      {/* Top 3 mini podium */}
      <div className="grid grid-cols-3 items-end gap-2 pt-2">
        {[ranking[1], ranking[0], ranking[2]].map((entry, col) => {
          if (!entry) return <div key={col} />;
          const isFirst = col === 1;
          const place = col === 0 ? 2 : col === 1 ? 1 : 3;
          return (
            <div
              key={entry.key}
              className={`flex flex-col items-center rounded-2xl border p-3 text-center ${
                isFirst
                  ? 'border-amber-400/50 bg-gradient-to-b from-amber-500/20 to-stage-card pb-5 shadow-neon-purple'
                  : 'border-white/10 bg-stage-card/85'
              }`}
            >
              {isFirst && <Crown className="mb-1 h-5 w-5 fill-amber-400 text-amber-400" />}
              <span className="text-3xl">{entry.avatar}</span>
              <p className="mt-1 w-full truncate font-display text-xs font-bold text-white">
                {entry.singer_name}
              </p>
              <p
                className={`font-display text-xl font-bold ${
                  isFirst ? 'text-amber-300' : 'text-neon-cyan'
                }`}
              >
                {entry.average_score.toFixed(1)}
              </p>
              <span className="text-[10px] font-bold text-zinc-400">{place}º lugar</span>
            </div>
          );
        })}
      </div>

      <div className="space-y-2">
        {ranking.map((entry, idx) => (
          <div
            key={entry.key}
            className="flex items-center justify-between rounded-2xl border border-white/10 bg-stage-card/85 px-4 py-3"
          >
            <div className="flex min-w-0 items-center gap-3">
              <span className="w-6 font-display text-sm font-bold text-zinc-400">#{idx + 1}</span>
              <span className="text-2xl">{entry.avatar}</span>
              <div className="min-w-0">
                <p className="truncate font-display text-sm font-bold text-white">
                  {entry.singer_name}
                </p>
                <p className="text-xs text-zinc-400">
                  {entry.performances} música(s) • {entry.total_votes} voto(s)
                </p>
              </div>
            </div>
            <div className="font-display text-xl font-bold text-neon-cyan">
              {entry.average_score.toFixed(1)}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
