import type { Participant, QueueItem, RankingEntry } from '../types/karaoke';

export interface ScoreTier {
  label: string;
  emoji: string;
  colorClass: string;
}

export function getScoreTier(score: number): ScoreTier {
  if (score >= 9.3) {
    return { label: 'Lenda do Palco!', emoji: '🏆', colorClass: 'text-amber-300' };
  }
  if (score >= 8.5) {
    return { label: 'Aplausos de Pé!', emoji: '🔥', colorClass: 'text-neon-magenta' };
  }
  if (score >= 7.5) {
    return { label: 'Show de Bola!', emoji: '🎉', colorClass: 'text-neon-cyan' };
  }
  if (score >= 6.0) {
    return { label: 'Mandou Muito Bem!', emoji: '👏', colorClass: 'text-neon-purple' };
  }
  return { label: 'Coragem de Ouro!', emoji: '🎤', colorClass: 'text-zinc-200' };
}

export function computeRanking(
  queue: QueueItem[],
  participants: Participant[],
  minVotes = 1
): RankingEntry[] {
  const avatarByParticipant = new Map<string, string>();
  const avatarByName = new Map<string, string>();
  for (const p of participants) {
    avatarByParticipant.set(p.id, p.avatar || '🎤');
    avatarByName.set(p.display_name.toLowerCase(), p.avatar || '🎤');
  }

  const buckets = new Map<
    string,
    {
      singer_name: string;
      avatar: string;
      weightedScoreSum: number;
      totalVotes: number;
      bestScore: number;
      performances: number;
      simpleScoreSum: number;
    }
  >();

  for (const item of queue) {
    if (item.status !== 'completed') continue;
    const key = item.participant_id || `name:${item.singer_name.trim().toLowerCase()}`;
    const avatar =
      (item.participant_id && avatarByParticipant.get(item.participant_id)) ||
      avatarByName.get(item.singer_name.trim().toLowerCase()) ||
      '🎤';

    const existing = buckets.get(key) || {
      singer_name: item.singer_name,
      avatar,
      weightedScoreSum: 0,
      totalVotes: 0,
      bestScore: 0,
      performances: 0,
      simpleScoreSum: 0,
    };

    const score = Number(item.average_score || 0);
    const votes = Number(item.votes_count || 0);

    existing.performances += 1;
    existing.totalVotes += votes;
    existing.simpleScoreSum += score;
    existing.weightedScoreSum += score * Math.max(votes, 0);
    if (score > existing.bestScore) existing.bestScore = score;

    buckets.set(key, existing);
  }

  const entries: RankingEntry[] = [];
  buckets.forEach((b, key) => {
    if (b.totalVotes < minVotes) return;
    const avg =
      b.totalVotes > 0
        ? b.weightedScoreSum / b.totalVotes
        : b.performances > 0
          ? b.simpleScoreSum / b.performances
          : 0;

    entries.push({
      key,
      singer_name: b.singer_name,
      avatar: b.avatar,
      average_score: Number(avg.toFixed(1)),
      best_score: Number(b.bestScore.toFixed(1)),
      performances: b.performances,
      total_votes: b.totalVotes,
    });
  });

  return entries.sort((a, b) => {
    if (b.average_score !== a.average_score) return b.average_score - a.average_score;
    if (b.total_votes !== a.total_votes) return b.total_votes - a.total_votes;
    return b.performances - a.performances;
  });
}
