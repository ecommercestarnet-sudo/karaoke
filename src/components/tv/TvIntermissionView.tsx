import { QRCodeSVG } from 'qrcode.react';
import { Coffee, Trophy } from 'lucide-react';
import type { RankingEntry, Room } from '../../types/karaoke';

interface TvIntermissionViewProps {
  room: Room;
  joinUrl: string;
  ranking: RankingEntry[];
}

export function TvIntermissionView({ room, joinUrl, ranking }: TvIntermissionViewProps) {
  return (
    <div className="grid h-full w-full grid-cols-1 items-center gap-10 p-10 lg:grid-cols-12 lg:p-16">
      <div className="flex flex-col items-start justify-center lg:col-span-7">
        <div className="mb-5 inline-flex items-center gap-2.5 rounded-full border border-amber-500/40 bg-amber-500/15 px-5 py-2 text-lg font-bold uppercase tracking-widest text-amber-200">
          <Coffee className="h-5 w-5" />
          Intervalo
        </div>

        <h1 className="font-display text-5xl font-bold leading-tight text-white xl:text-7xl">
          {room.intermission_message || 'Voltamos em breve!'}
        </h1>

        <p className="mt-5 text-2xl text-zinc-300">
          Enquanto isso, já deixe sua próxima música garantida na fila pelo celular!
        </p>

        {ranking.length > 0 && (
          <div className="mt-8 w-full rounded-3xl border border-white/10 bg-stage-card/85 p-6">
            <h3 className="mb-3 flex items-center gap-2 font-display text-xl font-bold text-white">
              <Trophy className="h-5 w-5 text-amber-400" />
              Líderes da Noite
            </h3>
            <div className="grid gap-2.5 sm:grid-cols-2">
              {ranking.slice(0, 4).map((r, i) => (
                <div
                  key={r.key}
                  className="flex items-center justify-between rounded-xl bg-white/5 px-4 py-2.5"
                >
                  <span className="flex items-center gap-2 text-lg font-semibold text-white">
                    <span className="text-zinc-400">#{i + 1}</span>
                    <span>{r.avatar}</span>
                    {r.singer_name}
                  </span>
                  <span className="font-display text-xl font-bold text-neon-cyan">
                    {r.average_score.toFixed(1)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="flex flex-col items-center justify-center rounded-3xl border border-white/10 bg-stage-card/90 p-10 text-center lg:col-span-5">
        <div className="rounded-3xl bg-white p-5 shadow-neon-purple">
          <QRCodeSVG value={joinUrl} size={270} level="M" includeMargin={false} />
        </div>
        <p className="mt-5 text-base uppercase tracking-[0.2em] text-zinc-400">Peça sua música</p>
        <p className="font-display text-5xl font-bold tracking-widest text-white">{room.code}</p>
      </div>
    </div>
  );
}
