import { useState } from 'react';
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import {
  Check,
  GripVertical,
  Link2,
  Play,
  Plus,
  Search,
  Trash2,
  UserX,
  X,
} from 'lucide-react';
import { estimateQueueEndTime, formatDuration } from '../../lib/fairQueue';
import { extractYouTubeVideoId, fetchYouTubeOEmbed, filterCatalogLocally } from '../../lib/youtube';
import { karaokeService } from '../../services/karaokeService';
import { useToast } from '../../hooks/useToast';
import { Modal } from '../ui/Modal';
import type { QueueItem, Room, Song } from '../../types/karaoke';

interface SortableRowProps {
  item: QueueItem;
  index: number;
  onCallNow: () => void;
  onAbsent: () => void;
  onRemove: () => void;
}

function SortableQueueRow({ item, index, onCallNow, onAbsent, onRemove }: SortableRowProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: item.id,
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`flex flex-col gap-3 rounded-2xl border p-3 transition sm:flex-row sm:items-center ${
        isDragging
          ? 'z-20 border-neon-purple bg-stage-elevated shadow-neon-purple'
          : 'border-white/10 bg-stage-bg/70 hover:border-white/20'
      }`}
    >
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <button
          type="button"
          {...attributes}
          {...listeners}
          className="cursor-grab touch-none rounded-lg p-1.5 text-zinc-500 hover:bg-white/10 hover:text-white active:cursor-grabbing"
          title="Arrastar para reordenar"
          aria-label="Arrastar para reordenar"
        >
          <GripVertical className="h-5 w-5" />
        </button>

        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white/5 font-display text-sm font-bold text-neon-cyan">
          {index + 1}
        </span>

        <img
          src={item.thumbnail_url}
          alt={item.song_title}
          className="hidden h-12 w-16 shrink-0 rounded-lg object-cover sm:block"
        />

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <p className="truncate font-display text-sm font-bold text-white">
              {item.singer_name}
              {item.partner_name ? ` & ${item.partner_name}` : ''}
            </p>
            {item.table_label && (
              <span className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] text-zinc-300">
                {item.table_label}
              </span>
            )}
            <span className="rounded bg-neon-purple/20 px-1.5 py-0.5 text-[10px] font-semibold text-purple-200">
              Rodada {item.round_number + 1}
            </span>
            {item.is_priority && (
              <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-amber-200">
                Prioridade KJ
              </span>
            )}
            {item.absence_count > 0 && (
              <span className="rounded bg-rose-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-rose-200">
                {item.absence_count}ª ausência
              </span>
            )}
          </div>
          <p className="truncate text-xs text-zinc-400">
            {item.song_title} — {item.song_artist} ({formatDuration(item.duration_seconds)})
          </p>
        </div>
      </div>

      <div className="flex shrink-0 items-center justify-end gap-1.5">
        <button
          type="button"
          onClick={onCallNow}
          className="inline-flex items-center gap-1 rounded-xl bg-neon-purple/25 px-3 py-2 text-xs font-bold text-purple-100 hover:bg-neon-purple/40"
          title="Chamar agora no palco"
        >
          <Play className="h-3.5 w-3.5" />
          Chamar
        </button>
        <button
          type="button"
          onClick={onAbsent}
          className="inline-flex items-center gap-1 rounded-xl border border-amber-500/30 bg-amber-500/10 px-2.5 py-2 text-xs font-bold text-amber-200 hover:bg-amber-500/20"
          title="Ausente (move +2 posições; 2ª ausência remove)"
        >
          <UserX className="h-3.5 w-3.5" />
          +2
        </button>
        <button
          type="button"
          onClick={onRemove}
          className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-2 text-rose-300 hover:bg-rose-500/20"
          title="Remover da fila"
          aria-label="Remover da fila"
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}

interface QueueManagerPanelProps {
  room: Room;
  pin: string;
  queued: QueueItem[];
  pendingApproval: QueueItem[];
  catalog: Song[];
}

export function QueueManagerPanel({
  room,
  pin,
  queued,
  pendingApproval,
  catalog,
}: QueueManagerPanelProps) {
  const { showToast } = useToast();
  const [manualOpen, setManualOpen] = useState(false);
  const [singerName, setSingerName] = useState('');
  const [tableLabel, setTableLabel] = useState('');
  const [partnerName, setPartnerName] = useState('');
  const [songQuery, setSongQuery] = useState('');
  const [selectedSong, setSelectedSong] = useState<Song | null>(null);
  const [loadingUrl, setLoadingUrl] = useState(false);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 150, tolerance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const handleDragEnd = async (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;

    const oldIndex = queued.findIndex((q) => q.id === active.id);
    const newIndex = queued.findIndex((q) => q.id === over.id);
    if (oldIndex === -1 || newIndex === -1) return;

    const reordered = arrayMove(queued, oldIndex, newIndex);
    try {
      await karaokeService.hostReorderQueue(
        room,
        pin,
        reordered.map((x) => x.id)
      );
      showToast('Ordem da fila atualizada!', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erro ao reordenar.', 'error');
    }
  };

  const manageItem = async (
    id: string,
    action: 'approve' | 'reject' | 'remove' | 'mark_absent',
    msg: string
  ) => {
    try {
      await karaokeService.hostManageQueueItem(room, pin, id, action);
      showToast(msg, 'info');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erro na ação.', 'error');
    }
  };

  const handlePickManualSong = async () => {
    const ytId = extractYouTubeVideoId(songQuery);
    if (ytId) {
      setLoadingUrl(true);
      const song = await fetchYouTubeOEmbed(ytId);
      setSelectedSong(song);
      setLoadingUrl(false);
    }
  };

  const handleAddManual = async () => {
    if (!singerName.trim() || !selectedSong) {
      showToast('Informe o nome do cantor e selecione uma música.', 'warning');
      return;
    }
    try {
      await karaokeService.hostAddManualSong(room, pin, {
        singerName,
        song: selectedSong,
        tableLabel,
        partnerName,
      });
      showToast('Música adicionada manualmente à fila!', 'success');
      setManualOpen(false);
      setSingerName('');
      setTableLabel('');
      setPartnerName('');
      setSelectedSong(null);
      setSongQuery('');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erro ao adicionar.', 'error');
    }
  };

  const filteredSongs = filterCatalogLocally(catalog, songQuery, 'Todas').slice(0, 8);

  return (
    <div className="space-y-4">
      {/* Pending approval section */}
      {pendingApproval.length > 0 && (
        <div className="rounded-3xl border border-amber-500/40 bg-amber-500/10 p-5">
          <h3 className="mb-3 font-display text-lg font-bold text-amber-200">
            Pedidos Aguardando Aprovação ({pendingApproval.length})
          </h3>
          <div className="space-y-2.5">
            {pendingApproval.map((item) => (
              <div
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-stage-card p-3"
              >
                <div className="min-w-0">
                  <p className="font-display text-sm font-bold text-white">
                    {item.singer_name} — {item.song_title}
                  </p>
                  <p className="text-xs text-zinc-400">{item.song_artist}</p>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => void manageItem(item.id, 'approve', 'Pedido aprovado!')}
                    className="inline-flex items-center gap-1 rounded-xl bg-emerald-500/20 px-3 py-2 text-xs font-bold text-emerald-200 hover:bg-emerald-500/30"
                  >
                    <Check className="h-4 w-4" />
                    Aprovar
                  </button>
                  <button
                    type="button"
                    onClick={() => void manageItem(item.id, 'reject', 'Pedido recusado.')}
                    className="inline-flex items-center gap-1 rounded-xl bg-rose-500/20 px-3 py-2 text-xs font-bold text-rose-200 hover:bg-rose-500/30"
                  >
                    <X className="h-4 w-4" />
                    Recusar
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Main Drag & Drop Queue */}
      <div className="glass-panel rounded-3xl p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-lg font-bold text-white">
              Fila Profissional ({queued.length})
            </h3>
            <p className="text-xs text-zinc-400">
              Arraste pelo ícone ⋮⋮ para reordenar manualmente em tempo real.
              {queued.length > 0 && (
                <span className="ml-2 font-semibold text-neon-cyan">
                  • Previsão de término: ~{estimateQueueEndTime(queued, null).endTimeLabel} (
                  {estimateQueueEndTime(queued, null).totalMinutes} min)
                </span>
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setManualOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-neon-cyan px-4 py-2 text-xs font-bold text-stage-bg transition hover:bg-cyan-300"
          >
            <Plus className="h-4 w-4" />
            Adicionar Manualmente
          </button>
        </div>

        {queued.length === 0 ? (
          <p className="py-10 text-center text-sm text-zinc-400">
            Fila vazia. Adicione uma música manualmente ou aguarde os pedidos pelo QR Code.
          </p>
        ) : (
          <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            onDragEnd={(e) => void handleDragEnd(e)}
          >
            <SortableContext
              items={queued.map((q) => q.id)}
              strategy={verticalListSortingStrategy}
            >
              <div className="space-y-2.5">
                {queued.map((item, idx) => (
                  <SortableQueueRow
                    key={item.id}
                    item={item}
                    index={idx}
                    onCallNow={() => {
                      void karaokeService
                        .hostControlStage(room, pin, 'call_specific', { queue_item_id: item.id })
                        .then(() => showToast(`Chamando ${item.singer_name} no palco!`, 'success'));
                    }}
                    onAbsent={() =>
                      void manageItem(
                        item.id,
                        'mark_absent',
                        item.absence_count >= 1
                          ? '2ª ausência — cantor removido.'
                          : 'Cantor movido +2 posições.'
                      )
                    }
                    onRemove={() => void manageItem(item.id, 'remove', 'Removido da fila.')}
                  />
                ))}
              </div>
            </SortableContext>
          </DndContext>
        )}
      </div>

      {/* Add Manual Song Modal */}
      <Modal
        open={manualOpen}
        onClose={() => setManualOpen(false)}
        title="Adicionar Pedido pelo Balcão"
      >
        <div className="space-y-3.5">
          <div className="grid gap-3 sm:grid-cols-2">
            <input
              value={singerName}
              onChange={(e) => setSingerName(e.target.value)}
              placeholder="Nome do cantor *"
              className="rounded-xl border border-white/10 bg-stage-bg px-3.5 py-2.5 text-sm text-white focus:border-neon-cyan focus:outline-none"
            />
            <input
              value={tableLabel}
              onChange={(e) => setTableLabel(e.target.value)}
              placeholder="Mesa (opcional)"
              className="rounded-xl border border-white/10 bg-stage-bg px-3.5 py-2.5 text-sm text-white focus:border-neon-cyan focus:outline-none"
            />
          </div>

          <input
            value={partnerName}
            onChange={(e) => setPartnerName(e.target.value)}
            placeholder="Dueto / Participação especial (opcional)"
            className="w-full rounded-xl border border-white/10 bg-stage-bg px-3.5 py-2.5 text-sm text-white focus:border-neon-cyan focus:outline-none"
          />

          <div className="flex gap-2">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
              <input
                value={songQuery}
                onChange={(e) => setSongQuery(e.target.value)}
                placeholder="Buscar música ou colar link do YouTube..."
                className="w-full rounded-xl border border-white/10 bg-stage-bg py-2.5 pl-9 pr-3 text-sm text-white focus:border-neon-purple focus:outline-none"
              />
            </div>
            {extractYouTubeVideoId(songQuery) && (
              <button
                type="button"
                disabled={loadingUrl}
                onClick={() => void handlePickManualSong()}
                className="inline-flex items-center gap-1 rounded-xl bg-neon-cyan px-3 text-xs font-bold text-stage-bg"
              >
                <Link2 className="h-3.5 w-3.5" />
                Usar Link
              </button>
            )}
          </div>

          {selectedSong && (
            <div className="flex items-center justify-between gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-2.5">
              <div className="min-w-0">
                <p className="truncate text-sm font-bold text-white">{selectedSong.title}</p>
                <p className="truncate text-xs text-emerald-200">{selectedSong.artist}</p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedSong(null)}
                className="text-xs text-zinc-300 hover:text-white"
              >
                Trocar
              </button>
            </div>
          )}

          {!selectedSong && (
            <div className="max-h-52 space-y-1.5 overflow-y-auto pr-1">
              {filteredSongs.map((s) => (
                <button
                  key={s.youtube_video_id}
                  type="button"
                  onClick={() => setSelectedSong(s)}
                  className="flex w-full items-center gap-2.5 rounded-xl border border-white/5 bg-white/[0.03] p-2 text-left hover:bg-white/10"
                >
                  <img
                    src={s.thumbnail_url}
                    alt={s.title}
                    className="h-10 w-14 rounded-lg object-cover"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-bold text-white">{s.title}</p>
                    <p className="truncate text-[11px] text-zinc-400">{s.artist}</p>
                  </div>
                </button>
              ))}
            </div>
          )}

          <button
            type="button"
            onClick={() => void handleAddManual()}
            className="w-full rounded-xl bg-gradient-to-r from-neon-purple to-neon-magenta py-3 text-sm font-bold text-white"
          >
            Adicionar à Fila (Prioridade KJ)
          </button>
        </div>
      </Modal>
    </div>
  );
}
