import { QRCodeSVG } from 'qrcode.react';
import { Mic2, Music, QrCode, Trophy } from 'lucide-react';
import type { RankingEntry, Room } from '../../types/karaoke';

interface TvIdleViewProps {
  room: Room;
  joinUrl: string;
  ranking: RankingEntry[];
}

export function TvIdleView({ room, joinUrl, ranking }: TvIdleViewProps) {
  const top5 = ranking.slice(0, 5);

  return (
    <div className="grid h-full w-full grid-cols-1 gap-8 p-8 lg:grid-cols-12 lg:p-14">
      {/* Left: QR Code & Invite */}
      <div className="flex flex-col items-center justify-center rounded-3xl border border-white/10 bg-stage-card/85 p-8 text-center shadow-2xl lg:col-span-5">
        <div className="mb-3 inline-flex items-center gap-2 rounded-full bg-neon-purple/20 px-4 py-1.5 text-sm font-bold uppercase tracking-wider text-purple-200">
          <QrCode className="h-4 w-4" />
          Aponte a câmera do celular
        </div>

        <div className="rounded-3xl bg-white p-5 shadow-neon-cyan">
          <QRCodeSVG value={joinUrl} size={260} level="M" includeMargin={false} />
        </div>

        <div className="mt-6">
          <p className="text-sm font-semibold uppercase tracking-[0.2em] text-zinc-400">
            Código da Sala
          </p>
          <p className="font-display text-5xl font-bold tracking-widest text-white">
            {room.code}
          </p>
          {room.settings.require_join_pin && room.join_pin && (
            <p className="mt-2 inline-flex items-center gap-2 rounded-full border border-neon-amber/40 bg-neon-amber/15 px-4 py-1 text-base font-bold text-amber-200">
              PIN da noite: {room.join_pin}
            </p>
          )}
        </div>
      </div>

      {/* Right: 3 steps + Top 5 Ranking */}
      <div className="flex flex-col justify-between gap-6 lg:col-span-7">
        <div>
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-neon-purple via-neon-magenta to-neon-cyan shadow-neon-purple">
              <Mic2 className="h-6 w-6 text-white" />
            </div>
            <div>
              <p className="text-sm font-bold uppercase tracking-widest text-neon-cyan">
                PalcoLivre Karaokê
              </p>
              <h1 className="font-display text-4xl font-bold text-white xl:text-5xl">
                {room.name}
              </h1>
            </div>
          </div>

          <div className="mt-7 grid grid-cols-1 gap-4 sm:grid-cols-3">
            {[
              { step: '1', icon: <QrCode className="h-6 w-6 text-neon-cyan" />, text: 'Escaneie o QR Code' },
              { step: '2', icon: <Music className="h-6 w-6 text-neon-purple" />, text: 'Escolha sua música' },
              { step: '3', icon: <Mic2 className="h-6 w-6 text-neon-magenta" />, text: 'Solte a voz e vote!' },
            ].map((s) => (
              <div
                key={s.step}
                className="flex flex-col items-start gap-2 rounded-2xl border border-white/10 bg-white/[0.04] p-5"
              >
                <div className="flex w-full items-center justify-between">
                  {s.icon}
                  <span className="font-display text-2xl font-bold text-white/25">{s.step}</span>
                </div>
                <p className="font-display text-xl font-bold text-white">{s.text}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Top 5 */}
        <div className="rounded-3xl border border-white/10 bg-stage-card/80 p-6">
          <div className="mb-4 flex items-center gap-2.5">
            <Trophy className="h-6 w-6 text-amber-400" />
            <h2 className="font-display text-2xl font-bold text-white">
              Top 5 do Ranking da Noite
            </h2>
          </div>

          {top5.length === 0 ? (
            <p className="py-6 text-center text-xl text-zinc-400">
              O palco está aberto! Seja o primeiro a cantar e liderar o placar 🎤
            </p>
          ) : (
            <div className="space-y-2.5">
              {top5.map((entry, idx) => (
                <div
                  key={entry.key}
                  className="flex items-center justify-between rounded-2xl bg-white/[0.04] px-5 py-3"
                >
                  <div className="flex items-center gap-4">
                    <span
                      className={`font-display text-2xl font-bold ${
                        idx === 0
                          ? 'text-amber-300'
                          : idx === 1
                            ? 'text-zinc-200'
                            : idx === 2
                              ? 'text-amber-600'
                              : 'text-zinc-500'
                      }`}
                    >
                      #{idx + 1}
                    </span>
                    <span className="text-3xl">{entry.avatar}</span>
                    <div>
                      <p className="font-display text-xl font-bold text-white">
                        {entry.singer_name}
                      </p>
                      <p className="text-xs text-zinc-400">
                        {entry.performances} música(s) • {entry.total_votes} voto(s)
                      </p>
                    </div>
                  </div>
                  <div className="font-display text-3xl font-bold text-neon-cyan">
                    {entry.average_score.toFixed(1)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
