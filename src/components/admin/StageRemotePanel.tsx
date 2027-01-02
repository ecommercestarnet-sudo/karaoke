import { useState } from 'react';
import {
  AlertTriangle,
  Coffee,
  FastForward,
  Pause,
  Play,
  QrCode,
  RotateCcw,
  SkipForward,
  Sparkles,
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { karaokeService } from '../../services/karaokeService';
import { demoStore } from '../../lib/demoStore';
import { useToast } from '../../hooks/useToast';
import type { BlockedVideoAlert, QueueItem, Room } from '../../types/karaoke';

interface StageRemotePanelProps {
  room: Room;
  pin: string;
  currentItem: QueueItem | null;
  blockedAlerts: BlockedVideoAlert[];
  isDemo: boolean;
}

export function StageRemotePanel({
  room,
  pin,
  currentItem,
  blockedAlerts,
  isDemo,
}: StageRemotePanelProps) {
  const { showToast } = useToast();
  const [volume, setVolume] = useState(90);
  const [muted, setMuted] = useState(false);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [intermissionText, setIntermissionText] = useState(room.intermission_message);

  const runStageAction = async (
    action: string,
    payload: Record<string, unknown> = {},
    toastMsg?: string
  ) => {
    try {
      await karaokeService.hostControlStage(room, pin, action, payload);
      if (toastMsg) showToast(toastMsg, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erro no controle do telão.', 'error');
    }
  };

  const toggleSetting = async (key: 'show_qr_on_tv' | 'requests_paused', value: boolean) => {
    try {
      await karaokeService.hostUpdateSettings(room, pin, { [key]: value });
      showToast(
        key === 'requests_paused'
          ? value
            ? 'Novos pedidos pausados.'
            : 'Novos pedidos reabertos!'
          : value
            ? 'QR Code visível no telão.'
            : 'QR Code oculto durante o vídeo.',
        'info'
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erro ao atualizar.', 'error');
    }
  };

  const handleVolumeChange = (val: number) => {
    setVolume(val);
    setMuted(val === 0);
    void karaokeService.hostControlStage(room, pin, 'player_command', {
      action: 'volume',
      value: val,
    });
  };

  const handleToggleMute = () => {
    const next = !muted;
    setMuted(next);
    void karaokeService.hostControlStage(room, pin, 'player_command', {
      action: next ? 'mute' : 'unmute',
    });
  };

  return (
    <div className="space-y-4">
      {/* Blocked video alert (YouTube error 101 / 150) */}
      {blockedAlerts.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-500/40 bg-amber-500/15 p-4 text-sm text-amber-100">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" />
            <div>
              <p className="font-bold">Vídeo bloqueado detectado no Telão (erro 101/150)</p>
              <p className="text-xs text-amber-200/85">
                {blockedAlerts[0].title} ({blockedAlerts[0].singerName}) — marcado como não
                incorporável no catálogo.
              </p>
            </div>
          </div>
          {isDemo && (
            <button
              type="button"
              onClick={() => demoStore.clearBlockedAlerts(room.code)}
              className="rounded-lg bg-amber-500/20 px-3 py-1.5 text-xs font-semibold hover:bg-amber-500/30"
            >
              Dispensar
            </button>
          )}
        </div>
      )}

      {/* Now Playing summary */}
      <div className="glass-panel rounded-3xl p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-neon-purple/20 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-purple-200">
              Estado do Telão: {room.stage_state}
            </span>
            <h2 className="mt-2 font-display text-xl font-bold text-white">
              {currentItem && room.stage_state !== 'IDLE'
                ? `${currentItem.singer_name} — ${currentItem.song_title}`
                : 'Nenhum cantor no palco agora'}
            </h2>
            {currentItem && room.stage_state !== 'IDLE' && (
              <p className="text-sm text-zinc-400">
                {currentItem.song_artist} • {currentItem.votes_count} voto(s) recebidos
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={() =>
              void toggleSetting('requests_paused', !room.settings.requests_paused)
            }
            className={`rounded-xl border px-3.5 py-2 text-xs font-bold transition ${
              room.settings.requests_paused
                ? 'border-amber-400/60 bg-amber-400/20 text-amber-200'
                : 'border-white/15 bg-white/5 text-zinc-200 hover:bg-white/10'
            }`}
          >
            {room.settings.requests_paused ? '⏸ Pedidos Pausados' : 'Pausar Novos Pedidos'}
          </button>
        </div>

        {/* Big remote buttons */}
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
          <button
            type="button"
            onClick={() =>
              void runStageAction('player_command', { action: 'play' }, 'Reproduzindo no telão')
            }
            className="flex flex-col items-center justify-center gap-1.5 rounded-2xl border border-emerald-500/30 bg-emerald-500/15 py-4 text-xs font-bold text-emerald-200 transition hover:bg-emerald-500/25 active:scale-95"
          >
            <Play className="h-5 w-5" />
            Play
          </button>

          <button
            type="button"
            onClick={() =>
              void runStageAction('player_command', { action: 'pause' }, 'Pausado no telão')
            }
            className="flex flex-col items-center justify-center gap-1.5 rounded-2xl border border-white/15 bg-white/5 py-4 text-xs font-bold text-zinc-200 transition hover:bg-white/10 active:scale-95"
          >
            <Pause className="h-5 w-5" />
            Pause
          </button>

          <button
            type="button"
            onClick={() =>
              void runStageAction(
                'player_command',
                { action: 'restart' },
                'Música reiniciada'
              )
            }
            className="flex flex-col items-center justify-center gap-1.5 rounded-2xl border border-white/15 bg-white/5 py-4 text-xs font-bold text-zinc-200 transition hover:bg-white/10 active:scale-95"
          >
            <RotateCcw className="h-5 w-5" />
            Reiniciar
          </button>

          <button
            type="button"
            onClick={() => void runStageAction('call_next', {}, 'Chamando próximo da fila!')}
            className="flex flex-col items-center justify-center gap-1.5 rounded-2xl bg-gradient-to-br from-neon-purple to-neon-magenta py-4 text-xs font-bold text-white shadow-neon-purple transition hover:brightness-110 active:scale-95"
          >
            <FastForward className="h-5 w-5" />
            Chamar Próximo
          </button>

          <button
            type="button"
            onClick={() => void runStageAction('skip_current', {}, 'Apresentação pulada')}
            className="flex flex-col items-center justify-center gap-1.5 rounded-2xl border border-amber-500/35 bg-amber-500/15 py-4 text-xs font-bold text-amber-200 transition hover:bg-amber-500/25 active:scale-95"
          >
            <SkipForward className="h-5 w-5" />
            Pular Atual
          </button>

          <button
            type="button"
            onClick={() => void runStageAction('finish_and_score', {}, 'Exibindo nota no telão!')}
            className="flex flex-col items-center justify-center gap-1.5 rounded-2xl border border-neon-cyan/40 bg-neon-cyan/15 py-4 text-xs font-bold text-cyan-100 transition hover:bg-neon-cyan/25 active:scale-95"
          >
            <Sparkles className="h-5 w-5" />
            Mostrar Nota
          </button>
        </div>

        {/* Extra stage controls */}
        <div className="mt-4 grid gap-3 lg:grid-cols-12">
          <div className="flex flex-wrap items-center gap-2 lg:col-span-6">
            <button
              type="button"
              onClick={() =>
                void runStageAction(
                  'set_state',
                  { stage_state: 'RANKING' },
                  'Pódio exibido no telão!'
                )
              }
              className="inline-flex items-center gap-1.5 rounded-xl border border-amber-400/35 bg-amber-400/10 px-3.5 py-2.5 text-xs font-bold text-amber-200 hover:bg-amber-400/20"
            >
              <Trophy className="h-4 w-4" />
              Ranking no Telão
            </button>

            <button
              type="button"
              onClick={() =>
                void runStageAction('set_state', { stage_state: 'IDLE' }, 'Tela de espera ativa')
              }
              className="rounded-xl border border-white/15 bg-white/5 px-3.5 py-2.5 text-xs font-bold text-zinc-200 hover:bg-white/10"
            >
              Tela de Espera
            </button>

            <button
              type="button"
              onClick={() => void toggleSetting('show_qr_on_tv', !room.settings.show_qr_on_tv)}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2.5 text-xs font-bold ${
                room.settings.show_qr_on_tv
                  ? 'border-neon-cyan/40 bg-neon-cyan/15 text-cyan-100'
                  : 'border-white/10 bg-white/5 text-zinc-400'
              }`}
            >
              <QrCode className="h-4 w-4" />
              QR no Telão: {room.settings.show_qr_on_tv ? 'ON' : 'OFF'}
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-3 rounded-xl border border-white/10 bg-stage-bg/70 px-3.5 py-2 lg:col-span-6">
            <button
              type="button"
              onClick={handleToggleMute}
              className="text-zinc-300 hover:text-white"
              aria-label="Alternar mudo"
            >
              {muted ? <VolumeX className="h-5 w-5 text-rose-400" /> : <Volume2 className="h-5 w-5" />}
            </button>
            <input
              type="range"
              min={0}
              max={100}
              value={muted ? 0 : volume}
              onChange={(e) => handleVolumeChange(Number(e.target.value))}
              className="h-2 min-w-[80px] flex-1 cursor-pointer accent-cyan-400"
            />
            <span className="w-9 text-right font-display text-xs font-bold text-zinc-300">
              {muted ? 0 : volume}%
            </span>
            <div className="flex items-center gap-1 border-l border-white/10 pl-2.5">
              {[0.75, 1, 1.25].map((rate) => (
                <button
                  key={rate}
                  type="button"
                  onClick={() => {
                    setPlaybackRate(rate);
                    void runStageAction(
                      'player_command',
                      { action: 'rate', value: rate },
                      `Velocidade: ${rate}x`
                    );
                  }}
                  className={`rounded-lg px-2 py-1 font-display text-[11px] font-bold transition ${
                    playbackRate === rate
                      ? 'bg-neon-purple text-white'
                      : 'bg-white/5 text-zinc-400 hover:bg-white/10 hover:text-white'
                  }`}
                  title={`Velocidade ${rate}x`}
                >
                  {rate}x
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Intermission message */}
        <div className="mt-4 flex flex-col gap-2 sm:flex-row">
          <input
            value={intermissionText}
            onChange={(e) => setIntermissionText(e.target.value)}
            placeholder="Mensagem de intervalo (ex.: Voltamos em 5 minutos!)"
            className="flex-1 rounded-xl border border-white/10 bg-stage-bg px-3.5 py-2.5 text-sm text-white focus:border-amber-400 focus:outline-none"
          />
          <button
            type="button"
            onClick={() =>
              void runStageAction(
                'set_state',
                { stage_state: 'INTERMISSION', intermission_message: intermissionText },
                'Modo intervalo ativado no telão!'
              )
            }
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl border border-amber-500/40 bg-amber-500/20 px-4 py-2.5 text-sm font-bold text-amber-200 hover:bg-amber-500/30"
          >
            <Coffee className="h-4 w-4" />
            Ativar Intervalo
          </button>
        </div>
      </div>
    </div>
  );
}
