import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Heart,
  Link2,
  Loader2,
  Mic,
  MicOff,
  Music,
  Plus,
  Search,
  Sparkles,
  Users,
} from 'lucide-react';
import {
  findSimilarSongInQueue,
  formatDuration,
} from '../../lib/fairQueue';
import {
  extractYouTubeVideoId,
  fetchYouTubeOEmbed,
  filterCatalogLocally,
  searchSongsHybrid,
} from '../../lib/youtube';
import { karaokeService } from '../../services/karaokeService';
import { useToast } from '../../hooks/useToast';
import { Modal } from '../ui/Modal';
import {
  SONG_CATEGORIES,
  type Participant,
  type QueueItem,
  type Room,
  type Song,
} from '../../types/karaoke';

interface RequestSongTabProps {
  room: Room;
  participant: Participant;
  catalog: Song[];
  queue: QueueItem[];
  onRequested: () => void;
}

const FAVS_STORAGE_KEY = 'palcolivre_favs_v1';

function loadSavedFavorites(): Song[] {
  try {
    const raw = localStorage.getItem(FAVS_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Song[]) : [];
  } catch {
    return [];
  }
}

export function RequestSongTab({
  room,
  participant,
  catalog,
  queue,
  onRequested,
}: RequestSongTabProps) {
  const { showToast } = useToast();

  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<string>('Todas');
  const [favorites, setFavorites] = useState<Song[]>(() => loadSavedFavorites());
  const [results, setResults] = useState<Song[]>(() =>
    filterCatalogLocally(catalog, '', 'Todas')
  );
  const [searching, setSearching] = useState(false);
  const [listening, setListening] = useState(false);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const recognitionRef = useRef<{ stop: () => void } | null>(null);

  const toggleFavorite = (song: Song) => {
    setFavorites((prev) => {
      const exists = prev.some((f) => f.youtube_video_id === song.youtube_video_id);
      const next = exists
        ? prev.filter((f) => f.youtube_video_id !== song.youtube_video_id)
        : [song, ...prev].slice(0, 60);
      try {
        localStorage.setItem(FAVS_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore storage error
      }
      showToast(
        exists ? 'Removida das suas favoritas.' : 'Salva nas suas favoritas!',
        'info',
        2000
      );
      return next;
    });
  };

  const [pasteMode, setPasteMode] = useState(false);
  const [youtubeUrl, setYoutubeUrl] = useState('');
  const [loadingLink, setLoadingLink] = useState(false);

  const [selectedSong, setSelectedSong] = useState<Song | null>(null);
  const [partnerName, setPartnerName] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const activeStatuses = new Set(['pending_approval', 'queued', 'calling', 'singing']);
  const myActiveCount = queue.filter(
    (q) => q.participant_id === participant.id && activeStatuses.has(q.status)
  ).length;
  const maxAllowed = room.settings.max_pending_per_user;
  const limitReached = myActiveCount >= maxAllowed;

  useEffect(() => {
    if (category === 'Favoritas') {
      const localFavs = filterCatalogLocally(favorites, query, 'Todas');
      setResults(localFavs);
      setInfoMsg(null);
      return;
    }

    const local = filterCatalogLocally(catalog, query, category);
    setResults(local);
    setInfoMsg(null);

    if (query.trim().length < 3) return;

    const timer = window.setTimeout(async () => {
      if (extractYouTubeVideoId(query) || (local.length === 0 && query.trim().length >= 4)) {
        setSearching(true);
        const res = await searchSongsHybrid(catalog, query, category);
        setResults(res.songs);
        setInfoMsg(res.message || null);
        setSearching(false);
      }
    }, 750);

    return () => window.clearTimeout(timer);
  }, [query, category, catalog, favorites]);

  useEffect(() => {
    return () => {
      try {
        recognitionRef.current?.stop();
      } catch {
        // ignore cleanup error
      }
    };
  }, []);

  const handleVoiceSearch = () => {
    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }

    type SpeechRecInstance = {
      lang: string;
      interimResults: boolean;
      maxAlternatives: number;
      onresult: (event: { results: { [i: number]: { [j: number]: { transcript: string } } } }) => void;
      onerror: (event: { error?: string }) => void;
      onend: () => void;
      start: () => void;
      stop: () => void;
    };

    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecInstance;
      webkitSpeechRecognition?: new () => SpeechRecInstance;
    };

    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SpeechRec) {
      showToast('Seu navegador não suporta busca por voz. Digite ou cole o link.', 'warning');
      return;
    }

    try {
      const rec = new SpeechRec();
      rec.lang = 'pt-BR';
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      recognitionRef.current = rec;

      rec.onresult = (event) => {
        const transcript = (event.results?.[0]?.[0]?.transcript || '').trim();
        if (transcript) {
          setQuery(transcript);
          showToast(`Buscando: "${transcript}"`, 'info');
        }
      };

      rec.onerror = (event) => {
        if (event.error === 'not-allowed') {
          showToast('Permita o uso do microfone no navegador para falar a música.', 'warning');
        } else if (event.error !== 'aborted') {
          showToast('Não entendi o áudio. Tente falar novamente.', 'info');
        }
        setListening(false);
      };

      rec.onend = () => {
        setListening(false);
      };

      setListening(true);
      rec.start();
    } catch {
      setListening(false);
      showToast('Não foi possível iniciar o microfone.', 'error');
    }
  };

  const handleForceYoutubeSearch = async () => {
    if (query.trim().length < 3) {
      showToast('Digite pelo menos 3 letras para buscar no YouTube.', 'warning');
      return;
    }
    setSearching(true);
    const res = await searchSongsHybrid(catalog, query, category, { forceExternal: true });
    setResults(res.songs);
    setInfoMsg(res.message || null);
    setSearching(false);
  };

  const handleLoadYoutubeLink = async () => {
    const videoId = extractYouTubeVideoId(youtubeUrl);
    if (!videoId) {
      showToast('Cole um link válido do YouTube (watch, youtu.be ou shorts).', 'warning');
      return;
    }
    setLoadingLink(true);
    try {
      const existing = catalog.find((s) => s.youtube_video_id === videoId);
      const song = existing ?? (await fetchYouTubeOEmbed(videoId));
      setSelectedSong(song);
      setYoutubeUrl('');
      setPasteMode(false);
    } finally {
      setLoadingLink(false);
    }
  };

  const duplicateMatch = selectedSong
    ? findSimilarSongInQueue(queue, selectedSong.title, selectedSong.youtube_video_id)
    : null;

  const handleConfirmRequest = async () => {
    if (!selectedSong) return;
    setSubmitting(true);
    try {
      await karaokeService.requestSong(room, participant.id, selectedSong, partnerName);
      showToast(
        room.settings.moderation_enabled
          ? 'Pedido enviado! Aguardando aprovação do KJ.'
          : 'Música adicionada à fila! Boa cantoria 🎤',
        'success'
      );
      setSelectedSong(null);
      setPartnerName('');
      onRequested();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Não foi possível pedir.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Status alerts */}
      {room.settings.requests_paused && (
        <div className="flex items-center gap-2.5 rounded-2xl border border-amber-500/40 bg-amber-500/15 p-3.5 text-sm font-medium text-amber-100">
          <AlertTriangle className="h-5 w-5 shrink-0 text-amber-400" />
          Novos pedidos estão pausados pelo KJ no momento.
        </div>
      )}

      <div className="flex items-center justify-between rounded-2xl border border-white/10 bg-stage-card/80 px-4 py-2.5 text-xs">
        <span className="text-zinc-300">
          Seus pedidos ativos:{' '}
          <strong className={limitReached ? 'text-amber-300' : 'text-neon-cyan'}>
            {myActiveCount} / {maxAllowed}
          </strong>
        </span>
        <button
          type="button"
          onClick={() => setPasteMode((v) => !v)}
          className="inline-flex items-center gap-1.5 font-semibold text-neon-purple hover:text-purple-300"
        >
          <Link2 className="h-3.5 w-3.5" />
          {pasteMode ? 'Fechar link' : 'Colar link YouTube'}
        </button>
      </div>

      {/* Paste direct YouTube link */}
      {pasteMode && (
        <div className="glass-panel rounded-2xl p-4">
          <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-neon-cyan">
            Adicionar por Link Direto (Grátis • Sem API)
          </p>
          <div className="flex gap-2">
            <input
              value={youtubeUrl}
              onChange={(e) => setYoutubeUrl(e.target.value)}
              placeholder="https://www.youtube.com/watch?v=..."
              className="flex-1 rounded-xl border border-white/10 bg-stage-bg px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:border-neon-cyan focus:outline-none"
            />
            <button
              type="button"
              disabled={loadingLink}
              onClick={() => void handleLoadYoutubeLink()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-neon-cyan px-4 py-2.5 text-sm font-bold text-stage-bg disabled:opacity-50"
            >
              {loadingLink ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Carregar'}
            </button>
          </div>
        </div>
      )}

      {/* Search bar */}
      <div className="flex gap-2">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={listening ? 'Ouvindo... fale o nome da música!' : 'Buscar música, artista ou colar link...'}
            className={`w-full rounded-2xl border bg-stage-card py-3.5 pl-10 pr-12 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:ring-2 ${
              listening
                ? 'border-neon-magenta ring-2 ring-neon-magenta/40'
                : 'border-white/10 focus:border-neon-purple focus:ring-neon-purple/30'
            }`}
          />
          <button
            type="button"
            onClick={handleVoiceSearch}
            className={`absolute right-2 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-xl transition ${
              listening
                ? 'animate-pulse bg-neon-magenta text-white shadow-neon-magenta'
                : 'text-zinc-400 hover:bg-white/10 hover:text-neon-cyan'
            }`}
            title={listening ? 'Parar gravação' : 'Buscar por voz'}
            aria-label={listening ? 'Parar gravação' : 'Buscar por voz'}
          >
            {listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
          </button>
        </div>
        {query.trim().length >= 3 && (
          <button
            type="button"
            disabled={searching}
            onClick={() => void handleForceYoutubeSearch()}
            className="shrink-0 rounded-2xl border border-neon-purple/40 bg-neon-purple/15 px-3.5 text-xs font-bold text-purple-100 hover:bg-neon-purple/25"
            title="Buscar também no YouTube"
          >
            {searching ? <Loader2 className="h-4 w-4 animate-spin" /> : 'YouTube'}
          </button>
        )}
      </div>

      {/* Category pills */}
      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
        <button
          type="button"
          onClick={() => setCategory('Favoritas')}
          className={`inline-flex shrink-0 items-center gap-1 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
            category === 'Favoritas'
              ? 'bg-gradient-to-r from-neon-magenta to-neon-purple text-white shadow-neon-magenta'
              : 'border border-white/10 bg-white/5 text-pink-200 hover:bg-white/10'
          }`}
        >
          <Heart className={`h-3 w-3 ${category === 'Favoritas' ? 'fill-white' : ''}`} />
          Favoritas{favorites.length > 0 ? ` (${favorites.length})` : ''}
        </button>
        {SONG_CATEGORIES.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setCategory(cat)}
            className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
              category === cat
                ? 'bg-gradient-to-r from-neon-purple to-neon-magenta text-white shadow-neon-purple'
                : 'border border-white/10 bg-white/5 text-zinc-300 hover:bg-white/10'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Quick tone shortcuts for YouTube search */}
      {query.trim().length >= 3 && !extractYouTubeVideoId(query) && (
        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
          <span className="text-zinc-400">Buscar em outro tom:</span>
          {['tom masculino', 'tom feminino', 'tom abaixo', 'tom acima'].map((tone) => (
            <button
              key={tone}
              type="button"
              disabled={searching}
              onClick={async () => {
                const base = query
                  .replace(/\s*(tom masculino|tom feminino|tom abaixo|tom acima)\s*/gi, '')
                  .trim();
                const nextQuery = `${base} ${tone}`.trim();
                setQuery(nextQuery);
                setSearching(true);
                const res = await searchSongsHybrid(catalog, nextQuery, 'Todas', {
                  forceExternal: true,
                });
                setResults(res.songs);
                setInfoMsg(res.message || null);
                setSearching(false);
              }}
              className="rounded-full border border-neon-cyan/30 bg-neon-cyan/10 px-2.5 py-1 font-semibold text-cyan-200 transition hover:bg-neon-cyan/20 disabled:opacity-50"
            >
              {tone}
            </button>
          ))}
        </div>
      )}

      {infoMsg && (
        <div className="flex items-start gap-2 rounded-xl border border-neon-cyan/30 bg-neon-cyan/10 px-3.5 py-2.5 text-xs text-cyan-100">
          <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-neon-cyan" />
          <span>{infoMsg}</span>
        </div>
      )}

      {/* Results list */}
      <div className="space-y-2.5">
        {results.length === 0 ? (
          <div className="glass-panel rounded-2xl p-8 text-center">
            <Music className="mx-auto mb-2 h-8 w-8 text-zinc-500" />
            <p className="text-sm font-semibold text-white">Nenhuma música encontrada</p>
            <p className="mt-1 text-xs text-zinc-400">
              Tente outro termo ou cole o link direto do YouTube!
            </p>
            <button
              type="button"
              onClick={() => setPasteMode(true)}
              className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-neon-cyan/20 px-4 py-2 text-xs font-bold text-cyan-100"
            >
              <Link2 className="h-3.5 w-3.5" />
              Colar link do YouTube
            </button>
          </div>
        ) : (
          results.map((song) => {
            const match = findSimilarSongInQueue(queue, song.title, song.youtube_video_id);
            const isFav = favorites.some((f) => f.youtube_video_id === song.youtube_video_id);
            return (
              <div
                key={song.youtube_video_id}
                className="flex items-center gap-2.5 rounded-2xl border border-white/10 bg-stage-card/85 p-2.5 transition hover:border-neon-purple/40"
              >
                <img
                  src={song.thumbnail_url}
                  alt={song.title}
                  loading="lazy"
                  className="h-14 w-20 shrink-0 rounded-xl object-cover"
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-display text-sm font-bold text-white">
                    {song.title}
                  </p>
                  <p className="truncate text-xs text-zinc-400">
                    {song.artist} • {formatDuration(song.duration_seconds)}
                  </p>
                  {match && (
                    <p className="mt-0.5 text-[11px] font-semibold text-amber-300">
                      {match.position === 0
                        ? 'No palco agora!'
                        : `Na fila em #${match.position}`}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => toggleFavorite(song)}
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition ${
                    isFav
                      ? 'bg-neon-magenta/20 text-neon-magenta'
                      : 'text-zinc-500 hover:bg-white/10 hover:text-pink-300'
                  }`}
                  title={isFav ? 'Remover das favoritas' : 'Salvar nas favoritas'}
                  aria-label={isFav ? 'Remover das favoritas' : 'Salvar nas favoritas'}
                >
                  <Heart className={`h-4 w-4 ${isFav ? 'fill-neon-magenta' : ''}`} />
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedSong(song)}
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-neon-purple text-white shadow-neon-purple transition hover:bg-purple-500 active:scale-90"
                  aria-label={`Pedir ${song.title}`}
                >
                  <Plus className="h-5 w-5" />
                </button>
              </div>
            );
          })
        )}
      </div>

      {/* Confirm request modal */}
      <Modal
        open={Boolean(selectedSong)}
        onClose={() => setSelectedSong(null)}
        title="Confirmar Pedido"
      >
        {selectedSong && (
          <div className="space-y-4">
            <div className="flex items-center gap-3 rounded-2xl border border-white/10 bg-stage-bg p-3">
              <img
                src={selectedSong.thumbnail_url}
                alt={selectedSong.title}
                className="h-16 w-24 rounded-xl object-cover"
              />
              <div className="min-w-0">
                <p className="font-display font-bold text-white">{selectedSong.title}</p>
                <p className="text-sm text-zinc-400">{selectedSong.artist}</p>
                <p className="text-xs text-zinc-500">
                  Duração est.: {formatDuration(selectedSong.duration_seconds)}
                </p>
              </div>
            </div>

            {limitReached && (
              <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-sm text-rose-200">
                Você já atingiu o limite de {maxAllowed} pedido(s) ativo(s) nesta sala. Aguarde sua
                vez ou cancele um pedido na aba Fila.
              </div>
            )}

            {duplicateMatch?.type === 'exact' && (
              <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-sm text-rose-200">
                Esta música já está na fila{' '}
                {duplicateMatch.position === 0
                  ? '(no palco agora!)'
                  : `na posição #${duplicateMatch.position}`}{' '}
                — cantada por {duplicateMatch.item.singer_name}.
              </div>
            )}

            {duplicateMatch?.type === 'similar' && (
              <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-sm text-amber-200">
                Uma versão parecida já está na fila{' '}
                {duplicateMatch.position === 0
                  ? '(no palco agora!)'
                  : `na posição #${duplicateMatch.position}`}{' '}
                ({duplicateMatch.item.singer_name}). Você ainda pode continuar se for outro vídeo.
              </div>
            )}

            <div>
              <label className="mb-1.5 flex items-center gap-1.5 text-sm font-medium text-zinc-200">
                <Users className="h-4 w-4 text-neon-purple" />
                Dueto / Participação especial <span className="text-zinc-500">(opcional)</span>
              </label>
              <input
                value={partnerName}
                onChange={(e) => setPartnerName(e.target.value)}
                placeholder="Ex.: Maria"
                maxLength={28}
                className="w-full rounded-xl border border-white/10 bg-stage-bg px-4 py-3 text-sm text-white placeholder:text-zinc-500 focus:border-neon-purple focus:outline-none"
              />
            </div>

            <button
              type="button"
              disabled={
                submitting ||
                limitReached ||
                room.settings.requests_paused ||
                duplicateMatch?.type === 'exact'
              }
              onClick={() => void handleConfirmRequest()}
              className="w-full rounded-2xl bg-gradient-to-r from-neon-purple via-neon-magenta to-neon-cyan py-3.5 font-display text-base font-bold text-white shadow-neon-purple transition hover:brightness-110 disabled:opacity-40"
            >
              {submitting ? 'Enviando pedido...' : 'Entrar na Fila 🎤'}
            </button>
          </div>
        )}
      </Modal>
    </div>
  );
}
