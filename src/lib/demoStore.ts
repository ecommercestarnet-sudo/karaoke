import { DEFAULT_SHOW_PLAYLISTS, SEED_CATALOG } from '../data/seedCatalog';
import {
  computeNextRoundNumber,
  generateJoinPin,
  insertWithFairOrder,
  normalizeSongText,
} from './fairQueue';
import {
  DEFAULT_ROOM_SETTINGS,
  type BlockedVideoAlert,
  type Participant,
  type PlayerCommand,
  type Playlist,
  type QueueItem,
  type QuotaStatus,
  type ReactionEvent,
  type Room,
  type RoomSettings,
  type Song,
  type StageState,
  type Vote,
} from '../types/karaoke';

interface DemoRoomBundle {
  room: Room;
  hostPin: string;
  participants: Participant[];
  queue: QueueItem[];
  votes: Vote[];
  playlists: Playlist[];
  blockedAlerts: BlockedVideoAlert[];
}

interface DemoDb {
  rooms: Record<string, DemoRoomBundle>;
  catalog: Song[];
  quota: QuotaStatus;
}

const STORAGE_KEY = 'palcolivre_demo_db_v1';
const CHANNEL_NAME = 'palcolivre_demo_sync_v1';

type SyncMessage =
  | { type: 'db_updated'; roomCode: string; ts: number }
  | { type: 'reaction'; roomCode: string; reaction: ReactionEvent }
  | { type: 'blocked_video'; roomCode: string; alert: BlockedVideoAlert };

let channel: BroadcastChannel | null = null;
const listeners = new Set<(msg: SyncMessage) => void>();

function getChannel(): BroadcastChannel | null {
  if (typeof window === 'undefined' || typeof BroadcastChannel === 'undefined') return null;
  if (!channel) {
    channel = new BroadcastChannel(CHANNEL_NAME);
    channel.onmessage = (ev: MessageEvent<SyncMessage>) => {
      listeners.forEach((fn) => fn(ev.data));
    };
  }
  return channel;
}

function broadcast(msg: SyncMessage): void {
  getChannel()?.postMessage(msg);
  // Dispara localmente também para manter a aba atual sincronizada
  listeners.forEach((fn) => fn(msg));
}

export function subscribeDemoSync(cb: (msg: SyncMessage) => void): () => void {
  getChannel();
  listeners.add(cb);

  const onStorage = (ev: StorageEvent) => {
    if (ev.key === STORAGE_KEY) {
      cb({ type: 'db_updated', roomCode: '*', ts: Date.now() });
    }
  };
  window.addEventListener('storage', onStorage);

  return () => {
    listeners.delete(cb);
    window.removeEventListener('storage', onStorage);
  };
}

function uuid(prefix = 'id'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function todayStr(): string {
  return new Date().toISOString().slice(0, 10);
}

function createInitialDemoRoom(code = 'DEMO-2026', name = 'Bar PalcoLivre (Demo Ao Vivo)'): DemoRoomBundle {
  const roomId = `room-${code.toLowerCase()}`;
  const now = Date.now();
  const minAgo = (m: number) => new Date(now - m * 60000).toISOString();

  const p1: Participant = {
    id: 'demo-p-ana',
    room_id: roomId,
    device_token: 'demo-tok-ana',
    display_name: 'Ana Clara',
    table_label: 'Mesa 04',
    avatar: '🤩',
    is_host: false,
    is_banned: false,
    created_at: minAgo(38),
  };
  const p2: Participant = {
    id: 'demo-p-bruno',
    room_id: roomId,
    device_token: 'demo-tok-bruno',
    display_name: 'Bruno',
    table_label: 'Mesa 07',
    avatar: '🎸',
    is_host: false,
    is_banned: false,
    created_at: minAgo(32),
  };
  const p3: Participant = {
    id: 'demo-p-camila',
    room_id: roomId,
    device_token: 'demo-tok-camila',
    display_name: 'Camila',
    table_label: 'Mesa 02',
    avatar: '🔥',
    is_host: false,
    is_banned: false,
    created_at: minAgo(28),
  };
  const p4: Participant = {
    id: 'demo-p-diego',
    room_id: roomId,
    device_token: 'demo-tok-diego',
    display_name: 'Diego',
    table_label: 'Balcão',
    avatar: '😎',
    is_host: false,
    is_banned: false,
    created_at: minAgo(19),
  };

  const s1 = SEED_CATALOG[0]; // Evidências
  const s2 = SEED_CATALOG[5]; // Anna Júlia
  const s3 = SEED_CATALOG[13]; // Cheia de Manias
  const s4 = SEED_CATALOG[15]; // Bohemian Rhapsody
  const s5 = SEED_CATALOG[10]; // Gostava Tanto de Você
  const s6 = SEED_CATALOG[3]; // Infiel

  const qCompleted1: QueueItem = {
    id: 'demo-q-1',
    room_id: roomId,
    participant_id: p1.id,
    singer_name: p1.display_name,
    table_label: p1.table_label,
    song_id: s1.id,
    youtube_video_id: s1.youtube_video_id,
    song_title: s1.title,
    song_artist: s1.artist,
    thumbnail_url: s1.thumbnail_url,
    duration_seconds: s1.duration_seconds,
    status: 'completed',
    position: 0,
    round_number: 0,
    absence_count: 0,
    is_priority: false,
    average_score: 9.4,
    votes_count: 3,
    started_at: minAgo(28),
    finished_at: minAgo(23),
    created_at: minAgo(35),
  };

  const qCompleted2: QueueItem = {
    id: 'demo-q-2',
    room_id: roomId,
    participant_id: p2.id,
    singer_name: p2.display_name,
    table_label: p2.table_label,
    song_id: s2.id,
    youtube_video_id: s2.youtube_video_id,
    song_title: s2.title,
    song_artist: s2.artist,
    thumbnail_url: s2.thumbnail_url,
    duration_seconds: s2.duration_seconds,
    status: 'completed',
    position: 0,
    round_number: 0,
    absence_count: 0,
    is_priority: false,
    average_score: 8.7,
    votes_count: 3,
    started_at: minAgo(21),
    finished_at: minAgo(17),
    created_at: minAgo(30),
  };

  const qCompleted3: QueueItem = {
    id: 'demo-q-3',
    room_id: roomId,
    participant_id: p3.id,
    singer_name: p3.display_name,
    table_label: p3.table_label,
    song_id: s4.id,
    youtube_video_id: s4.youtube_video_id,
    song_title: s4.title,
    song_artist: s4.artist,
    thumbnail_url: s4.thumbnail_url,
    duration_seconds: s4.duration_seconds,
    status: 'completed',
    position: 0,
    round_number: 0,
    absence_count: 0,
    is_priority: false,
    average_score: 9.1,
    votes_count: 3,
    started_at: minAgo(15),
    finished_at: minAgo(9),
    created_at: minAgo(26),
  };

  const qSinging: QueueItem = {
    id: 'demo-q-4',
    room_id: roomId,
    participant_id: p4.id,
    singer_name: p4.display_name,
    table_label: p4.table_label,
    song_id: s3.id,
    youtube_video_id: s3.youtube_video_id,
    song_title: s3.title,
    song_artist: s3.artist,
    thumbnail_url: s3.thumbnail_url,
    duration_seconds: s3.duration_seconds,
    status: 'singing',
    position: 0,
    round_number: 0,
    absence_count: 0,
    is_priority: false,
    average_score: 8.5,
    votes_count: 2,
    started_at: minAgo(1),
    created_at: minAgo(16),
  };

  const qQueued1: QueueItem = {
    id: 'demo-q-5',
    room_id: roomId,
    participant_id: p1.id,
    singer_name: p1.display_name,
    table_label: p1.table_label,
    partner_name: 'Camila',
    song_id: s6.id,
    youtube_video_id: s6.youtube_video_id,
    song_title: s6.title,
    song_artist: s6.artist,
    thumbnail_url: s6.thumbnail_url,
    duration_seconds: s6.duration_seconds,
    status: 'queued',
    position: 1,
    round_number: 1,
    absence_count: 0,
    is_priority: false,
    average_score: 0,
    votes_count: 0,
    created_at: minAgo(12),
  };

  const qQueued2: QueueItem = {
    id: 'demo-q-6',
    room_id: roomId,
    participant_id: p2.id,
    singer_name: p2.display_name,
    table_label: p2.table_label,
    song_id: s5.id,
    youtube_video_id: s5.youtube_video_id,
    song_title: s5.title,
    song_artist: s5.artist,
    thumbnail_url: s5.thumbnail_url,
    duration_seconds: s5.duration_seconds,
    status: 'queued',
    position: 2,
    round_number: 1,
    absence_count: 0,
    is_priority: false,
    average_score: 0,
    votes_count: 0,
    created_at: minAgo(8),
  };

  const votes: Vote[] = [
    { id: 'v1', room_id: roomId, queue_item_id: qCompleted1.id, voter_participant_id: p2.id, score: 9.5, created_at: minAgo(25) },
    { id: 'v2', room_id: roomId, queue_item_id: qCompleted1.id, voter_participant_id: p3.id, score: 9.2, created_at: minAgo(24) },
    { id: 'v3', room_id: roomId, queue_item_id: qCompleted1.id, voter_participant_id: p4.id, score: 9.5, created_at: minAgo(24) },
    { id: 'v4', room_id: roomId, queue_item_id: qCompleted2.id, voter_participant_id: p1.id, score: 8.5, created_at: minAgo(18) },
    { id: 'v5', room_id: roomId, queue_item_id: qCompleted2.id, voter_participant_id: p3.id, score: 9.0, created_at: minAgo(18) },
    { id: 'v6', room_id: roomId, queue_item_id: qCompleted2.id, voter_participant_id: p4.id, score: 8.6, created_at: minAgo(17) },
    { id: 'v7', room_id: roomId, queue_item_id: qCompleted3.id, voter_participant_id: p1.id, score: 9.0, created_at: minAgo(11) },
    { id: 'v8', room_id: roomId, queue_item_id: qCompleted3.id, voter_participant_id: p2.id, score: 9.3, created_at: minAgo(10) },
    { id: 'v9', room_id: roomId, queue_item_id: qCompleted3.id, voter_participant_id: p4.id, score: 9.0, created_at: minAgo(10) },
    { id: 'v10', room_id: roomId, queue_item_id: qSinging.id, voter_participant_id: p1.id, score: 8.5, created_at: minAgo(0.5) },
    { id: 'v11', room_id: roomId, queue_item_id: qSinging.id, voter_participant_id: p2.id, score: 8.5, created_at: minAgo(0.3) },
  ];

  const room: Room = {
    id: roomId,
    code,
    name,
    status: 'active',
    join_pin: '4821',
    stage_state: 'IDLE',
    current_queue_id: qSinging.id,
    player_command: { action: 'none', timestamp: 0 },
    intermission_message: 'Voltamos em 5 minutos — Aproveite o bar!',
    settings: { ...DEFAULT_ROOM_SETTINGS },
    created_at: minAgo(45),
    updated_at: minAgo(1),
  };

  return {
    room,
    hostPin: '1234',
    participants: [p1, p2, p3, p4],
    queue: [qCompleted1, qCompleted2, qCompleted3, qSinging, qQueued1, qQueued2],
    votes,
    playlists: DEFAULT_SHOW_PLAYLISTS.map((pl) => ({
      ...pl,
      room_id: roomId,
      created_at: minAgo(45),
    })),
    blockedAlerts: [],
  };
}

function loadDb(): DemoDb {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as DemoDb;
      if (parsed && parsed.rooms && Array.isArray(parsed.catalog)) {
        if (!parsed.rooms['DEMO-2026']) {
          parsed.rooms['DEMO-2026'] = createInitialDemoRoom();
          saveDb(parsed, 'DEMO-2026', false);
        }
        return parsed;
      }
    }
  } catch {
    // Recria DB limpa caso localStorage esteja corrompido
  }

  const initial: DemoDb = {
    rooms: {
      'DEMO-2026': createInitialDemoRoom(),
    },
    catalog: [...SEED_CATALOG],
    quota: {
      day: todayStr(),
      search_calls: 0,
      limit: 90,
    },
  };
  saveDb(initial, 'DEMO-2026', false);
  return initial;
}

function saveDb(db: DemoDb, roomCode: string, notify = true): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
  } catch {
    // Ignora quota de storage
  }
  if (notify) {
    broadcast({ type: 'db_updated', roomCode, ts: Date.now() });
  }
}

function compactPositions(bundle: DemoRoomBundle): void {
  const queued = bundle.queue
    .filter((q) => q.status === 'queued')
    .sort((a, b) => a.position - b.position || a.created_at.localeCompare(b.created_at));
  queued.forEach((q, idx) => {
    q.position = idx + 1;
  });
}

function recalcVotesForItem(bundle: DemoRoomBundle, queueItemId: string): void {
  const item = bundle.queue.find((q) => q.id === queueItemId);
  if (!item) return;
  const itemVotes = bundle.votes.filter((v) => v.queue_item_id === queueItemId);
  item.votes_count = itemVotes.length;
  item.average_score =
    itemVotes.length > 0
      ? Number(
          (itemVotes.reduce((acc, v) => acc + Number(v.score), 0) / itemVotes.length).toFixed(2)
        )
      : 0;
}

function findBundle(db: DemoDb, roomCodeOrId: string): DemoRoomBundle | null {
  const key = roomCodeOrId.toUpperCase().trim();
  if (db.rooms[key]) return db.rooms[key];
  return (
    Object.values(db.rooms).find((b) => b.room.id === roomCodeOrId || b.room.code === key) || null
  );
}

export const demoStore = {
  ensureDemoRoom(): Room {
    const db = loadDb();
    if (!db.rooms['DEMO-2026']) {
      db.rooms['DEMO-2026'] = createInitialDemoRoom();
      saveDb(db, 'DEMO-2026');
    }
    return db.rooms['DEMO-2026'].room;
  },

  resetDemoRoom(): Room {
    const db = loadDb();
    db.rooms['DEMO-2026'] = createInitialDemoRoom();
    saveDb(db, 'DEMO-2026');
    return db.rooms['DEMO-2026'].room;
  },

  getCatalog(): Song[] {
    return loadDb().catalog;
  },

  getQuota(): QuotaStatus {
    const db = loadDb();
    const today = todayStr();
    if (db.quota.day !== today) {
      db.quota = { day: today, search_calls: 0, limit: 90 };
      saveDb(db, '*', false);
    }
    return db.quota;
  },

  createRoom(code: string, name: string, hostPin: string, settings?: Partial<RoomSettings>): Room {
    const db = loadDb();
    const cleanCode = code.toUpperCase().trim();
    if (db.rooms[cleanCode]) {
      throw new Error(`Já existe uma sala com o código ${cleanCode}.`);
    }
    const roomId = uuid('room');
    const room: Room = {
      id: roomId,
      code: cleanCode,
      name: name.trim(),
      status: 'active',
      join_pin: generateJoinPin(),
      stage_state: 'IDLE',
      current_queue_id: null,
      player_command: { action: 'none', timestamp: 0 },
      intermission_message: 'Voltamos em 5 minutos — Aproveite o bar!',
      settings: { ...DEFAULT_ROOM_SETTINGS, ...(settings || {}) },
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    db.rooms[cleanCode] = {
      room,
      hostPin: hostPin.trim(),
      participants: [],
      queue: [],
      votes: [],
      playlists: DEFAULT_SHOW_PLAYLISTS.map((pl) => ({
        ...pl,
        id: uuid('pl'),
        room_id: roomId,
        created_at: new Date().toISOString(),
      })),
      blockedAlerts: [],
    };
    saveDb(db, cleanCode);
    return room;
  },

  getRoomByCode(code: string): Room | null {
    const db = loadDb();
    return findBundle(db, code)?.room || null;
  },

  getRoomSnapshot(roomCode: string) {
    const db = loadDb();
    const b = findBundle(db, roomCode);
    if (!b) return null;
    return {
      room: b.room,
      participants: b.participants,
      queue: [...b.queue],
      votes: [...b.votes],
      playlists: [...b.playlists],
      blockedAlerts: [...b.blockedAlerts],
    };
  },

  verifyHostPin(roomCode: string, pin: string): boolean {
    const db = loadDb();
    const b = findBundle(db, roomCode);
    if (!b) return false;
    return b.hostPin === pin.trim();
  },

  joinParticipant(
    roomCode: string,
    deviceToken: string,
    displayName: string,
    avatar: string,
    tableLabel?: string,
    joinPin?: string
  ): Participant {
    const db = loadDb();
    const b = findBundle(db, roomCode);
    if (!b) throw new Error('Sala não encontrada.');
    if (b.room.status === 'closed') throw new Error('Esta sala já foi encerrada.');

    if (b.room.settings.require_join_pin && b.room.join_pin && joinPin?.trim() !== b.room.join_pin) {
      throw new Error('PIN da noite incorreto. Confira o código no Telão.');
    }

    const cleanName = displayName.trim();
    if (cleanName.length < 2) {
      throw new Error('Informe um apelido com pelo menos 2 letras.');
    }

    const norm = normalizeSongText(cleanName);
    for (const w of b.room.settings.blocked_words || []) {
      if (w && norm.includes(normalizeSongText(w))) {
        throw new Error('Esse apelido contém uma palavra não permitida nesta sala.');
      }
    }

    let participant = b.participants.find((p) => p.device_token === deviceToken);
    if (participant) {
      if (participant.is_banned) {
        throw new Error('Você foi bloqueado pelo organizador nesta sala.');
      }
      participant.display_name = cleanName;
      participant.avatar = avatar || participant.avatar;
      if (tableLabel !== undefined) participant.table_label = tableLabel.trim() || null;
      participant.last_seen_at = new Date().toISOString();
    } else {
      participant = {
        id: uuid('part'),
        room_id: b.room.id,
        device_token: deviceToken,
        display_name: cleanName,
        table_label: tableLabel?.trim() || null,
        avatar: avatar || '🎤',
        is_host: false,
        is_banned: false,
        last_seen_at: new Date().toISOString(),
        created_at: new Date().toISOString(),
      };
      b.participants.push(participant);
    }

    saveDb(db, b.room.code);
    return participant;
  },

  requestSong(params: {
    roomId: string;
    participantId: string;
    song: Song;
    partnerName?: string;
  }): QueueItem {
    const db = loadDb();
    const b = findBundle(db, params.roomId);
    if (!b) throw new Error('Sala não encontrada.');
    if (b.room.status === 'closed') throw new Error('Esta sala foi encerrada.');
    if (b.room.settings.requests_paused) {
      throw new Error('Novos pedidos estão pausados no momento.');
    }

    const participant = b.participants.find((p) => p.id === params.participantId);
    if (!participant) throw new Error('Participante não encontrado nesta sala.');
    if (participant.is_banned) {
      throw new Error('Você foi bloqueado pelo organizador nesta sala.');
    }

    const activeStatuses = new Set(['pending_approval', 'queued', 'calling', 'singing']);
    const myActive = b.queue.filter(
      (q) => q.participant_id === participant.id && activeStatuses.has(q.status)
    );
    if (myActive.length >= b.room.settings.max_pending_per_user) {
      throw new Error(
        `Você já atingiu o limite de ${b.room.settings.max_pending_per_user} música(s) na fila.`
      );
    }

    const dup = b.queue.find(
      (q) => q.youtube_video_id === params.song.youtube_video_id && activeStatuses.has(q.status)
    );
    if (dup) {
      throw new Error('Esta música já está na fila desta sala.');
    }

    // Salva no catálogo local para buscas futuras instantâneas
    let catSong = db.catalog.find((s) => s.youtube_video_id === params.song.youtube_video_id);
    if (!catSong) {
      catSong = { ...params.song, id: params.song.id || uuid('song') };
      db.catalog.push(catSong);
    }

    const roundNumber = computeNextRoundNumber(b.queue, participant.id);
    const newItem: QueueItem = {
      id: uuid('q'),
      room_id: b.room.id,
      participant_id: participant.id,
      singer_name: participant.display_name,
      table_label: participant.table_label || null,
      partner_name: params.partnerName?.trim() || null,
      song_id: catSong.id,
      youtube_video_id: catSong.youtube_video_id,
      song_title: catSong.title,
      song_artist: catSong.artist,
      thumbnail_url: catSong.thumbnail_url,
      duration_seconds: catSong.duration_seconds || 210,
      status: b.room.settings.moderation_enabled ? 'pending_approval' : 'queued',
      position: 9999,
      round_number: roundNumber,
      absence_count: 0,
      is_priority: false,
      average_score: 0,
      votes_count: 0,
      created_at: new Date().toISOString(),
    };

    if (newItem.status === 'queued') {
      const others = b.queue.filter((q) => q.status !== 'queued');
      const queued = b.queue.filter((q) => q.status === 'queued');
      const updatedQueued = insertWithFairOrder(queued, newItem, b.room.settings.fair_queue);
      b.queue = [...others, ...updatedQueued];
    } else {
      newItem.position = 0;
      b.queue.push(newItem);
    }

    saveDb(db, b.room.code);
    return newItem;
  },

  cancelOwnRequest(roomCode: string, queueItemId: string, participantId: string): void {
    const db = loadDb();
    const b = findBundle(db, roomCode);
    if (!b) return;
    const item = b.queue.find(
      (q) =>
        q.id === queueItemId &&
        q.participant_id === participantId &&
        (q.status === 'pending_approval' || q.status === 'queued')
    );
    if (!item) throw new Error('Pedido não encontrado ou já está no palco.');
    b.queue = b.queue.filter((q) => q.id !== queueItemId);
    compactPositions(b);
    saveDb(db, b.room.code);
  },

  castVote(roomCode: string, queueItemId: string, voterParticipantId: string, score: number): Vote {
    const db = loadDb();
    const b = findBundle(db, roomCode);
    if (!b) throw new Error('Sala não encontrada.');
    if (!b.room.settings.voting_enabled) {
      throw new Error('A votação está desativada nesta sala.');
    }
    const item = b.queue.find((q) => q.id === queueItemId);
    if (!item) throw new Error('Apresentação não encontrada.');
    if (item.participant_id && item.participant_id === voterParticipantId) {
      throw new Error('O cantor não pode votar na própria apresentação.');
    }
    const voter = b.participants.find((p) => p.id === voterParticipantId);
    if (voter?.is_banned) {
      throw new Error('Participante bloqueado nesta sala.');
    }

    const cleanScore = Math.min(10, Math.max(0, Number(score.toFixed(1))));
    let vote = b.votes.find(
      (v) => v.queue_item_id === queueItemId && v.voter_participant_id === voterParticipantId
    );
    if (vote) {
      vote.score = cleanScore;
      vote.updated_at = new Date().toISOString();
    } else {
      vote = {
        id: uuid('vote'),
        room_id: b.room.id,
        queue_item_id: queueItemId,
        voter_participant_id: voterParticipantId,
        score: cleanScore,
        created_at: new Date().toISOString(),
      };
      b.votes.push(vote);
    }

    recalcVotesForItem(b, queueItemId);
    saveDb(db, b.room.code);
    return vote;
  },

  sendReaction(roomCode: string, emoji: string, senderName?: string): ReactionEvent {
    const reaction: ReactionEvent = {
      id: uuid('rx'),
      emoji,
      senderName,
      createdAt: Date.now(),
    };
    broadcast({ type: 'reaction', roomCode: roomCode.toUpperCase(), reaction });
    return reaction;
  },

  reportUnembeddableVideo(roomCode: string, videoId: string, title?: string, singerName?: string): void {
    const db = loadDb();
    const song = db.catalog.find((s) => s.youtube_video_id === videoId);
    if (song) song.is_embeddable = false;

    const b = findBundle(db, roomCode);
    if (b) {
      const alert: BlockedVideoAlert = {
        videoId,
        title: title || song?.title || videoId,
        singerName: singerName || 'Cantor',
        timestamp: Date.now(),
      };
      b.blockedAlerts = [alert, ...b.blockedAlerts].slice(0, 5);
      saveDb(db, b.room.code);
      broadcast({ type: 'blocked_video', roomCode: b.room.code, alert });
    }
  },

  advanceStageAuto(roomId: string, expectedState: StageState): Room | null {
    const db = loadDb();
    const b = findBundle(db, roomId);
    if (!b || b.room.stage_state !== expectedState) return b?.room || null;

    if (expectedState === 'UP_NEXT') {
      const current = b.queue.find((q) => q.id === b.room.current_queue_id);
      if (current) {
        current.status = 'singing';
        current.started_at = current.started_at || new Date().toISOString();
      }
      b.room.stage_state = 'PLAYING';
      saveDb(db, b.room.code);
      return b.room;
    }

    if (expectedState === 'PLAYING') {
      const current = b.queue.find((q) => q.id === b.room.current_queue_id);
      if (current) {
        current.status = 'completed';
        current.finished_at = new Date().toISOString();
        const cat = db.catalog.find((s) => s.youtube_video_id === current.youtube_video_id);
        if (cat) cat.play_count += 1;
      }
      if (b.room.settings.voting_enabled) {
        b.room.stage_state = 'RESULTS';
        saveDb(db, b.room.code);
        return b.room;
      }
    }

    if (expectedState === 'IDLE' || expectedState === 'RESULTS' || expectedState === 'PLAYING') {
      if (!b.room.settings.auto_advance) {
        b.room.stage_state = 'IDLE';
        b.room.current_queue_id = null;
        saveDb(db, b.room.code);
        return b.room;
      }

      const next = b.queue
        .filter((q) => q.status === 'queued')
        .sort((a, b2) => a.position - b2.position)[0];

      if (next) {
        next.status = 'calling';
        compactPositions(b);
        b.room.stage_state = 'UP_NEXT';
        b.room.current_queue_id = next.id;
      } else {
        b.room.stage_state = 'IDLE';
        b.room.current_queue_id = null;
      }
      saveDb(db, b.room.code);
      return b.room;
    }

    return b.room;
  },

  hostControlStage(
    roomId: string,
    pin: string,
    action: string,
    payload: Record<string, unknown> = {}
  ): Room {
    const db = loadDb();
    const b = findBundle(db, roomId);
    if (!b) throw new Error('Sala não encontrada.');
    if (b.hostPin !== pin.trim()) throw new Error('PIN do organizador inválido.');

    const completeCurrentIfActive = () => {
      if (!b.room.current_queue_id) return;
      const cur = b.queue.find((q) => q.id === b.room.current_queue_id);
      if (cur && (cur.status === 'calling' || cur.status === 'singing')) {
        cur.status = 'completed';
        cur.finished_at = new Date().toISOString();
      }
    };

    const pickNextAndCall = () => {
      const next = b.queue
        .filter((q) => q.status === 'queued')
        .sort((a, b2) => a.position - b2.position)[0];
      if (next) {
        next.status = 'calling';
        compactPositions(b);
        b.room.stage_state = 'UP_NEXT';
        b.room.current_queue_id = next.id;
      } else {
        b.room.stage_state = 'IDLE';
        b.room.current_queue_id = null;
      }
    };

    switch (action) {
      case 'call_next':
        completeCurrentIfActive();
        pickNextAndCall();
        break;

      case 'call_specific': {
        const targetId = String(payload.queue_item_id || '');
        completeCurrentIfActive();
        const target = b.queue.find((q) => q.id === targetId);
        if (target) {
          target.status = 'calling';
          target.is_priority = true;
          compactPositions(b);
          b.room.stage_state = 'UP_NEXT';
          b.room.current_queue_id = target.id;
        }
        break;
      }

      case 'start_playing_now': {
        const cur = b.queue.find((q) => q.id === b.room.current_queue_id);
        if (cur) {
          cur.status = 'singing';
          cur.started_at = cur.started_at || new Date().toISOString();
          b.room.stage_state = 'PLAYING';
        }
        break;
      }

      case 'skip_current': {
        const cur = b.queue.find((q) => q.id === b.room.current_queue_id);
        if (cur) {
          cur.status = 'skipped';
          cur.finished_at = new Date().toISOString();
        }
        pickNextAndCall();
        break;
      }

      case 'finish_and_score': {
        const cur = b.queue.find((q) => q.id === b.room.current_queue_id);
        if (cur) {
          cur.status = 'completed';
          cur.finished_at = new Date().toISOString();
        }
        b.room.stage_state = 'RESULTS';
        break;
      }

      case 'set_state':
        b.room.stage_state = payload.stage_state as StageState;
        if (typeof payload.intermission_message === 'string') {
          b.room.intermission_message = payload.intermission_message;
        }
        break;

      case 'player_command':
        b.room.player_command = {
          ...(payload as unknown as PlayerCommand),
          timestamp: Date.now(),
        };
        break;
    }

    b.room.updated_at = new Date().toISOString();
    saveDb(db, b.room.code);
    return b.room;
  },

  hostUpdateSettings(
    roomId: string,
    pin: string,
    patch: Partial<RoomSettings>,
    rotateJoinPin = false
  ): Room {
    const db = loadDb();
    const b = findBundle(db, roomId);
    if (!b) throw new Error('Sala não encontrada.');
    if (b.hostPin !== pin.trim()) throw new Error('PIN do organizador inválido.');

    b.room.settings = { ...b.room.settings, ...patch };
    if (rotateJoinPin) b.room.join_pin = generateJoinPin();
    b.room.updated_at = new Date().toISOString();
    saveDb(db, b.room.code);
    return b.room;
  },

  hostManageQueueItem(
    roomId: string,
    pin: string,
    queueItemId: string,
    action: 'approve' | 'reject' | 'remove' | 'mark_absent'
  ): void {
    const db = loadDb();
    const b = findBundle(db, roomId);
    if (!b) throw new Error('Sala não encontrada.');
    if (b.hostPin !== pin.trim()) throw new Error('PIN do organizador inválido.');

    const item = b.queue.find((q) => q.id === queueItemId);
    if (!item) return;

    if (action === 'approve') {
      item.status = 'queued';
      item.position = 9999;
      compactPositions(b);
    } else if (action === 'reject') {
      item.status = 'rejected';
    } else if (action === 'remove') {
      b.queue = b.queue.filter((q) => q.id !== queueItemId);
      compactPositions(b);
    } else if (action === 'mark_absent') {
      item.absence_count += 1;
      if (item.absence_count >= 2) {
        item.status = 'skipped';
      } else {
        const queued = b.queue
          .filter((q) => q.status === 'queued' && q.id !== item.id)
          .sort((a, b2) => a.position - b2.position);
        const insertIdx = Math.min(item.position + 1, queued.length);
        queued.splice(insertIdx, 0, item);
        queued.forEach((q, idx) => {
          q.position = idx + 1;
        });
      }
      compactPositions(b);
    }

    saveDb(db, b.room.code);
  },

  hostReorderQueue(roomId: string, pin: string, orderedIds: string[]): void {
    const db = loadDb();
    const b = findBundle(db, roomId);
    if (!b) throw new Error('Sala não encontrada.');
    if (b.hostPin !== pin.trim()) throw new Error('PIN do organizador inválido.');

    orderedIds.forEach((id, idx) => {
      const item = b.queue.find((q) => q.id === id && q.status === 'queued');
      if (item) item.position = idx + 1;
    });
    saveDb(db, b.room.code);
  },

  hostAddManualSong(
    roomId: string,
    pin: string,
    params: {
      singerName: string;
      song: Song;
      tableLabel?: string;
      partnerName?: string;
    }
  ): QueueItem {
    const db = loadDb();
    const b = findBundle(db, roomId);
    if (!b) throw new Error('Sala não encontrada.');
    if (b.hostPin !== pin.trim()) throw new Error('PIN do organizador inválido.');

    let catSong = db.catalog.find((s) => s.youtube_video_id === params.song.youtube_video_id);
    if (!catSong) {
      catSong = { ...params.song, id: params.song.id || uuid('song') };
      db.catalog.push(catSong);
    }

    const queued = b.queue.filter((q) => q.status === 'queued');
    const newItem: QueueItem = {
      id: uuid('q'),
      room_id: b.room.id,
      participant_id: null,
      singer_name: params.singerName.trim(),
      table_label: params.tableLabel?.trim() || null,
      partner_name: params.partnerName?.trim() || null,
      song_id: catSong.id,
      youtube_video_id: catSong.youtube_video_id,
      song_title: catSong.title,
      song_artist: catSong.artist,
      thumbnail_url: catSong.thumbnail_url,
      duration_seconds: catSong.duration_seconds || 210,
      status: 'queued',
      position: queued.length + 1,
      round_number: 0,
      absence_count: 0,
      is_priority: true,
      average_score: 0,
      votes_count: 0,
      created_at: new Date().toISOString(),
    };
    b.queue.push(newItem);
    compactPositions(b);
    saveDb(db, b.room.code);
    return newItem;
  },

  hostToggleBan(roomId: string, pin: string, participantId: string, banned: boolean): void {
    const db = loadDb();
    const b = findBundle(db, roomId);
    if (!b) throw new Error('Sala não encontrada.');
    if (b.hostPin !== pin.trim()) throw new Error('PIN do organizador inválido.');

    const p = b.participants.find((x) => x.id === participantId);
    if (p) p.is_banned = banned;
    if (banned) {
      b.queue = b.queue.filter(
        (q) =>
          !(
            q.participant_id === participantId &&
            (q.status === 'pending_approval' || q.status === 'queued')
          )
      );
      compactPositions(b);
    }
    saveDb(db, b.room.code);
  },

  hostMaintenance(
    roomId: string,
    pin: string,
    action: 'clear_queue' | 'reset_ranking' | 'new_night' | 'close_event'
  ): void {
    const db = loadDb();
    const b = findBundle(db, roomId);
    if (!b) throw new Error('Sala não encontrada.');
    if (b.hostPin !== pin.trim()) throw new Error('PIN do organizador inválido.');

    if (action === 'clear_queue') {
      b.queue = b.queue.filter((q) => q.status !== 'pending_approval' && q.status !== 'queued');
    } else if (action === 'reset_ranking') {
      b.votes = [];
      b.queue.forEach((q) => {
        q.average_score = 0;
        q.votes_count = 0;
      });
    } else if (action === 'new_night') {
      b.votes = [];
      b.queue = [];
      b.room.stage_state = 'IDLE';
      b.room.current_queue_id = null;
      b.room.status = 'active';
      b.room.join_pin = generateJoinPin();
      b.blockedAlerts = [];
    } else if (action === 'close_event') {
      b.room.status = 'closed';
      b.room.stage_state = 'IDLE';
      b.room.current_queue_id = null;
    }

    saveDb(db, b.room.code);
  },

  createPlaylist(roomCode: string, name: string, songIds: string[]): Playlist {
    const db = loadDb();
    const b = findBundle(db, roomCode);
    if (!b) throw new Error('Sala não encontrada.');
    const pl: Playlist = {
      id: uuid('pl'),
      room_id: b.room.id,
      name: name.trim(),
      song_ids: songIds,
      created_at: new Date().toISOString(),
    };
    b.playlists.push(pl);
    saveDb(db, b.room.code);
    return pl;
  },

  clearBlockedAlerts(roomCode: string): void {
    const db = loadDb();
    const b = findBundle(db, roomCode);
    if (!b) return;
    b.blockedAlerts = [];
    saveDb(db, b.room.code);
  },
};
