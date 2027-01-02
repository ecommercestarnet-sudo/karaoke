import type { QueueItem } from '../types/karaoke';

const ACTIVE_STATUSES = new Set(['pending_approval', 'queued', 'calling', 'singing']);

/**
 * Remove acentos, pontuação e palavras genéricas ("karaoke", "playback", etc.)
 * para comparação inteligente de cache e detecção de músicas duplicadas.
 */
export function normalizeSongText(input: string): string {
  return (input || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\b(karaoke|playback|letra|lyrics|instrumental|oficial|official|hd|4k|ao vivo|versao|version)\b/g, ' ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export function formatDuration(seconds: number): string {
  const safe = Math.max(0, Math.round(seconds || 0));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function containsBlockedWord(text: string, blockedWords: string[]): string | null {
  const normalized = normalizeSongText(text);
  for (const word of blockedWords || []) {
    const clean = normalizeSongText(word);
    if (clean && normalized.includes(clean)) {
      return word;
    }
  }
  return null;
}

export interface DuplicateMatch {
  type: 'exact' | 'similar';
  item: QueueItem;
  position: number;
}

/**
 * Detecta duplicidade exata (mesmo youtube_video_id) OU duplicidade semântica
 * (mesma música em outro vídeo), retornando a posição atual na fila.
 */
export function findSimilarSongInQueue(
  queue: QueueItem[],
  title: string,
  videoId: string
): DuplicateMatch | null {
  const active = queue
    .filter((q) => ACTIVE_STATUSES.has(q.status))
    .sort((a, b) => a.position - b.position);

  const exact = active.find((q) => q.youtube_video_id === videoId);
  if (exact) {
    return {
      type: 'exact',
      item: exact,
      position: exact.status === 'singing' || exact.status === 'calling' ? 0 : exact.position,
    };
  }

  const targetNorm = normalizeSongText(title);
  if (targetNorm.length < 4) return null;

  const similar = active.find((q) => {
    const existingNorm = normalizeSongText(q.song_title);
    if (!existingNorm || existingNorm.length < 4) return false;
    return existingNorm === targetNorm || (targetNorm.length >= 8 && existingNorm.includes(targetNorm));
  });

  if (similar) {
    return {
      type: 'similar',
      item: similar,
      position: similar.status === 'singing' || similar.status === 'calling' ? 0 : similar.position,
    };
  }

  return null;
}

/**
 * Calcula a rodada (round_number) do participante para a Fila Justa (Round-Robin):
 * rodada = quantas músicas já cantou na noite + pedidos ativos dele.
 */
export function computeNextRoundNumber(queue: QueueItem[], participantId: string | null): number {
  if (!participantId) return 0;
  return queue.filter(
    (q) =>
      q.participant_id === participantId &&
      (q.status === 'completed' || ACTIVE_STATUSES.has(q.status))
  ).length;
}

/**
 * Insere um item na lista de espera respeitando o rodízio Round-Robin quando ativado.
 */
export function insertWithFairOrder(
  queuedItems: QueueItem[],
  newItem: QueueItem,
  fairQueueEnabled: boolean
): QueueItem[] {
  const sorted = [...queuedItems].sort((a, b) => a.position - b.position);

  if (!fairQueueEnabled) {
    const next = [...sorted, newItem];
    return next.map((item, idx) => ({ ...item, position: idx + 1 }));
  }

  let insertIndex = sorted.length;
  for (let i = 0; i < sorted.length; i++) {
    if (sorted[i].round_number > newItem.round_number) {
      insertIndex = i;
      break;
    }
  }

  sorted.splice(insertIndex, 0, newItem);
  return sorted.map((item, idx) => ({ ...item, position: idx + 1 }));
}

/**
 * Estima o tempo de espera em minutos somando as durações das músicas à frente.
 */
export function estimateWaitMinutes(
  queue: QueueItem[],
  targetItemId: string,
  currentItem: QueueItem | null
): number {
  const waiting = queue
    .filter((q) => q.status === 'queued')
    .sort((a, b) => a.position - b.position);

  let totalSeconds = 0;
  if (currentItem && (currentItem.status === 'singing' || currentItem.status === 'calling')) {
    totalSeconds += Math.round((currentItem.duration_seconds || 210) * 0.65);
  }

  for (const item of waiting) {
    if (item.id === targetItemId) break;
    totalSeconds += item.duration_seconds || 210;
  }

  return Math.max(1, Math.round(totalSeconds / 60));
}

/**
 * Estima a duração total restante da fila (em minutos) e o horário previsto de término.
 */
export function estimateQueueEndTime(
  queue: QueueItem[],
  currentItem: QueueItem | null
): { totalMinutes: number; endTimeLabel: string } {
  const waiting = queue.filter((q) => q.status === 'queued');
  let totalSeconds = 0;

  if (currentItem && (currentItem.status === 'singing' || currentItem.status === 'calling')) {
    totalSeconds += Math.round((currentItem.duration_seconds || 210) * 0.65);
  }
  for (const item of waiting) {
    totalSeconds += item.duration_seconds || 210;
  }

  const totalMinutes = Math.max(0, Math.round(totalSeconds / 60));
  const endDate = new Date(Date.now() + totalSeconds * 1000);
  const endTimeLabel = endDate.toLocaleTimeString('pt-BR', {
    hour: '2-digit',
    minute: '2-digit',
  });

  return { totalMinutes, endTimeLabel };
}

export function generateRoomCode(): string {
  const prefixes = ['SHOW', 'PALCO', 'CANTA', 'FESTA', 'NOITE', 'BAR'];
  const prefix = prefixes[Math.floor(Math.random() * prefixes.length)];
  const num = Math.floor(1000 + Math.random() * 9000);
  return `${prefix}-${num}`;
}

export function generateJoinPin(): string {
  return String(Math.floor(1000 + Math.random() * 9000));
}
