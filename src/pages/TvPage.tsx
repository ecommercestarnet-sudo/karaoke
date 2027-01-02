import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import { AnimatePresence, motion } from 'framer-motion';
import { Maximize2, Mic2, Minimize2, Play, Star, Volume2 } from 'lucide-react';
import { useQueue } from '../hooks/useQueue';
import { useReactions } from '../hooks/useReactions';
import { useRoom } from '../hooks/useRoom';
import { useWakeLock } from '../hooks/useWakeLock';
import { computeRanking } from '../lib/ranking';
import { unlockAudio } from '../lib/sound';
import { karaokeService } from '../services/karaokeService';
import { ConnectionBadge } from '../components/ui/ConnectionBadge';
import { FloatingReactions } from '../components/tv/FloatingReactions';
import { TvIdleView } from '../components/tv/TvIdleView';
import { TvIntermissionView } from '../components/tv/TvIntermissionView';
import { TvRankingView } from '../components/tv/TvRankingView';
import { TvResultsView } from '../components/tv/TvResultsView';
import { TvUpNextView } from '../components/tv/TvUpNextView';
import { YouTubeStagePlayer } from '../components/tv/YouTubeStagePlayer';

export function TvPage() {
  const { roomCode } = useParams();
  const { room, participants, queue, currentItem, loading, notFound, connectionStatus } =
    useRoom(roomCode);
  const { nextItem } = useQueue(queue, currentItem);
  const { reactions } = useReactions(roomCode);

  const [audioUnlocked, setAudioUnlocked] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const blockedSkipRef = useRef<string | null>(null);
  const autoStartAttemptRef = useRef<string | null>(null);

  // Mantém a tela da TV/projetor sempre acesa enquanto o Telão estiver ativo
  useWakeLock(audioUnlocked);

  // Modo Sem DJ (Auto-Start): se o Telão estiver livre (IDLE), o áudio estiver liberado
  // e o Avanço Automático estiver ativo, chama automaticamente a primeira música que entrar na fila!
  useEffect(() => {
    if (!room || !audioUnlocked) return;
    if (room.stage_state !== 'IDLE' || !room.settings.auto_advance || !nextItem) {
      autoStartAttemptRef.current = null;
      return;
    }
    if (autoStartAttemptRef.current === nextItem.id) return;

    const timer = window.setTimeout(() => {
      autoStartAttemptRef.current = nextItem.id;
      void karaokeService.advanceStageAuto(room, 'IDLE');
    }, 1200);

    return () => window.clearTimeout(timer);
  }, [room, audioUnlocked, nextItem]);

  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const toggleFullscreen = useCallback(async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // Navegador bloqueou fullscreen programático
    }
  }, []);

  const ranking = useMemo(
    () => computeRanking(queue, participants, room?.settings.min_votes_for_ranking ?? 1),
    [queue, participants, room?.settings.min_votes_for_ranking]
  );

  const joinUrl = `${window.location.origin}/sala/${room?.code || roomCode || ''}`;

  const getSingerAvatar = useCallback(
    (participantId: string | null | undefined, singerName: string) => {
      if (participantId) {
        const p = participants.find((x) => x.id === participantId);
        if (p) return p.avatar;
      }
      const byName = participants.find(
        (x) => x.display_name.toLowerCase() === singerName.toLowerCase()
      );
      return byName?.avatar || '🎤';
    },
    [participants]
  );

  const handleUnlock = () => {
    unlockAudio();
    setAudioUnlocked(true);
  };

  const handleUpNextEnd = useCallback(() => {
    if (!room) return;
    void karaokeService.advanceStageAuto(room, 'UP_NEXT');
  }, [room]);

  const handleVideoEnded = useCallback(() => {
    if (!room) return;
    void karaokeService.advanceStageAuto(room, 'PLAYING');
  }, [room]);

  const handleResultsFinished = useCallback(() => {
    if (!room) return;
    void karaokeService.advanceStageAuto(room, 'RESULTS');
  }, [room]);

  const handleBlockedVideo = useCallback(
    (code: number) => {
      if (!room || !currentItem) return;
      if (blockedSkipRef.current === currentItem.id) return;
      blockedSkipRef.current = currentItem.id;

      void karaokeService.reportUnembeddableVideo(
        room.code,
        currentItem.youtube_video_id,
        `${currentItem.song_title} (erro ${code})`,
        currentItem.singer_name
      );

      window.setTimeout(() => {
        void karaokeService.advanceStageAuto(room, 'PLAYING');
        blockedSkipRef.current = null;
      }, 4200);
    },
    [room, currentItem]
  );

  if (loading) {
    return (
      <div className="flex h-screen w-screen items-center justify-center bg-stage-bg text-zinc-300">
        <div className="flex items-center gap-3 text-2xl font-semibold">
          <Mic2 className="h-8 w-8 animate-pulse text-neon-purple" />
          Carregando telão...
        </div>
      </div>
    );
  }

  if (notFound || !room) {
    return (
      <div className="flex h-screen w-screen flex-col items-center justify-center gap-4 bg-stage-bg p-6 text-center">
        <h1 className="font-display text-4xl font-bold text-white">Sala não encontrada</h1>
        <p className="text-zinc-400">Verifique o código {roomCode?.toUpperCase()} e tente novamente.</p>
        <Link
          to="/"
          className="rounded-xl bg-neon-purple px-6 py-3 font-semibold text-white hover:bg-purple-500"
        >
          Voltar ao Início
        </Link>
      </div>
    );
  }

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-stage-bg bg-stage-radial text-white">
      {/* Discreet connection badge + Fullscreen toggle */}
      {room.stage_state !== 'PLAYING' && (
        <div className="fixed right-5 top-5 z-40 flex items-center gap-2">
          <ConnectionBadge status={connectionStatus} />
          <button
            type="button"
            onClick={() => void toggleFullscreen()}
            className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-stage-card/85 px-3 py-1.5 text-xs font-semibold text-zinc-200 backdrop-blur-md transition hover:border-neon-cyan/50 hover:text-white"
            title={isFullscreen ? 'Sair da tela cheia' : 'Tela cheia'}
            aria-label={isFullscreen ? 'Sair da tela cheia' : 'Tela cheia'}
          >
            {isFullscreen ? (
              <Minimize2 className="h-3.5 w-3.5" />
            ) : (
              <Maximize2 className="h-3.5 w-3.5" />
            )}
            <span className="hidden sm:inline">{isFullscreen ? 'Sair' : 'Tela Cheia'}</span>
          </button>
        </div>
      )}

      {/* Initial audio unlock overlay (browser autoplay policy) */}
      {!audioUnlocked && (
        <div className="fixed inset-0 z-[70] flex flex-col items-center justify-center bg-stage-bg/95 p-8 text-center backdrop-blur-md">
          <div className="mb-6 flex h-24 w-24 items-center justify-center rounded-3xl bg-gradient-to-br from-neon-purple via-neon-magenta to-neon-cyan shadow-neon-purple">
            <Volume2 className="h-12 w-12 text-white" />
          </div>
          <h1 className="font-display text-4xl font-bold text-white sm:text-5xl">
            {room.name}
          </h1>
          <p className="mt-3 max-w-xl text-lg text-zinc-300">
            Clique no botão abaixo para liberar o áudio automático do YouTube e os efeitos sonoros
            do palco neste navegador.
          </p>
          <button
            type="button"
            onClick={handleUnlock}
            className="mt-8 inline-flex items-center gap-3 rounded-2xl bg-gradient-to-r from-neon-purple via-neon-magenta to-neon-cyan px-10 py-5 font-display text-2xl font-bold text-white shadow-neon-purple transition hover:scale-105"
          >
            <Play className="h-7 w-7 fill-white" />
            Ativar Telão com Áudio
          </button>
          <p className="mt-4 text-sm text-zinc-500">Sala {room.code}</p>
        </div>
      )}

      {/* Stage State Machine */}
      <AnimatePresence mode="wait">
        {room.stage_state === 'PLAYING' && currentItem ? (
          <motion.div
            key="PLAYING"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="relative flex h-full w-full flex-col bg-black"
          >
            {/* Unobstructed official YouTube IFrame Player */}
            <div className="min-h-0 flex-1">
              <YouTubeStagePlayer
                videoId={currentItem.youtube_video_id}
                playerCommand={room.player_command}
                audioUnlocked={audioUnlocked}
                onEnded={handleVideoEnded}
                onBlockedError={handleBlockedVideo}
              />
            </div>

            {/* Translucent bottom stage bar (kept outside iframe so player controls stay accessible) */}
            <div className="flex items-center justify-between gap-4 border-t border-white/10 bg-stage-bg/95 px-6 py-3 backdrop-blur-md">
              <div className="flex min-w-0 items-center gap-3.5">
                <span className="text-4xl">
                  {getSingerAvatar(currentItem.participant_id, currentItem.singer_name)}
                </span>
                <div className="min-w-0">
                  <p className="truncate font-display text-2xl font-bold text-white">
                    {currentItem.singer_name}
                    {currentItem.partner_name ? ` & ${currentItem.partner_name}` : ''}
                  </p>
                  <p className="truncate text-sm text-zinc-300">
                    {currentItem.song_title} — {currentItem.song_artist}
                  </p>
                </div>
              </div>

              <div className="hidden items-center gap-6 lg:flex">
                {room.settings.voting_enabled && (
                  <div className="flex items-center gap-2 rounded-2xl border border-amber-400/30 bg-amber-400/10 px-4 py-2">
                    <Star className="h-5 w-5 fill-amber-400 text-amber-400" />
                    <span className="font-display text-xl font-bold text-white">
                      {currentItem.votes_count} voto(s)
                    </span>
                  </div>
                )}
                {nextItem && (
                  <div className="text-right">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-neon-cyan">
                      A seguir
                    </p>
                    <p className="max-w-[260px] truncate font-display text-lg font-bold text-white">
                      {nextItem.singer_name} — {nextItem.song_title}
                    </p>
                  </div>
                )}
              </div>

              <div className="flex shrink-0 items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => void toggleFullscreen()}
                  className="flex h-11 w-11 items-center justify-center rounded-xl border border-white/15 bg-white/5 text-zinc-200 transition hover:border-neon-cyan/50 hover:bg-white/10 hover:text-white"
                  title={isFullscreen ? 'Sair da tela cheia' : 'Tela cheia'}
                  aria-label={isFullscreen ? 'Sair da tela cheia' : 'Tela cheia'}
                >
                  {isFullscreen ? (
                    <Minimize2 className="h-5 w-5" />
                  ) : (
                    <Maximize2 className="h-5 w-5" />
                  )}
                </button>
                {room.settings.show_qr_on_tv && (
                  <div className="flex shrink-0 items-center gap-3 rounded-2xl bg-white p-1.5 pr-3 text-stage-bg">
                    <QRCodeSVG value={joinUrl} size={56} level="M" includeMargin={false} />
                    <div className="text-left leading-tight">
                      <p className="text-[10px] font-bold uppercase text-zinc-600">Peça e vote</p>
                      <p className="font-display text-sm font-black tracking-wide">{room.code}</p>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </motion.div>
        ) : room.stage_state === 'UP_NEXT' && currentItem ? (
          <motion.div
            key={`UP_NEXT-${currentItem.id}`}
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -16 }}
            className="h-full w-full"
          >
            <TvUpNextView
              item={currentItem}
              avatar={getSingerAvatar(currentItem.participant_id, currentItem.singer_name)}
              durationSeconds={room.settings.up_next_seconds || 12}
              onCountdownEnd={handleUpNextEnd}
            />
          </motion.div>
        ) : room.stage_state === 'RESULTS' && currentItem ? (
          <motion.div
            key={`RESULTS-${currentItem.id}`}
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            className="h-full w-full"
          >
            <TvResultsView
              item={currentItem}
              avatar={getSingerAvatar(currentItem.participant_id, currentItem.singer_name)}
              durationSeconds={room.settings.results_seconds || 10}
              autoAdvance={room.settings.auto_advance}
              onFinished={handleResultsFinished}
            />
          </motion.div>
        ) : room.stage_state === 'INTERMISSION' ? (
          <motion.div
            key="INTERMISSION"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="h-full w-full"
          >
            <TvIntermissionView room={room} joinUrl={joinUrl} ranking={ranking} />
          </motion.div>
        ) : room.stage_state === 'RANKING' ? (
          <motion.div
            key="RANKING"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="h-full w-full"
          >
            <TvRankingView ranking={ranking} />
          </motion.div>
        ) : (
          <motion.div
            key="IDLE"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="h-full w-full"
          >
            <TvIdleView room={room} joinUrl={joinUrl} ranking={ranking} />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Live reactions rain via Supabase Broadcast / BroadcastChannel */}
      <FloatingReactions reactions={reactions} />
    </div>
  );
}
