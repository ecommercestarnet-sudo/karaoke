export type StageState =
  | 'IDLE'
  | 'UP_NEXT'
  | 'PLAYING'
  | 'RESULTS'
  | 'INTERMISSION'
  | 'RANKING';

export type QueueItemStatus =
  | 'pending_approval'
  | 'queued'
  | 'calling'
  | 'singing'
  | 'completed'
  | 'skipped'
  | 'rejected';

export type PlayerActionType =
  | 'none'
  | 'play'
  | 'pause'
  | 'restart'
  | 'volume'
  | 'mute'
  | 'unmute'
  | 'seek'
  | 'rate';

export interface PlayerCommand {
  action: PlayerActionType;
  value?: number;
  timestamp: number;
}

export interface RoomSettings {
  fair_queue: boolean;
  max_pending_per_user: number;
  auto_advance: boolean;
  moderation_enabled: boolean;
  voting_enabled: boolean;
  min_votes_for_ranking: number;
  up_next_seconds: number;
  results_seconds: number;
  show_qr_on_tv: boolean;
  requests_paused: boolean;
  require_join_pin: boolean;
  blocked_words: string[];
}

export const DEFAULT_ROOM_SETTINGS: RoomSettings = {
  fair_queue: true,
  max_pending_per_user: 2,
  auto_advance: true,
  moderation_enabled: false,
  voting_enabled: true,
  min_votes_for_ranking: 1,
  up_next_seconds: 12,
  results_seconds: 10,
  show_qr_on_tv: true,
  requests_paused: false,
  require_join_pin: false,
  blocked_words: ['palavrao', 'ofensa'],
};

export interface Room {
  id: string;
  code: string;
  name: string;
  status: 'active' | 'closed';
  join_pin: string | null;
  stage_state: StageState;
  current_queue_id: string | null;
  player_command: PlayerCommand;
  intermission_message: string;
  settings: RoomSettings;
  created_at: string;
  updated_at?: string;
}

export interface Participant {
  id: string;
  room_id: string;
  auth_uid?: string | null;
  device_token: string;
  display_name: string;
  table_label?: string | null;
  avatar: string;
  is_host: boolean;
  is_banned: boolean;
  last_seen_at?: string;
  created_at: string;
}

export interface Song {
  id: string;
  youtube_video_id: string;
  title: string;
  artist: string;
  thumbnail_url: string;
  duration_seconds: number;
  category: string;
  is_embeddable: boolean;
  play_count: number;
  source?: 'catalog' | 'youtube' | 'oembed';
}

export interface QueueItem {
  id: string;
  room_id: string;
  participant_id: string | null;
  singer_name: string;
  table_label?: string | null;
  partner_name?: string | null;
  song_id?: string | null;
  youtube_video_id: string;
  song_title: string;
  song_artist: string;
  thumbnail_url: string;
  duration_seconds: number;
  status: QueueItemStatus;
  position: number;
  round_number: number;
  absence_count: number;
  is_priority: boolean;
  average_score: number;
  votes_count: number;
  started_at?: string | null;
  finished_at?: string | null;
  created_at: string;
}

export interface Vote {
  id: string;
  room_id: string;
  queue_item_id: string;
  voter_participant_id: string;
  score: number;
  created_at: string;
  updated_at?: string;
}

export interface ReactionEvent {
  id: string;
  emoji: string;
  senderName?: string;
  createdAt: number;
}

export interface RankingEntry {
  key: string;
  singer_name: string;
  avatar: string;
  average_score: number;
  best_score: number;
  performances: number;
  total_votes: number;
}

export interface Playlist {
  id: string;
  room_id: string;
  name: string;
  song_ids: string[];
  created_at: string;
}

export interface QuotaStatus {
  day: string;
  search_calls: number;
  limit: number;
}

export interface BlockedVideoAlert {
  videoId: string;
  title: string;
  singerName: string;
  timestamp: number;
}

export type ConnectionStatus = 'connected' | 'reconnecting' | 'demo' | 'error';

export const SONG_CATEGORIES = [
  'Todas',
  'Mais Pedidas',
  'Sertanejo',
  'MPB',
  'Rock Nacional',
  'Pop Internacional',
  'Pagode',
  'Axé / Forró',
] as const;

export const REACTION_EMOJIS = ['👏', '🔥', '❤️', '🎤', '🤯', '😂'] as const;

export const AVATAR_EMOJIS = [
  '🎤',
  '🎸',
  '🎹',
  '🥁',
  '🎷',
  '🎧',
  '⭐',
  '🔥',
  '😎',
  '🤩',
  '🥳',
  '🤠',
  '💃',
  '🕺',
  '👑',
  '🦋',
  '🌈',
  '🚀',
] as const;
