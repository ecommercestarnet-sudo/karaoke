import type { QueueItem, Room } from '../types/karaoke';

export interface NightReport {
  totalSung: number;
  totalSkipped: number;
  uniqueSingers: number;
  totalVotes: number;
  averageWaitMinutes: number;
  topSongs: { title: string; artist: string; count: number }[];
}

export function buildNightReport(queue: QueueItem[]): NightReport {
  const completed = queue.filter((q) => q.status === 'completed');
  const skipped = queue.filter((q) => q.status === 'skipped');

  const singers = new Set(completed.map((q) => q.participant_id || q.singer_name.toLowerCase()));
  const totalVotes = completed.reduce((acc, q) => acc + Number(q.votes_count || 0), 0);

  const waitDeltas: number[] = [];
  for (const q of completed) {
    if (q.started_at && q.created_at) {
      const diffMin =
        (new Date(q.started_at).getTime() - new Date(q.created_at).getTime()) / 60000;
      if (diffMin >= 0 && diffMin < 360) waitDeltas.push(diffMin);
    }
  }

  const avgWait =
    waitDeltas.length > 0
      ? Math.round(waitDeltas.reduce((a, b) => a + b, 0) / waitDeltas.length)
      : 0;

  const songMap = new Map<string, { title: string; artist: string; count: number }>();
  for (const q of completed) {
    const k = q.youtube_video_id;
    const prev = songMap.get(k) || { title: q.song_title, artist: q.song_artist, count: 0 };
    prev.count += 1;
    songMap.set(k, prev);
  }

  const topSongs = Array.from(songMap.values())
    .sort((a, b) => b.count - a.count)
    .slice(0, 5);

  return {
    totalSung: completed.length,
    totalSkipped: skipped.length,
    uniqueSingers: singers.size,
    totalVotes,
    averageWaitMinutes: avgWait,
    topSongs,
  };
}

function escapeCsvCell(value: string | number | null | undefined): string {
  const str = String(value ?? '');
  if (str.includes(';') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportNightReportCsv(room: Room, queue: QueueItem[]): void {
  const header = [
    'Sala',
    'Cantor',
    'Mesa',
    'Dueto',
    'Música',
    'Artista',
    'Status',
    'Rodada',
    'Nota Média',
    'Votos',
    'Prioridade KJ',
    'Pedido em',
    'Finalizado em',
  ];

  const rows = queue.map((item) => [
    room.code,
    item.singer_name,
    item.table_label || '',
    item.partner_name || '',
    item.song_title,
    item.song_artist,
    item.status,
    item.round_number,
    Number(item.average_score || 0).toFixed(1),
    item.votes_count || 0,
    item.is_priority ? 'Sim' : 'Não',
    item.created_at,
    item.finished_at || '',
  ]);

  const csvLines = [header, ...rows]
    .map((row) => row.map(escapeCsvCell).join(';'))
    .join('\r\n');

  const blob = new Blob(['\uFEFF' + csvLines], {
    type: 'text/csv;charset=utf-8;',
  });

  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `relatorio-karaoke-${room.code}-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
