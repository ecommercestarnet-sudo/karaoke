import { useEffect, useRef } from 'react';
import { BellRing, Clock, Trash2, Users } from 'lucide-react';
import { estimateQueueEndTime } from '../../lib/fairQueue';
import { karaokeService } from '../../services/karaokeService';
import { useToast } from '../../hooks/useToast';
import type { Participant, QueueItem, Room } from '../../types/karaoke';

interface QueueTabProps {
  room: Room;
  participant: Participant;
  participants: Participant[];
  queued: QueueItem[];
  pendingApproval: QueueItem[];
  currentItem: QueueItem | null;
  getWaitMinutes: (itemId: string) => number;
}

export function QueueTab({
  room,
  participant,
  participants,
  queued,
  pendingApproval,
  currentItem,
  getWaitMinutes,
}: QueueTabProps) {
  const { showToast } = useToast();
  const vibratedRef = useRef<string>('');

  const isBeingCalled =
    currentItem?.participant_id === participant.id && room.stage_state === 'UP_NEXT';
  const myNextItem = queued.find((q) => q.participant_id === participant.id);
  const amINext = Boolean(myNextItem && queued[0]?.id === myNextItem.id);

  // Vibração + alerta visual quando for o próximo ou chamado ao palco
  useEffect(() => {
    const key = isBeingCalled
      ? `calling:${currentItem?.id}`
      : amINext
        ? `next:${myNextItem?.id}`
        : '';
    if (key && vibratedRef.current !== key) {
      vibratedRef.current = key;
      try {
        navigator.vibrate?.([200, 100, 200, 100, 400]);
      } catch {
        // Dispositivo sem suporte a vibração
      }
    }
  }, [isBeingCalled, amINext, currentItem?.id, myNextItem?.id]);

  const handleCancel = async (item: QueueItem) => {
    try {
      await karaokeService.cancelOwnRequest(room.code, item.id, participant.id);
      showToast('Pedido removido da fila.', 'info');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erro ao cancelar.', 'error');
    }
  };

  const myPending = pendingApproval.filter((p) => p.participant_id === participant.id);

  const getAvatar = (item: QueueItem) =>
    participants.find((p) => p.id === item.participant_id)?.avatar || '🎤';

  return (
    <div className="space-y-4">
      {/* Urgent turn alert */}
      {isBeingCalled && (
        <div className="animate-pulse rounded-3xl border-2 border-neon-magenta bg-neon-magenta/20 p-5 text-center shadow-neon-magenta">
          <BellRing className="mx-auto mb-2 h-8 w-8 text-pink-200" />
          <h3 className="font-display text-xl font-bold text-white">É A SUA VEZ!</h3>
          <p className="mt-1 text-sm text-pink-100">
            Pegue o microfone! Sua música já está sendo chamada no Telão.
          </p>
        </div>
      )}

      {!isBeingCalled && amINext && (
        <div className="rounded-3xl border border-neon-cyan/50 bg-neon-cyan/15 p-4 text-center shadow-neon-cyan">
          <p className="font-display text-base font-bold text-cyan-100">
            🎤 Prepare-se! Você é o PRÓXIMO da fila!
          </p>
          <p className="text-xs text-cyan-200/80">
            Aproxime-se do palco com antecedência.
          </p>
        </div>
      )}

      {/* Pending approval own items */}
      {myPending.length > 0 && (
        <div className="glass-panel rounded-2xl p-4">
          <p className="mb-2 text-xs font-bold uppercase tracking-wider text-amber-300">
            Aguardando aprovação do KJ
          </p>
          <div className="space-y-2">
            {myPending.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold text-white">{item.song_title}</p>
                  <p className="truncate text-xs text-amber-200">{item.song_artist}</p>
                </div>
                <button
                  type="button"
                  onClick={() => void handleCancel(item)}
                  className="rounded-lg p-2 text-rose-300 hover:bg-rose-500/20"
                  aria-label="Cancelar pedido"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Info header */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-1">
        <div>
          <h2 className="font-display text-lg font-bold text-white">
            Fila da Noite ({queued.length})
          </h2>
          {queued.length > 0 && (
            <p className="text-[11px] text-zinc-400">
              Previsão de término:{' '}
              <strong className="text-neon-cyan">
                ~{estimateQueueEndTime(queued, currentItem).endTimeLabel}
              </strong>{' '}
              ({estimateQueueEndTime(queued, currentItem).totalMinutes} min)
            </p>
          )}
        </div>
        {room.settings.fair_queue && (
          <span className="rounded-full border border-neon-purple/40 bg-neon-purple/15 px-2.5 py-0.5 text-[11px] font-semibold text-purple-200">
            Fila Justa Ativa
          </span>
        )}
      </div>

      {queued.length === 0 ? (
        <div className="glass-panel rounded-3xl p-8 text-center">
          <p className="text-base font-semibold text-white">A fila está vazia!</p>
          <p className="mt-1 text-sm text-zinc-400">
            Vá na aba <strong>Pedir</strong> para escolher a próxima música.
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {queued.map((item, idx) => {
            const isMine = item.participant_id === participant.id;
            const waitMin = getWaitMinutes(item.id);
            return (
              <div
                key={item.id}
                className={`flex items-center gap-3 rounded-2xl border p-3 ${
                  isMine
                    ? 'border-neon-purple/60 bg-neon-purple/15 shadow-neon-purple'
                    : 'border-white/10 bg-stage-card/85'
                }`}
              >
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/5 font-display text-lg font-bold text-zinc-200">
                  #{idx + 1}
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className="text-base">{getAvatar(item)}</span>
                    <p className="truncate font-display text-sm font-bold text-white">
                      {item.singer_name}
                      {isMine && (
                        <span className="ml-1.5 rounded bg-neon-purple/40 px-1.5 py-0.5 text-[10px] font-bold text-white">
                          VOCÊ
                        </span>
                      )}
                    </p>
                  </div>
                  {item.partner_name && (
                    <p className="inline-flex items-center gap-1 text-[11px] text-purple-200">
                      <Users className="h-3 w-3" />
                      Com: {item.partner_name}
                    </p>
                  )}
                  <p className="truncate text-xs text-zinc-300">{item.song_title}</p>
                  <div className="mt-1 flex items-center gap-3 text-[11px] text-zinc-400">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3 w-3 text-neon-cyan" />~{waitMin} min
                    </span>
                    <span>Rodada {item.round_number + 1}</span>
                  </div>
                </div>

                {isMine && (
                  <button
                    type="button"
                    onClick={() => void handleCancel(item)}
                    className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-2.5 text-rose-300 hover:bg-rose-500/20"
                    title="Cancelar meu pedido"
                    aria-label="Cancelar meu pedido"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
