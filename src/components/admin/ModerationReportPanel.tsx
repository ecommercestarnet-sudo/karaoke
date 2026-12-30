import { useState } from 'react';
import {
  Ban,
  Download,
  Power,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Trash2,
  Users,
} from 'lucide-react';
import { buildNightReport, exportNightReportCsv } from '../../lib/csvExport';
import { karaokeService } from '../../services/karaokeService';
import { useToast } from '../../hooks/useToast';
import { Modal } from '../ui/Modal';
import type { Participant, QueueItem, Room } from '../../types/karaoke';

interface ModerationReportPanelProps {
  room: Room;
  pin: string;
  participants: Participant[];
  queue: QueueItem[];
}

export function ModerationReportPanel({
  room,
  pin,
  participants,
  queue,
}: ModerationReportPanelProps) {
  const { showToast } = useToast();
  const [confirmAction, setConfirmAction] = useState<
    null | 'clear_queue' | 'reset_ranking' | 'new_night' | 'close_event'
  >(null);

  const report = buildNightReport(queue);

  const handleToggleBan = async (p: Participant) => {
    try {
      await karaokeService.hostToggleBan(room, pin, p.id, !p.is_banned);
      showToast(
        !p.is_banned
          ? `${p.display_name} foi banido(a) e seus pedidos pendentes foram removidos.`
          : `${p.display_name} foi desbloqueado(a).`,
        'info'
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erro ao moderar.', 'error');
    }
  };

  const handleConfirmMaintenance = async () => {
    if (!confirmAction) return;
    try {
      await karaokeService.hostMaintenance(room, pin, confirmAction);
      const msgs = {
        clear_queue: 'Fila limpa com sucesso.',
        reset_ranking: 'Ranking e votos zerados.',
        new_night: 'Nova noite iniciada! Novo PIN gerado.',
        close_event: 'Evento encerrado.',
      };
      showToast(msgs[confirmAction], 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erro na manutenção.', 'error');
    } finally {
      setConfirmAction(null);
    }
  };

  const confirmLabels = {
    clear_queue: {
      title: 'Limpar Fila?',
      desc: 'Todos os pedidos aguardando na fila serão apagados. O ranking será mantido.',
    },
    reset_ranking: {
      title: 'Zerar Ranking?',
      desc: 'Todos os votos e notas médias da noite serão removidos.',
    },
    new_night: {
      title: 'Iniciar Nova Noite?',
      desc: 'Limpa fila e votos, preserva o catálogo e playlists, e rotaciona o PIN da sala.',
    },
    close_event: {
      title: 'Encerrar Evento?',
      desc: 'A sala será marcada como encerrada para o público. Você pode reabrir via Nova Noite.',
    },
  };

  return (
    <div className="space-y-5">
      {/* Night Report */}
      <div className="glass-panel rounded-3xl p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-bold text-white">Relatório da Noite</h2>
            <p className="text-xs text-zinc-400">
              Estatísticas em tempo real para acompanhar o movimento da casa.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              exportNightReportCsv(room, queue);
              showToast('Relatório CSV exportado!', 'success');
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-neon-cyan px-4 py-2 text-xs font-bold text-stage-bg hover:bg-cyan-300"
          >
            <Download className="h-4 w-4" />
            Exportar CSV
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            { label: 'Músicas Cantadas', value: report.totalSung },
            { label: 'Cantores Únicos', value: report.uniqueSingers },
            { label: 'Total de Votos', value: report.totalVotes },
            { label: 'Espera Média', value: `${report.averageWaitMinutes} min` },
          ].map((stat) => (
            <div
              key={stat.label}
              className="rounded-2xl border border-white/10 bg-stage-bg/70 p-4 text-center"
            >
              <p className="font-display text-2xl font-bold text-white">{stat.value}</p>
              <p className="text-xs text-zinc-400">{stat.label}</p>
            </div>
          ))}
        </div>

        {report.topSongs.length > 0 && (
          <div className="mt-4">
            <p className="mb-2 text-xs font-bold uppercase tracking-wider text-zinc-400">
              Mais pedidas da noite
            </p>
            <div className="space-y-1.5">
              {report.topSongs.map((s, idx) => (
                <div
                  key={`${s.title}-${idx}`}
                  className="flex items-center justify-between rounded-xl bg-white/[0.04] px-3.5 py-2 text-xs"
                >
                  <span className="font-semibold text-white">
                    {idx + 1}. {s.title} — <span className="text-zinc-400">{s.artist}</span>
                  </span>
                  <span className="font-bold text-neon-cyan">{s.count}x</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Participants Moderation */}
      <div className="glass-panel rounded-3xl p-5">
        <h3 className="mb-3 flex items-center gap-2 font-display text-lg font-bold text-white">
          <Users className="h-5 w-5 text-neon-purple" />
          Participantes ({participants.length})
        </h3>

        {participants.length === 0 ? (
          <p className="py-4 text-sm text-zinc-400">Nenhum participante entrou ainda.</p>
        ) : (
          <div className="grid gap-2 sm:grid-cols-2">
            {participants.map((p) => (
              <div
                key={p.id}
                className={`flex items-center justify-between gap-2 rounded-2xl border p-3 ${
                  p.is_banned
                    ? 'border-rose-500/40 bg-rose-500/10'
                    : 'border-white/10 bg-stage-bg/70'
                }`}
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className="text-2xl">{p.avatar}</span>
                  <div className="min-w-0">
                    <p className="truncate font-display text-sm font-bold text-white">
                      {p.display_name}
                    </p>
                    <p className="text-[11px] text-zinc-400">
                      {p.table_label || 'Sem mesa'} {p.is_banned ? '• BANIDO' : ''}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void handleToggleBan(p)}
                  className={`inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-bold ${
                    p.is_banned
                      ? 'bg-emerald-500/20 text-emerald-200 hover:bg-emerald-500/30'
                      : 'bg-rose-500/15 text-rose-200 hover:bg-rose-500/25'
                  }`}
                >
                  {p.is_banned ? (
                    <>
                      <ShieldCheck className="h-3.5 w-3.5" />
                      Desbanir
                    </>
                  ) : (
                    <>
                      <Ban className="h-3.5 w-3.5" />
                      Banir
                    </>
                  )}
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Maintenance Zone */}
      <div className="glass-panel rounded-3xl border-rose-500/20 p-5">
        <h3 className="mb-3 font-display text-lg font-bold text-white">Manutenção da Sala</h3>
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          <button
            type="button"
            onClick={() => setConfirmAction('clear_queue')}
            className="flex flex-col items-center gap-1.5 rounded-2xl border border-white/10 bg-white/5 p-3.5 text-xs font-bold text-zinc-200 hover:bg-white/10"
          >
            <Trash2 className="h-4 w-4 text-amber-400" />
            Limpar Fila
          </button>
          <button
            type="button"
            onClick={() => setConfirmAction('reset_ranking')}
            className="flex flex-col items-center gap-1.5 rounded-2xl border border-white/10 bg-white/5 p-3.5 text-xs font-bold text-zinc-200 hover:bg-white/10"
          >
            <RotateCcw className="h-4 w-4 text-neon-cyan" />
            Zerar Ranking
          </button>
          <button
            type="button"
            onClick={() => setConfirmAction('new_night')}
            className="flex flex-col items-center gap-1.5 rounded-2xl border border-neon-purple/40 bg-neon-purple/15 p-3.5 text-xs font-bold text-purple-100 hover:bg-neon-purple/25"
          >
            <Sparkles className="h-4 w-4" />
            Nova Noite
          </button>
          <button
            type="button"
            onClick={() => setConfirmAction('close_event')}
            className="flex flex-col items-center gap-1.5 rounded-2xl border border-rose-500/40 bg-rose-500/15 p-3.5 text-xs font-bold text-rose-200 hover:bg-rose-500/25"
          >
            <Power className="h-4 w-4" />
            Encerrar Evento
          </button>
        </div>
      </div>

      <Modal
        open={Boolean(confirmAction)}
        onClose={() => setConfirmAction(null)}
        title={confirmAction ? confirmLabels[confirmAction].title : ''}
      >
        {confirmAction && (
          <div className="space-y-4">
            <p className="text-sm text-zinc-300">{confirmLabels[confirmAction].desc}</p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmAction(null)}
                className="rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-sm font-semibold text-zinc-200"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmMaintenance()}
                className="rounded-xl bg-rose-500 px-4 py-2 text-sm font-bold text-white hover:bg-rose-600"
              >
                Confirmar
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
