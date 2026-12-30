import { useState } from 'react';
import { Disc3, Plus } from 'lucide-react';
import { formatDuration } from '../../lib/fairQueue';
import { karaokeService } from '../../services/karaokeService';
import { useToast } from '../../hooks/useToast';
import type { Playlist, Room, Song } from '../../types/karaoke';

interface PlaylistsPanelProps {
  room: Room;
  pin: string;
  playlists: Playlist[];
  catalog: Song[];
}

export function PlaylistsPanel({ room, pin, playlists, catalog }: PlaylistsPanelProps) {
  const { showToast } = useToast();
  const [selectedId, setSelectedId] = useState(playlists[0]?.id || '');
  const [singerName, setSingerName] = useState('Convidado da Casa');

  const selected = playlists.find((p) => p.id === selectedId) || playlists[0] || null;
  const songs = selected
    ? selected.song_ids
        .map((id) => catalog.find((s) => s.id === id))
        .filter((s): s is Song => Boolean(s))
    : [];

  const handleQueueSong = async (song: Song) => {
    try {
      await karaokeService.hostAddManualSong(room, pin, {
        singerName: singerName.trim() || 'Convidado',
        song,
      });
      showToast(`"${song.title}" adicionada para ${singerName}!`, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erro ao adicionar.', 'error');
    }
  };

  return (
    <div className="glass-panel rounded-3xl p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 font-display text-xl font-bold text-white">
            <Disc3 className="h-5 w-5 text-neon-magenta" />
            Playlists Curadas (&ldquo;Shows&rdquo;)
          </h2>
          <p className="text-xs text-zinc-400">
            Atalhos prontos para esquentar o palco ou atender pedidos rápidos sem gastar cota.
          </p>
        </div>

        <input
          value={singerName}
          onChange={(e) => setSingerName(e.target.value)}
          placeholder="Nome para a fila..."
          className="rounded-xl border border-white/10 bg-stage-bg px-3.5 py-2 text-sm text-white focus:border-neon-purple focus:outline-none"
        />
      </div>

      <div className="mb-4 flex flex-wrap gap-2">
        {playlists.map((pl) => (
          <button
            key={pl.id}
            type="button"
            onClick={() => setSelectedId(pl.id)}
            className={`rounded-full px-4 py-1.5 text-xs font-bold transition ${
              selected?.id === pl.id
                ? 'bg-gradient-to-r from-neon-purple to-neon-magenta text-white'
                : 'border border-white/10 bg-white/5 text-zinc-300 hover:bg-white/10'
            }`}
          >
            {pl.name} ({pl.song_ids.length})
          </button>
        ))}
      </div>

      <div className="grid gap-2.5 sm:grid-cols-2">
        {songs.map((song) => (
          <div
            key={song.youtube_video_id}
            className="flex items-center gap-3 rounded-2xl border border-white/10 bg-stage-bg/70 p-2.5"
          >
            <img
              src={song.thumbnail_url}
              alt={song.title}
              className="h-12 w-16 shrink-0 rounded-lg object-cover"
            />
            <div className="min-w-0 flex-1">
              <p className="truncate font-display text-xs font-bold text-white">{song.title}</p>
              <p className="truncate text-[11px] text-zinc-400">
                {song.artist} • {formatDuration(song.duration_seconds)}
              </p>
            </div>
            <button
              type="button"
              onClick={() => void handleQueueSong(song)}
              className="rounded-xl bg-neon-purple/25 p-2 text-purple-100 hover:bg-neon-purple/40"
              title="Adicionar à fila"
            >
              <Plus className="h-4 w-4" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
