import { DEFAULT_SHOW_PLAYLISTS, SEED_CATALOG } from '../data/seedCatalog';
import { demoStore } from '../lib/demoStore';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import type {
  BlockedVideoAlert,
  Participant,
  Playlist,
  QueueItem,
  QuotaStatus,
  Room,
  RoomSettings,
  Song,
  StageState,
  Vote,
} from '../types/karaoke';

export function isDemoMode(roomCode?: string): boolean {
  if (!isSupabaseConfigured || !supabase) return true;
  if (roomCode && roomCode.toUpperCase().startsWith('DEMO-')) return true;
  return false;
}

export function getOrCreateDeviceToken(roomCode: string): string {
  const key = `palcolivre_device_${roomCode.toUpperCase()}`;
  let existing = localStorage.getItem(key);
  if (!existing) {
    existing =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `dev-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    localStorage.setItem(key, existing);
  }
  return existing;
}

export function getSavedParticipant(roomCode: string): Participant | null {
  try {
    const raw = localStorage.getItem(`palcolivre_part_${roomCode.toUpperCase()}`);
    return raw ? (JSON.parse(raw) as Participant) : null;
  } catch {
    return null;
  }
}

export function saveParticipantLocal(roomCode: string, participant: Participant): void {
  localStorage.setItem(`palcolivre_part_${roomCode.toUpperCase()}`, JSON.stringify(participant));
}

export function getSavedHostPin(roomCode: string): string | null {
  return sessionStorage.getItem(`palcolivre_pin_${roomCode.toUpperCase()}`);
}

export function saveHostPin(roomCode: string, pin: string): void {
  sessionStorage.setItem(`palcolivre_pin_${roomCode.toUpperCase()}`, pin);
}

export function clearHostPin(roomCode: string): void {
  sessionStorage.removeItem(`palcolivre_pin_${roomCode.toUpperCase()}`);
}

export interface RoomSnapshot {
  room: Room;
  participants: Participant[];
  queue: QueueItem[];
  votes: Vote[];
  playlists: Playlist[];
  blockedAlerts: BlockedVideoAlert[];
}

const LEGACY_PLACEHOLDER_IDS = new Set([
  'ePjtnSPFWK8', 'fWNaR-rxAic', '3sN0qG2qG7M', 'K4DyBUG242c', '8Z1eMy2FoX4',
  'YqeW9_5kURI', 'JGwWNGJdvx8', 'kJQP7kiw5Fk', '9bZkp7q19f0', 'hT_nvWreIhg',
  'OPf0YbXqDm0', 'YQHsXMglC9A', '2Vv-BfVoq4g', 'CevxZvSJLk8', 'fJ9rUzIMcZQ',
  'dQw4w9WgXcQ', 'ktvTqknDobU', 'RgKAFK5djSk', '60ItHLz5WEA', 'SlPhMPnQ58k',
  'lp-EO5I60KA', '450p7goxZqg', 'RBumgq5yVrA', '09R8_2nJtjg', 'pRpeEdMmmQ0',
  'IcrbM1l_BoI', 'LsoLEjrDogU', 'uelHwf8o7_U', 'ptKq6_n9z3k', 'X2WH8mHJnhM',
  'QJO3ROT-A4E', 'nfWlot6h_JM', 'uelHwf8o7_A', '3AtDnEC4zak', 'JRfuAukYTKg',
  '0KSOMA3QBU0',
]);

export const karaokeService = {
  async fetchCatalog(): Promise<Song[]> {
    if (!isSupabaseConfigured || !supabase) {
      return demoStore.getCatalog();
    }
    const { data, error } = await supabase
      .from('songs_catalog')
      .select('*')
      .eq('is_embeddable', true)
      .order('play_count', { ascending: false })
      .limit(300);

    if (error || !data || data.length === 0) {
      return SEED_CATALOG;
    }
    const valid: Song[] = (data as Song[])
      .filter((s) => !LEGACY_PLACEHOLDER_IDS.has(s.youtube_video_id))
      .map((s) => ({ ...s, source: 'catalog' }));

    // Mescla com SEED_CATALOG verificado para garantir clássicos reais no ar
    const seen = new Set(valid.map((s) => s.youtube_video_id));
    for (const s of SEED_CATALOG) {
      if (!seen.has(s.youtube_video_id)) {
        seen.add(s.youtube_video_id);
        valid.push(s);
      }
    }
    return valid;
  },

  async fetchQuotaStatus(): Promise<QuotaStatus> {
    if (!isSupabaseConfigured || !supabase) {
      return demoStore.getQuota();
    }
    const today = new Date().toISOString().slice(0, 10);
    const { data } = await supabase
      .from('quota_log')
      .select('*')
      .eq('day', today)
      .maybeSingle();

    return {
      day: today,
      search_calls: (data as { search_calls?: number } | null)?.search_calls || 0,
      limit: 90,
    };
  },

  async createRoom(
    code: string,
    name: string,
    hostPin: string,
    settings?: Partial<RoomSettings>
  ): Promise<Room> {
    if (isDemoMode(code)) {
      return demoStore.createRoom(code, name, hostPin, settings);
    }
    const { data, error } = await supabase!.rpc('create_room', {
      p_code: code.toUpperCase().trim(),
      p_name: name.trim(),
      p_host_pin: hostPin.trim(),
      p_settings: settings || null,
    });
    if (error) throw new Error(error.message);
    return data as Room;
  },

  async fetchRoomSnapshot(roomCode: string): Promise<RoomSnapshot | null> {
    const clean = roomCode.toUpperCase().trim();
    if (isDemoMode(clean)) {
      if (clean === 'DEMO-2026') demoStore.ensureDemoRoom();
      return demoStore.getRoomSnapshot(clean);
    }

    const { data: room, error } = await supabase!
      .from('rooms')
      .select('*')
      .eq('code', clean)
      .maybeSingle();

    if (error || !room) return null;

    const [pRes, qRes, vRes, plRes] = await Promise.all([
      supabase!.from('participants').select('*').eq('room_id', room.id).order('created_at'),
      supabase!
        .from('queue_items')
        .select('*')
        .eq('room_id', room.id)
        .order('position', { ascending: true })
        .order('created_at', { ascending: true }),
      supabase!.from('votes').select('*').eq('room_id', room.id),
      supabase!.from('playlists').select('*, playlist_items(song_id, sort_order)').eq('room_id', room.id),
    ]);

    const playlists: Playlist[] =
      plRes.data && plRes.data.length > 0
        ? plRes.data.map((pl) => ({
            id: pl.id,
            room_id: pl.room_id,
            name: pl.name,
            song_ids: ((pl.playlist_items as { song_id: string; sort_order: number }[]) || [])
              .sort((a, b) => a.sort_order - b.sort_order)
              .map((x) => x.song_id),
            created_at: pl.created_at,
          }))
        : DEFAULT_SHOW_PLAYLISTS.map((pl) => ({
            ...pl,
            room_id: room.id,
            created_at: room.created_at,
          }));

    return {
      room: room as Room,
      participants: (pRes.data || []) as Participant[],
      queue: (qRes.data || []) as QueueItem[],
      votes: (vRes.data || []) as Vote[],
      playlists,
      blockedAlerts: [],
    };
  },

  async verifyHostPin(roomCode: string, pin: string): Promise<boolean> {
    if (isDemoMode(roomCode)) {
      return demoStore.verifyHostPin(roomCode, pin);
    }
    const { data, error } = await supabase!.rpc('verify_host_pin', {
      p_room_code: roomCode.toUpperCase().trim(),
      p_pin: pin.trim(),
    });
    if (error) return false;
    return Boolean(data);
  },

  async joinRoom(
    roomCode: string,
    displayName: string,
    avatar: string,
    tableLabel?: string,
    joinPin?: string
  ): Promise<Participant> {
    const token = getOrCreateDeviceToken(roomCode);
    let participant: Participant;

    if (isDemoMode(roomCode)) {
      participant = demoStore.joinParticipant(
        roomCode,
        token,
        displayName,
        avatar,
        tableLabel,
        joinPin
      );
    } else {
      // Tenta autenticação anônima silenciosa se habilitada no Supabase
      try {
        const { data: sessionData } = await supabase!.auth.getSession();
        if (!sessionData.session) {
          await supabase!.auth.signInAnonymously();
        }
      } catch {
        // Continua usando device_token se Anonymous Sign-In estiver desabilitado
      }

      const { data, error } = await supabase!.rpc('join_room_participant', {
        p_room_code: roomCode.toUpperCase().trim(),
        p_device_token: token,
        p_display_name: displayName.trim(),
        p_avatar: avatar,
        p_table_label: tableLabel?.trim() || null,
        p_join_pin: joinPin?.trim() || null,
      });
      if (error) throw new Error(error.message);
      participant = data as Participant;
    }

    saveParticipantLocal(roomCode, participant);
    return participant;
  },

  async requestSong(
    room: Room,
    participantId: string,
    song: Song,
    partnerName?: string
  ): Promise<QueueItem> {
    if (isDemoMode(room.code)) {
      return demoStore.requestSong({
        roomId: room.id,
        participantId,
        song,
        partnerName,
      });
    }
    const { data, error } = await supabase!.rpc('request_song', {
      p_room_id: room.id,
      p_participant_id: participantId,
      p_youtube_video_id: song.youtube_video_id,
      p_song_title: song.title,
      p_song_artist: song.artist,
      p_thumbnail_url: song.thumbnail_url,
      p_duration_seconds: song.duration_seconds || 210,
      p_category: song.category || 'Outros',
      p_partner_name: partnerName?.trim() || null,
    });
    if (error) throw new Error(error.message);
    return data as QueueItem;
  },

  async cancelOwnRequest(roomCode: string, queueItemId: string, participantId: string): Promise<void> {
    if (isDemoMode(roomCode)) {
      demoStore.cancelOwnRequest(roomCode, queueItemId, participantId);
      return;
    }
    const { error } = await supabase!.rpc('cancel_own_request', {
      p_queue_item_id: queueItemId,
      p_participant_id: participantId,
    });
    if (error) throw new Error(error.message);
  },

  async castVote(
    roomCode: string,
    queueItemId: string,
    voterParticipantId: string,
    score: number
  ): Promise<Vote> {
    if (isDemoMode(roomCode)) {
      return demoStore.castVote(roomCode, queueItemId, voterParticipantId, score);
    }
    const { data, error } = await supabase!.rpc('cast_vote', {
      p_queue_item_id: queueItemId,
      p_voter_participant_id: voterParticipantId,
      p_score: score,
    });
    if (error) throw new Error(error.message);
    return data as Vote;
  },

  async reportUnembeddableVideo(
    roomCode: string,
    videoId: string,
    title?: string,
    singerName?: string
  ): Promise<void> {
    if (isDemoMode(roomCode)) {
      demoStore.reportUnembeddableVideo(roomCode, videoId, title, singerName);
      return;
    }
    await supabase!.rpc('report_unembeddable_video', {
      p_youtube_video_id: videoId,
    });
  },

  async advanceStageAuto(room: Room, expectedState: StageState): Promise<void> {
    if (isDemoMode(room.code)) {
      demoStore.advanceStageAuto(room.id, expectedState);
      return;
    }
    await supabase!.rpc('advance_stage_auto', {
      p_room_id: room.id,
      p_expected_state: expectedState,
    });
  },

  async hostControlStage(
    room: Room,
    pin: string,
    action: string,
    payload: Record<string, unknown> = {}
  ): Promise<void> {
    if (isDemoMode(room.code)) {
      demoStore.hostControlStage(room.id, pin, action, payload);
      return;
    }
    const { error } = await supabase!.rpc('host_control_stage', {
      p_room_id: room.id,
      p_pin: pin,
      p_action: action,
      p_payload: payload,
    });
    if (error) throw new Error(error.message);
  },

  async hostUpdateSettings(
    room: Room,
    pin: string,
    patch: Partial<RoomSettings>,
    rotateJoinPin = false
  ): Promise<void> {
    if (isDemoMode(room.code)) {
      demoStore.hostUpdateSettings(room.id, pin, patch, rotateJoinPin);
      return;
    }
    const { error } = await supabase!.rpc('host_update_settings', {
      p_room_id: room.id,
      p_pin: pin,
      p_settings: patch,
      p_rotate_join_pin: rotateJoinPin,
    });
    if (error) throw new Error(error.message);
  },

  async hostManageQueueItem(
    room: Room,
    pin: string,
    queueItemId: string,
    action: 'approve' | 'reject' | 'remove' | 'mark_absent'
  ): Promise<void> {
    if (isDemoMode(room.code)) {
      demoStore.hostManageQueueItem(room.id, pin, queueItemId, action);
      return;
    }
    const { error } = await supabase!.rpc('host_manage_queue_item', {
      p_room_id: room.id,
      p_pin: pin,
      p_queue_item_id: queueItemId,
      p_action: action,
    });
    if (error) throw new Error(error.message);
  },

  async hostReorderQueue(room: Room, pin: string, orderedIds: string[]): Promise<void> {
    if (isDemoMode(room.code)) {
      demoStore.hostReorderQueue(room.id, pin, orderedIds);
      return;
    }
    const { error } = await supabase!.rpc('host_reorder_queue', {
      p_room_id: room.id,
      p_pin: pin,
      p_ordered_ids: orderedIds,
    });
    if (error) throw new Error(error.message);
  },

  async hostAddManualSong(
    room: Room,
    pin: string,
    params: { singerName: string; song: Song; tableLabel?: string; partnerName?: string }
  ): Promise<void> {
    if (isDemoMode(room.code)) {
      demoStore.hostAddManualSong(room.id, pin, params);
      return;
    }
    const { error } = await supabase!.rpc('host_add_manual_song', {
      p_room_id: room.id,
      p_pin: pin,
      p_singer_name: params.singerName,
      p_youtube_video_id: params.song.youtube_video_id,
      p_song_title: params.song.title,
      p_song_artist: params.song.artist,
      p_thumbnail_url: params.song.thumbnail_url,
      p_duration_seconds: params.song.duration_seconds || 210,
      p_table_label: params.tableLabel || null,
      p_partner_name: params.partnerName || null,
    });
    if (error) throw new Error(error.message);
  },

  async hostToggleBan(
    room: Room,
    pin: string,
    participantId: string,
    banned: boolean
  ): Promise<void> {
    if (isDemoMode(room.code)) {
      demoStore.hostToggleBan(room.id, pin, participantId, banned);
      return;
    }
    const { error } = await supabase!.rpc('host_toggle_ban', {
      p_room_id: room.id,
      p_pin: pin,
      p_participant_id: participantId,
      p_banned: banned,
    });
    if (error) throw new Error(error.message);
  },

  async hostMaintenance(
    room: Room,
    pin: string,
    action: 'clear_queue' | 'reset_ranking' | 'new_night' | 'close_event'
  ): Promise<void> {
    if (isDemoMode(room.code)) {
      demoStore.hostMaintenance(room.id, pin, action);
      return;
    }
    const { error } = await supabase!.rpc('host_maintenance', {
      p_room_id: room.id,
      p_pin: pin,
      p_action: action,
    });
    if (error) throw new Error(error.message);
  },
};
