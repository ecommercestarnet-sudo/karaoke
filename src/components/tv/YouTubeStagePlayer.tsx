import { useEffect, useRef, useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import type { PlayerCommand } from '../../types/karaoke';

interface YouTubeStagePlayerProps {
  videoId: string;
  playerCommand: PlayerCommand;
  audioUnlocked: boolean;
  onEnded: () => void;
  onBlockedError: (code: number) => void;
}

let ytApiPromise: Promise<void> | null = null;

function loadYouTubeIframeApi(): Promise<void> {
  if (typeof window === 'undefined') return Promise.resolve();
  if (window.YT && window.YT.Player) return Promise.resolve();
  if (ytApiPromise) return ytApiPromise;

  ytApiPromise = new Promise<void>((resolve) => {
    const existingScript = document.querySelector(
      'script[src="https://www.youtube.com/iframe_api"]'
    );
    const prevCallback = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      prevCallback?.();
      resolve();
    };
    if (!existingScript) {
      const tag = document.createElement('script');
      tag.src = 'https://www.youtube.com/iframe_api';
      tag.async = true;
      document.head.appendChild(tag);
    }
  });

  return ytApiPromise;
}

export function YouTubeStagePlayer({
  videoId,
  playerCommand,
  audioUnlocked,
  onEnded,
  onBlockedError,
}: YouTubeStagePlayerProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const playerRef = useRef<YT.Player | null>(null);
  const lastCmdTsRef = useRef<number>(0);
  const loadedVideoRef = useRef<string>('');
  const [blockedCode, setBlockedCode] = useState<number | null>(null);

  const onEndedRef = useRef(onEnded);
  onEndedRef.current = onEnded;
  const onBlockedRef = useRef(onBlockedError);
  onBlockedRef.current = onBlockedError;

  useEffect(() => {
    let mounted = true;
    setBlockedCode(null);

    loadYouTubeIframeApi().then(() => {
      if (!mounted || !containerRef.current || !window.YT) return;

      if (playerRef.current) {
        if (loadedVideoRef.current !== videoId) {
          loadedVideoRef.current = videoId;
          playerRef.current.loadVideoById(videoId, 0);
        }
        return;
      }

      loadedVideoRef.current = videoId;
      playerRef.current = new window.YT.Player(containerRef.current, {
        width: '100%',
        height: '100%',
        videoId,
        playerVars: {
          autoplay: 1,
          controls: 1,
          rel: 0,
          modestbranding: 1,
          playsinline: 1,
          iv_load_policy: 3,
          fs: 1,
          origin: window.location.origin,
        },
        events: {
          onReady: (ev) => {
            if (!audioUnlocked) {
              ev.target.mute();
            } else {
              ev.target.unMute();
              ev.target.setVolume(90);
            }
            ev.target.playVideo();
          },
          onStateChange: (ev) => {
            if (ev.data === window.YT?.PlayerState.ENDED) {
              onEndedRef.current();
            }
          },
          onError: (ev) => {
            const code = Number(ev.data);
            if (code === 100 || code === 101 || code === 150 || code === 5 || code === 2) {
              setBlockedCode(code);
              onBlockedRef.current(code);
            }
          },
        },
      });
    });

    return () => {
      mounted = false;
    };
  }, [videoId, audioUnlocked]);

  useEffect(() => {
    return () => {
      try {
        playerRef.current?.destroy();
      } catch {
        // Ignora erro de teardown
      }
      playerRef.current = null;
    };
  }, []);

  // Executa comandos remotos do KJ sem recriar o player
  useEffect(() => {
    const player = playerRef.current;
    if (!player || !playerCommand || !playerCommand.timestamp) return;
    if (playerCommand.timestamp <= lastCmdTsRef.current) return;
    lastCmdTsRef.current = playerCommand.timestamp;

    try {
      switch (playerCommand.action) {
        case 'play':
          player.playVideo();
          break;
        case 'pause':
          player.pauseVideo();
          break;
        case 'restart':
          player.seekTo(0, true);
          player.playVideo();
          break;
        case 'mute':
          player.mute();
          break;
        case 'unmute':
          player.unMute();
          break;
        case 'volume':
          if (typeof playerCommand.value === 'number') {
            player.unMute();
            player.setVolume(Math.min(100, Math.max(0, playerCommand.value)));
          }
          break;
        case 'seek':
          if (typeof playerCommand.value === 'number') {
            player.seekTo(Math.max(0, playerCommand.value), true);
          }
          break;
        case 'rate':
          if (typeof playerCommand.value === 'number') {
            player.setPlaybackRate(playerCommand.value);
          }
          break;
      }
    } catch {
      // Player ainda inicializando
    }
  }, [playerCommand]);

  return (
    <div className="relative h-full w-full bg-black">
      <div ref={containerRef} className="h-full w-full" />

      {blockedCode !== null && (
        <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-stage-bg/95 p-8 text-center">
          <div className="mb-4 flex h-20 w-20 items-center justify-center rounded-full bg-amber-500/20 text-amber-300">
            <AlertTriangle className="h-10 w-10" />
          </div>
          <h2 className="font-display text-3xl font-bold text-white">
            Vídeo bloqueado pelo proprietário (erro {blockedCode})
          </h2>
          <p className="mt-3 max-w-xl text-xl text-zinc-300">
            O YouTube não permite reprodução incorporada deste vídeo. Avisamos o KJ e estamos
            pulando automaticamente para o próximo cantor...
          </p>
        </div>
      )}
    </div>
  );
}
