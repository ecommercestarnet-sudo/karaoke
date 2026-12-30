import { useEffect, useState } from 'react';
import { CheckCircle2, Mic2, Music2, SlidersHorizontal, Star, Users } from 'lucide-react';
import { useVoting } from '../../hooks/useVoting';
import { useToast } from '../../hooks/useToast';
import {
  REACTION_EMOJIS,
  type Participant,
  type QueueItem,
  type Room,
  type Vote,
} from '../../types/karaoke';

interface LiveVotingTabProps {
  room: Room;
  participant: Participant;
  participants: Participant[];
  currentItem: QueueItem | null;
  votes: Vote[];
  onSendReaction: (emoji: string, senderName?: string) => Promise<boolean>;
  cooldownActive: boolean;
  cooldownProgress: number;
  onGoToRequest: () => void;
}

export function LiveVotingTab({
  room,
  participant,
  participants,
  currentItem,
  votes,
  onSendReaction,
  cooldownActive,
  cooldownProgress,
  onGoToRequest,
}: LiveVotingTabProps) {
  const { showToast } = useToast();
  const { myVote, isOwnPerformance, canVote, submitting, submitVote } = useVoting(
    room,
    currentItem,
    votes,
    participant
  );

  const [mode, setMode] = useState<'stars' | 'slider'>('stars');
  const [sliderScore, setSliderScore] = useState(8);

  useEffect(() => {
    if (myVote) {
      setSliderScore(Number(myVote.score));
    } else {
      setSliderScore(8);
    }
  }, [myVote, currentItem?.id]);

  const handleVote = async (score: number) => {
    try {
      await submitVote(score);
      setSliderScore(score);
      showToast(`Nota ${score.toFixed(1)} registrada!`, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erro ao enviar nota.', 'error');
    }
  };

  const currentAvatar = currentItem
    ? participants.find(
        (p) =>
          p.id === currentItem.participant_id ||
          p.display_name.toLowerCase() === currentItem.singer_name.toLowerCase()
      )?.avatar || '🎤'
    : '🎤';

  const stageLabel =
    room.stage_state === 'UP_NEXT'
      ? 'Chamando ao palco!'
      : room.stage_state === 'PLAYING'
        ? 'No palco agora'
        : room.stage_state === 'RESULTS'
          ? 'Últimos segundos para votar!'
          : room.stage_state === 'INTERMISSION'
            ? 'Intervalo'
            : room.stage_state === 'RANKING'
              ? 'Pódio no Telão'
              : 'Palco Livre';

  return (
    <div className="space-y-4">
      {/* Live Stage Card */}
      <div className="glass-panel overflow-hidden rounded-3xl">
        {currentItem &&
        (room.stage_state === 'PLAYING' ||
          room.stage_state === 'UP_NEXT' ||
          room.stage_state === 'RESULTS') ? (
          <div>
            <div className="relative h-36 w-full overflow-hidden">
              <img
                src={currentItem.thumbnail_url}
                alt={currentItem.song_title}
                className="h-full w-full object-cover opacity-55"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-stage-card via-stage-card/55 to-transparent" />
              <div className="absolute left-4 top-3 inline-flex items-center gap-1.5 rounded-full bg-neon-magenta/90 px-3 py-1 text-xs font-bold uppercase tracking-wider text-white">
                <span className="h-2 w-2 animate-pulse rounded-full bg-white" />
                {stageLabel}
              </div>
              <div className="absolute bottom-3 left-4 right-4 flex items-end justify-between gap-3">
                <div className="flex min-w-0 items-center gap-3">
                  <span className="text-4xl">{currentAvatar}</span>
                  <div className="min-w-0">
                    <h2 className="truncate font-display text-xl font-bold text-white">
                      {currentItem.singer_name}
                    </h2>
                    {currentItem.partner_name && (
                      <p className="inline-flex items-center gap-1 text-xs text-purple-200">
                        <Users className="h-3 w-3" />
                        Com: {currentItem.partner_name}
                      </p>
                    )}
                  </div>
                </div>
                <div className="shrink-0 rounded-xl bg-black/60 px-3 py-1.5 text-right backdrop-blur">
                  <p className="text-[10px] font-semibold uppercase text-zinc-400">Votos</p>
                  <p className="font-display text-lg font-bold text-amber-300">
                    {currentItem.votes_count}
                  </p>
                </div>
              </div>
            </div>

            <div className="border-t border-white/10 p-4">
              <p className="font-display text-base font-bold text-white">
                {currentItem.song_title}
              </p>
              <p className="text-sm text-zinc-400">{currentItem.song_artist}</p>
            </div>
          </div>
        ) : (
          <div className="p-6 text-center">
            <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-neon-purple/20 text-neon-purple">
              <Mic2 className="h-7 w-7" />
            </div>
            <p className="text-xs font-bold uppercase tracking-widest text-neon-cyan">
              {stageLabel}
            </p>
            <h2 className="mt-1 font-display text-xl font-bold text-white">
              {room.stage_state === 'INTERMISSION'
                ? room.intermission_message
                : 'Ninguém está cantando agora'}
            </h2>
            <p className="mt-1 text-sm text-zinc-400">
              Aproveite para garantir sua música na fila antes que lote!
            </p>
            <button
              type="button"
              onClick={onGoToRequest}
              className="mt-4 inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-neon-purple to-neon-magenta px-5 py-3 text-sm font-bold text-white shadow-neon-purple"
            >
              <Music2 className="h-4 w-4" />
              Pedir uma Música
            </button>
          </div>
        )}
      </div>

      {/* Voting Card */}
      {room.settings.voting_enabled &&
        currentItem &&
        (room.stage_state === 'PLAYING' || room.stage_state === 'RESULTS') && (
          <div className="glass-panel rounded-3xl p-5">
            <div className="mb-3 flex items-center justify-between gap-2">
              <div>
                <h3 className="font-display text-lg font-bold text-white">Dê sua Nota</h3>
                <p className="text-xs text-zinc-400">
                  1 voto por apresentação (você pode ajustar antes de encerrar)
                </p>
              </div>
              {canVote && (
                <button
                  type="button"
                  onClick={() => setMode((m) => (m === 'stars' ? 'slider' : 'stars'))}
                  className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 text-xs font-semibold text-zinc-300"
                >
                  {mode === 'stars' ? (
                    <>
                      <SlidersHorizontal className="h-3.5 w-3.5" />
                      0–10
                    </>
                  ) : (
                    <>
                      <Star className="h-3.5 w-3.5" />
                      Estrelas
                    </>
                  )}
                </button>
              )}
            </div>

            {isOwnPerformance ? (
              <div className="rounded-2xl border border-neon-purple/30 bg-neon-purple/15 p-4 text-center">
                <p className="text-sm font-semibold text-purple-100">
                  Você está no palco! O público está avaliando sua apresentação 🎤
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {mode === 'stars' ? (
                  <div className="grid grid-cols-5 gap-2">
                    {[1, 2, 3, 4, 5].map((star) => {
                      const score = star * 2;
                      const active = myVote ? Number(myVote.score) >= score - 0.5 : false;
                      return (
                        <button
                          key={star}
                          type="button"
                          disabled={submitting || !canVote}
                          onClick={() => void handleVote(score)}
                          className={`flex flex-col items-center justify-center rounded-2xl border py-3 transition active:scale-95 disabled:opacity-50 ${
                            active
                              ? 'border-amber-400/60 bg-amber-400/20 text-amber-300'
                              : 'border-white/10 bg-white/5 text-zinc-400 hover:bg-white/10'
                          }`}
                        >
                          <Star
                            className={`h-7 w-7 ${active ? 'fill-amber-400 text-amber-400' : ''}`}
                          />
                          <span className="mt-1 font-display text-xs font-bold">{score}</span>
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="flex items-center justify-center gap-2">
                      <span className="font-display text-4xl font-bold text-amber-300">
                        {sliderScore.toFixed(1)}
                      </span>
                      <span className="text-lg text-zinc-500">/10</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={10}
                      step={0.5}
                      value={sliderScore}
                      onChange={(e) => setSliderScore(Number(e.target.value))}
                      className="h-3 w-full cursor-pointer accent-amber-400"
                    />
                    <button
                      type="button"
                      disabled={submitting || !canVote}
                      onClick={() => void handleVote(sliderScore)}
                      className="w-full rounded-xl bg-amber-400 py-3 font-display text-base font-bold text-stage-bg transition hover:bg-amber-300 disabled:opacity-50"
                    >
                      {myVote ? 'Atualizar Nota' : 'Confirmar Nota'}
                    </button>
                  </div>
                )}

                {myVote && (
                  <div className="flex items-center justify-center gap-2 text-xs font-semibold text-emerald-300">
                    <CheckCircle2 className="h-4 w-4" />
                    Seu voto atual: {Number(myVote.score).toFixed(1)} / 10
                  </div>
                )}
              </div>
            )}
          </div>
        )}

      {/* Live Reactions */}
      <div className="glass-panel rounded-3xl p-5">
        <div className="mb-3 flex items-center justify-between">
          <div>
            <h3 className="font-display text-base font-bold text-white">Reações ao Vivo</h3>
            <p className="text-xs text-zinc-400">Toque para mandar emojis direto para o Telão!</p>
          </div>
          {cooldownActive && (
            <span className="text-xs font-medium text-neon-cyan">Aguarde...</span>
          )}
        </div>

        <div className="grid grid-cols-6 gap-2">
          {REACTION_EMOJIS.map((emoji) => (
            <button
              key={emoji}
              type="button"
              disabled={cooldownActive}
              onClick={() => void onSendReaction(emoji, participant.display_name)}
              className="flex h-14 items-center justify-center rounded-2xl border border-white/10 bg-white/5 text-3xl transition active:scale-90 hover:bg-white/10 disabled:opacity-45"
              aria-label={`Enviar reação ${emoji}`}
            >
              {emoji}
            </button>
          ))}
        </div>

        <div className="mt-3 h-1 overflow-hidden rounded-full bg-white/5">
          <div
            className="h-full bg-neon-cyan transition-all duration-100"
            style={{ width: `${Math.round(cooldownProgress * 100)}%` }}
          />
        </div>
      </div>
    </div>
  );
}
