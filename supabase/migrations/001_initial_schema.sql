-- ============================================================================
-- PalcoLivre — Karaokê Profissional (100% Gratuito / Supabase Free)
-- Migration 001: Schema inicial idempotente, índices, triggers, RLS e RPCs
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE EXTENSION IF NOT EXISTS unaccent;

-- ----------------------------------------------------------------------------
-- Função utilitária de normalização (sem acentos, minúscula, sem sufixos)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.normalize_song_text(input_text TEXT)
RETURNS TEXT
LANGUAGE sql
STABLE
SET search_path = public, extensions
AS $$
  SELECT trim(
    regexp_replace(
      regexp_replace(
        lower(unaccent(coalesce(input_text, ''))),
        '\b(karaoke|playback|letra|lyrics|instrumental|oficial|official|hd|4k|ao vivo|versao|version)\b',
        ' ',
        'g'
      ),
      '[^a-z0-9]+',
      ' ',
      'g'
    )
  );
$$;

-- ----------------------------------------------------------------------------
-- 1. Tabelas Principais
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.rooms (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'closed')),
  join_pin TEXT,
  stage_state TEXT NOT NULL DEFAULT 'IDLE' CHECK (
    stage_state IN ('IDLE', 'UP_NEXT', 'PLAYING', 'RESULTS', 'INTERMISSION', 'RANKING')
  ),
  current_queue_id UUID,
  player_command JSONB NOT NULL DEFAULT '{"action":"none","timestamp":0}'::jsonb,
  intermission_message TEXT NOT NULL DEFAULT 'Voltamos em 5 minutos — Aproveite o bar!',
  settings JSONB NOT NULL DEFAULT '{
    "fair_queue": true,
    "max_pending_per_user": 2,
    "auto_advance": true,
    "moderation_enabled": false,
    "voting_enabled": true,
    "min_votes_for_ranking": 1,
    "up_next_seconds": 12,
    "results_seconds": 10,
    "show_qr_on_tv": true,
    "requests_paused": false,
    "require_join_pin": false,
    "blocked_words": ["palavrao", "ofensa"]
  }'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Segredo do KJ isolado (sem policy SELECT pública — nunca exposto ao frontend)
CREATE TABLE IF NOT EXISTS public.room_secrets (
  room_id UUID PRIMARY KEY REFERENCES public.rooms(id) ON DELETE CASCADE,
  host_pin_hash TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.participants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id UUID NOT NULL REFERENCES public.rooms(id) ON DELETE CASCADE,
  auth_uid UUID,
  device_token TEXT NOT NULL,
  display_name TEXT NOT NULL,
  table_label TEXT,
  avatar TEXT NOT NULL DEFAULT '🎤',
  is_host BOOLEAN NOT NULL DEFAULT false,
  is_banned BOOLEAN NOT NULL DEFAULT false,
  last_seen_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (room_id, device_token)
);

CREATE TABLE IF NOT EXISTS public.songs_catalog (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  youtube_video_id TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  artist TEXT NOT NULL,
  normalized_title TEXT NOT NULL DEFAULT '',
  thumbnail_url TEXT NOT NULL,
  duration_seconds INT NOT NULL DEFAULT 210,
  category TEXT NOT NULL DEFAULT 'Outros',
  is_embeddable BOOLEAN NOT NULL DEFAULT true,
  play_count INT NOT NULL DEFAULT 0,
  last_played_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.queue_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id UUID NOT NULL REFERENCES public.rooms(id) ON DELETE CASCADE,
  participant_id UUID REFERENCES public.participants(id) ON DELETE SET NULL,
  singer_name TEXT NOT NULL,
  table_label TEXT,
  partner_name TEXT,
  song_id UUID REFERENCES public.songs_catalog(id) ON DELETE SET NULL,
  youtube_video_id TEXT NOT NULL,
  song_title TEXT NOT NULL,
  song_artist TEXT NOT NULL,
  thumbnail_url TEXT NOT NULL,
  duration_seconds INT NOT NULL DEFAULT 210,
  status TEXT NOT NULL DEFAULT 'queued' CHECK (
    status IN ('pending_approval', 'queued', 'calling', 'singing', 'completed', 'skipped', 'rejected')
  ),
  position INT NOT NULL DEFAULT 0,
  round_number INT NOT NULL DEFAULT 0,
  absence_count INT NOT NULL DEFAULT 0,
  is_priority BOOLEAN NOT NULL DEFAULT false,
  average_score NUMERIC(4,2) NOT NULL DEFAULT 0,
  votes_count INT NOT NULL DEFAULT 0,
  started_at TIMESTAMPTZ,
  finished_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- FK opcional rooms.current_queue_id -> queue_items.id (idempotente)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'fk_rooms_current_queue_item'
  ) THEN
    ALTER TABLE public.rooms
      ADD CONSTRAINT fk_rooms_current_queue_item
      FOREIGN KEY (current_queue_id)
      REFERENCES public.queue_items(id)
      ON DELETE SET NULL;
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS public.votes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id UUID NOT NULL REFERENCES public.rooms(id) ON DELETE CASCADE,
  queue_item_id UUID NOT NULL REFERENCES public.queue_items(id) ON DELETE CASCADE,
  voter_participant_id UUID NOT NULL REFERENCES public.participants(id) ON DELETE CASCADE,
  score NUMERIC(4,2) NOT NULL CHECK (score >= 0 AND score <= 10),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (queue_item_id, voter_participant_id)
);

CREATE TABLE IF NOT EXISTS public.search_cache (
  query_normalized TEXT PRIMARY KEY,
  results JSONB NOT NULL DEFAULT '[]'::jsonb,
  expires_at TIMESTAMPTZ NOT NULL
);

CREATE TABLE IF NOT EXISTS public.quota_log (
  day DATE PRIMARY KEY DEFAULT CURRENT_DATE,
  search_calls INT NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.playlists (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id UUID NOT NULL REFERENCES public.rooms(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.playlist_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  playlist_id UUID NOT NULL REFERENCES public.playlists(id) ON DELETE CASCADE,
  song_id UUID NOT NULL REFERENCES public.songs_catalog(id) ON DELETE CASCADE,
  sort_order INT NOT NULL DEFAULT 0,
  UNIQUE (playlist_id, song_id)
);

-- ----------------------------------------------------------------------------
-- 2. Índices de Performance e Integridade
-- ----------------------------------------------------------------------------

CREATE INDEX IF NOT EXISTS idx_songs_normalized_trgm
  ON public.songs_catalog USING gin (normalized_title gin_trgm_ops);

CREATE INDEX IF NOT EXISTS idx_songs_category
  ON public.songs_catalog (category, play_count DESC);

CREATE INDEX IF NOT EXISTS idx_participants_room
  ON public.participants (room_id);

CREATE INDEX IF NOT EXISTS idx_queue_room_status_pos
  ON public.queue_items (room_id, status, position ASC, created_at ASC);

CREATE INDEX IF NOT EXISTS idx_votes_queue_item
  ON public.votes (queue_item_id);

-- Índice único parcial: impede 2 pedidos ativos do mesmo vídeo na mesma sala
CREATE UNIQUE INDEX IF NOT EXISTS idx_queue_active_unique_video
  ON public.queue_items (room_id, youtube_video_id)
  WHERE status IN ('pending_approval', 'queued', 'calling', 'singing');

-- ----------------------------------------------------------------------------
-- 3. Triggers
-- ----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.trg_set_normalized_song_title()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.normalized_title := public.normalize_song_text(NEW.title || ' ' || NEW.artist);
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_songs_normalize ON public.songs_catalog;
CREATE TRIGGER trg_songs_normalize
  BEFORE INSERT OR UPDATE OF title, artist ON public.songs_catalog
  FOR EACH ROW EXECUTE FUNCTION public.trg_set_normalized_song_title();

CREATE OR REPLACE FUNCTION public.trg_touch_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_rooms_updated_at ON public.rooms;
CREATE TRIGGER trg_rooms_updated_at
  BEFORE UPDATE ON public.rooms
  FOR EACH ROW EXECUTE FUNCTION public.trg_touch_updated_at();

DROP TRIGGER IF EXISTS trg_votes_updated_at ON public.votes;
CREATE TRIGGER trg_votes_updated_at
  BEFORE UPDATE ON public.votes
  FOR EACH ROW EXECUTE FUNCTION public.trg_touch_updated_at();

-- Bloqueia auto-voto e voto de usuário banido no nível do banco
CREATE OR REPLACE FUNCTION public.trg_validate_vote()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_singer_id UUID;
  v_is_banned BOOLEAN;
BEGIN
  SELECT participant_id INTO v_singer_id
    FROM public.queue_items WHERE id = NEW.queue_item_id;

  IF v_singer_id IS NOT NULL AND v_singer_id = NEW.voter_participant_id THEN
    RAISE EXCEPTION 'O cantor não pode votar na própria apresentação.';
  END IF;

  SELECT is_banned INTO v_is_banned
    FROM public.participants WHERE id = NEW.voter_participant_id;

  IF coalesce(v_is_banned, false) THEN
    RAISE EXCEPTION 'Participante bloqueado nesta sala.';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_prevent_self_vote ON public.votes;
CREATE TRIGGER trg_prevent_self_vote
  BEFORE INSERT OR UPDATE ON public.votes
  FOR EACH ROW EXECUTE FUNCTION public.trg_validate_vote();

-- Recalcula média e contagem de votos em queue_items automaticamente
CREATE OR REPLACE FUNCTION public.trg_recalc_queue_item_score()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_item_id UUID;
  v_avg NUMERIC(4,2);
  v_count INT;
BEGIN
  v_item_id := COALESCE(NEW.queue_item_id, OLD.queue_item_id);

  SELECT COALESCE(ROUND(AVG(score), 2), 0), COUNT(*)::int
    INTO v_avg, v_count
    FROM public.votes
    WHERE queue_item_id = v_item_id;

  UPDATE public.queue_items
    SET average_score = v_avg,
        votes_count = v_count
    WHERE id = v_item_id;

  RETURN COALESCE(NEW, OLD);
END;
$$;

DROP TRIGGER IF EXISTS trg_recalc_queue_score ON public.votes;
CREATE TRIGGER trg_recalc_queue_score
  AFTER INSERT OR UPDATE OR DELETE ON public.votes
  FOR EACH ROW EXECUTE FUNCTION public.trg_recalc_queue_item_score();

-- ----------------------------------------------------------------------------
-- 4. Helpers Internos de Autorização do KJ (PIN)
-- ----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public._assert_host_pin(p_room_id UUID, p_pin TEXT)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_hash TEXT;
BEGIN
  SELECT host_pin_hash INTO v_hash
    FROM public.room_secrets
    WHERE room_id = p_room_id;

  IF v_hash IS NULL OR p_pin IS NULL OR crypt(p_pin, v_hash) <> v_hash THEN
    RAISE EXCEPTION 'PIN do organizador inválido.';
  END IF;
END;
$$;

-- Reordena posições sequenciais dos itens ativos (queued) de uma sala
CREATE OR REPLACE FUNCTION public._compact_queue_positions(p_room_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  WITH ordered AS (
    SELECT id, ROW_NUMBER() OVER (ORDER BY position ASC, created_at ASC) AS rn
    FROM public.queue_items
    WHERE room_id = p_room_id AND status = 'queued'
  )
  UPDATE public.queue_items qi
    SET position = ordered.rn
    FROM ordered
    WHERE qi.id = ordered.id;
END;
$$;

-- ----------------------------------------------------------------------------
-- 5. RPCs Públicas e Administrativas (SECURITY DEFINER)
-- ----------------------------------------------------------------------------

-- Criar nova sala
CREATE OR REPLACE FUNCTION public.create_room(
  p_code TEXT,
  p_name TEXT,
  p_host_pin TEXT,
  p_settings JSONB DEFAULT NULL
)
RETURNS public.rooms
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_code TEXT := upper(trim(p_code));
  v_room public.rooms;
  v_join_pin TEXT := lpad((floor(random() * 9000) + 1000)::int::text, 4, '0');
BEGIN
  IF length(v_code) < 3 THEN
    RAISE EXCEPTION 'Código da sala deve ter pelo menos 3 caracteres.';
  END IF;
  IF length(trim(coalesce(p_host_pin, ''))) < 4 THEN
    RAISE EXCEPTION 'PIN do KJ deve ter pelo menos 4 dígitos.';
  END IF;

  IF p_settings IS NULL THEN
    INSERT INTO public.rooms (code, name, join_pin)
    VALUES (v_code, trim(p_name), v_join_pin)
    RETURNING * INTO v_room;
  ELSE
    INSERT INTO public.rooms (code, name, join_pin, settings)
    VALUES (v_code, trim(p_name), v_join_pin, p_settings)
    RETURNING * INTO v_room;
  END IF;

  INSERT INTO public.room_secrets (room_id, host_pin_hash)
  VALUES (v_room.id, crypt(trim(p_host_pin), gen_salt('bf')));

  RETURN v_room;
END;
$$;

-- Verificar PIN do KJ
CREATE OR REPLACE FUNCTION public.verify_host_pin(p_room_code TEXT, p_pin TEXT)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_room_id UUID;
  v_hash TEXT;
BEGIN
  SELECT id INTO v_room_id FROM public.rooms WHERE code = upper(trim(p_room_code));
  IF v_room_id IS NULL THEN
    RETURN false;
  END IF;
  SELECT host_pin_hash INTO v_hash FROM public.room_secrets WHERE room_id = v_room_id;
  IF v_hash IS NULL OR p_pin IS NULL THEN
    RETURN false;
  END IF;
  RETURN crypt(trim(p_pin), v_hash) = v_hash;
END;
$$;

-- Entrar na sala como participante (sem conta / sem PII)
CREATE OR REPLACE FUNCTION public.join_room_participant(
  p_room_code TEXT,
  p_device_token TEXT,
  p_display_name TEXT,
  p_avatar TEXT,
  p_table_label TEXT DEFAULT NULL,
  p_join_pin TEXT DEFAULT NULL
)
RETURNS public.participants
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_room public.rooms;
  v_participant public.participants;
  v_clean_name TEXT := trim(coalesce(p_display_name, ''));
BEGIN
  SELECT * INTO v_room FROM public.rooms WHERE code = upper(trim(p_room_code));
  IF v_room.id IS NULL THEN
    RAISE EXCEPTION 'Sala não encontrada.';
  END IF;
  IF v_room.status = 'closed' THEN
    RAISE EXCEPTION 'Esta sala já foi encerrada.';
  END IF;
  IF length(v_clean_name) < 2 THEN
    RAISE EXCEPTION 'Informe um nome ou apelido com pelo menos 2 letras.';
  END IF;

  IF COALESCE((v_room.settings->>'require_join_pin')::boolean, false)
     AND v_room.join_pin IS NOT NULL
     AND trim(coalesce(p_join_pin, '')) <> v_room.join_pin THEN
    RAISE EXCEPTION 'PIN da noite incorreto. Confira o código no Telão.';
  END IF;

  INSERT INTO public.participants (
    room_id, auth_uid, device_token, display_name, table_label, avatar, last_seen_at
  )
  VALUES (
    v_room.id, auth.uid(), trim(p_device_token), v_clean_name, nullif(trim(coalesce(p_table_label, '')), ''), coalesce(p_avatar, '🎤'), now()
  )
  ON CONFLICT (room_id, device_token) DO UPDATE
    SET display_name = EXCLUDED.display_name,
        table_label = COALESCE(EXCLUDED.table_label, public.participants.table_label),
        avatar = EXCLUDED.avatar,
        last_seen_at = now()
  RETURNING * INTO v_participant;

  IF v_participant.is_banned THEN
    RAISE EXCEPTION 'Você foi bloqueado pelo organizador nesta sala.';
  END IF;

  RETURN v_participant;
END;
$$;

-- Pedir música (transacional: valida ban, pausa, limite, duplicidade e fila justa)
CREATE OR REPLACE FUNCTION public.request_song(
  p_room_id UUID,
  p_participant_id UUID,
  p_youtube_video_id TEXT,
  p_song_title TEXT,
  p_song_artist TEXT,
  p_thumbnail_url TEXT,
  p_duration_seconds INT DEFAULT 210,
  p_category TEXT DEFAULT 'Outros',
  p_partner_name TEXT DEFAULT NULL
)
RETURNS public.queue_items
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_room public.rooms;
  v_participant public.participants;
  v_song_id UUID;
  v_active_count INT;
  v_completed_count INT;
  v_max_pending INT;
  v_fair_queue BOOLEAN;
  v_moderation BOOLEAN;
  v_round_no INT;
  v_insert_pos INT;
  v_item public.queue_items;
BEGIN
  SELECT * INTO v_room FROM public.rooms WHERE id = p_room_id;
  IF v_room.id IS NULL OR v_room.status = 'closed' THEN
    RAISE EXCEPTION 'Sala indisponível ou encerrada.';
  END IF;

  IF COALESCE((v_room.settings->>'requests_paused')::boolean, false) THEN
    RAISE EXCEPTION 'Novos pedidos estão pausados no momento.';
  END IF;

  SELECT * INTO v_participant FROM public.participants WHERE id = p_participant_id AND room_id = p_room_id;
  IF v_participant.id IS NULL THEN
    RAISE EXCEPTION 'Participante não encontrado nesta sala.';
  END IF;
  IF v_participant.is_banned THEN
    RAISE EXCEPTION 'Você foi bloqueado pelo organizador nesta sala.';
  END IF;

  v_max_pending := COALESCE((v_room.settings->>'max_pending_per_user')::int, 2);
  v_fair_queue := COALESCE((v_room.settings->>'fair_queue')::boolean, true);
  v_moderation := COALESCE((v_room.settings->>'moderation_enabled')::boolean, false);

  SELECT COUNT(*)::int INTO v_active_count
    FROM public.queue_items
    WHERE room_id = p_room_id
      AND participant_id = p_participant_id
      AND status IN ('pending_approval', 'queued', 'calling', 'singing');

  IF v_active_count >= v_max_pending THEN
    RAISE EXCEPTION 'Você já atingiu o limite de % música(s) na fila.', v_max_pending;
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.queue_items
    WHERE room_id = p_room_id
      AND youtube_video_id = trim(p_youtube_video_id)
      AND status IN ('pending_approval', 'queued', 'calling', 'singing')
  ) THEN
    RAISE EXCEPTION 'Esta música já está na fila desta sala.';
  END IF;

  -- Upsert no catálogo local para economizar cota futura
  INSERT INTO public.songs_catalog (
    youtube_video_id, title, artist, thumbnail_url, duration_seconds, category, is_embeddable
  )
  VALUES (
    trim(p_youtube_video_id), trim(p_song_title), trim(p_song_artist), p_thumbnail_url,
    GREATEST(30, coalesce(p_duration_seconds, 210)), coalesce(p_category, 'Outros'), true
  )
  ON CONFLICT (youtube_video_id) DO UPDATE
    SET play_count = public.songs_catalog.play_count
  RETURNING id INTO v_song_id;

  SELECT COUNT(*)::int INTO v_completed_count
    FROM public.queue_items
    WHERE room_id = p_room_id
      AND participant_id = p_participant_id
      AND status = 'completed';

  v_round_no := v_completed_count + v_active_count;

  -- Calcula posição justa (Round-Robin)
  IF v_fair_queue THEN
    SELECT COALESCE(MIN(position), (SELECT COALESCE(MAX(position), 0) + 1 FROM public.queue_items WHERE room_id = p_room_id AND status = 'queued'))
      INTO v_insert_pos
      FROM public.queue_items
      WHERE room_id = p_room_id
        AND status = 'queued'
        AND round_number > v_round_no;

    UPDATE public.queue_items
      SET position = position + 1
      WHERE room_id = p_room_id
        AND status = 'queued'
        AND position >= v_insert_pos;
  ELSE
    SELECT COALESCE(MAX(position), 0) + 1 INTO v_insert_pos
      FROM public.queue_items
      WHERE room_id = p_room_id AND status = 'queued';
  END IF;

  INSERT INTO public.queue_items (
    room_id, participant_id, singer_name, table_label, partner_name,
    song_id, youtube_video_id, song_title, song_artist, thumbnail_url,
    duration_seconds, status, position, round_number
  )
  VALUES (
    p_room_id, p_participant_id, v_participant.display_name, v_participant.table_label,
    nullif(trim(coalesce(p_partner_name, '')), ''),
    v_song_id, trim(p_youtube_video_id), trim(p_song_title), trim(p_song_artist),
    p_thumbnail_url, GREATEST(30, coalesce(p_duration_seconds, 210)),
    CASE WHEN v_moderation THEN 'pending_approval' ELSE 'queued' END,
    v_insert_pos,
    v_round_no
  )
  RETURNING * INTO v_item;

  PERFORM public._compact_queue_positions(p_room_id);
  RETURN v_item;
END;
$$;

-- Cancelar próprio pedido pendente ou na fila
CREATE OR REPLACE FUNCTION public.cancel_own_request(
  p_queue_item_id UUID,
  p_participant_id UUID
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_room_id UUID;
BEGIN
  SELECT room_id INTO v_room_id
    FROM public.queue_items
    WHERE id = p_queue_item_id
      AND participant_id = p_participant_id
      AND status IN ('pending_approval', 'queued');

  IF v_room_id IS NULL THEN
    RAISE EXCEPTION 'Pedido não encontrado ou já está no palco.';
  END IF;

  DELETE FROM public.queue_items WHERE id = p_queue_item_id;
  PERFORM public._compact_queue_positions(v_room_id);
END;
$$;

-- Registrar ou atualizar voto único (0 a 10)
CREATE OR REPLACE FUNCTION public.cast_vote(
  p_queue_item_id UUID,
  p_voter_participant_id UUID,
  p_score NUMERIC
)
RETURNS public.votes
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_room public.rooms;
  v_item public.queue_items;
  v_vote public.votes;
BEGIN
  SELECT * INTO v_item FROM public.queue_items WHERE id = p_queue_item_id;
  IF v_item.id IS NULL THEN
    RAISE EXCEPTION 'Apresentação não encontrada.';
  END IF;

  SELECT * INTO v_room FROM public.rooms WHERE id = v_item.room_id;
  IF NOT COALESCE((v_room.settings->>'voting_enabled')::boolean, true) THEN
    RAISE EXCEPTION 'A votação está desativada nesta sala.';
  END IF;

  IF p_score < 0 OR p_score > 10 THEN
    RAISE EXCEPTION 'Nota deve estar entre 0 e 10.';
  END IF;

  INSERT INTO public.votes (room_id, queue_item_id, voter_participant_id, score)
  VALUES (v_item.room_id, p_queue_item_id, p_voter_participant_id, ROUND(p_score, 1))
  ON CONFLICT (queue_item_id, voter_participant_id) DO UPDATE
    SET score = EXCLUDED.score,
        updated_at = now()
  RETURNING * INTO v_vote;

  RETURN v_vote;
END;
$$;

-- Reportar vídeo bloqueado (erros 100 / 101 / 150) — TV chama automaticamente
CREATE OR REPLACE FUNCTION public.report_unembeddable_video(p_youtube_video_id TEXT)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  UPDATE public.songs_catalog
    SET is_embeddable = false
    WHERE youtube_video_id = trim(p_youtube_video_id);
END;
$$;

-- Avanço automático de estado acionado pela TV (UP_NEXT->PLAYING, PLAYING->RESULTS, RESULTS->UP_NEXT/IDLE)
CREATE OR REPLACE FUNCTION public.advance_stage_auto(p_room_id UUID, p_expected_state TEXT)
RETURNS public.rooms
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_room public.rooms;
  v_next public.queue_items;
  v_voting BOOLEAN;
  v_auto BOOLEAN;
BEGIN
  SELECT * INTO v_room FROM public.rooms WHERE id = p_room_id FOR UPDATE;
  IF v_room.id IS NULL OR v_room.stage_state <> p_expected_state THEN
    RETURN v_room;
  END IF;

  v_voting := COALESCE((v_room.settings->>'voting_enabled')::boolean, true);
  v_auto := COALESCE((v_room.settings->>'auto_advance')::boolean, true);

  IF p_expected_state = 'UP_NEXT' THEN
    IF v_room.current_queue_id IS NOT NULL THEN
      UPDATE public.queue_items
        SET status = 'singing', started_at = COALESCE(started_at, now())
        WHERE id = v_room.current_queue_id;
    END IF;
    UPDATE public.rooms
      SET stage_state = 'PLAYING'
      WHERE id = p_room_id
      RETURNING * INTO v_room;
    RETURN v_room;
  END IF;

  IF p_expected_state = 'PLAYING' THEN
    IF v_room.current_queue_id IS NOT NULL THEN
      UPDATE public.queue_items
        SET status = 'completed', finished_at = now()
        WHERE id = v_room.current_queue_id;

      UPDATE public.songs_catalog sc
        SET play_count = sc.play_count + 1,
            last_played_at = now()
        FROM public.queue_items qi
        WHERE qi.id = v_room.current_queue_id AND sc.id = qi.song_id;
    END IF;

    IF v_voting THEN
      UPDATE public.rooms SET stage_state = 'RESULTS' WHERE id = p_room_id RETURNING * INTO v_room;
      RETURN v_room;
    END IF;
  END IF;

  IF p_expected_state IN ('IDLE', 'RESULTS', 'PLAYING') THEN
    IF NOT v_auto THEN
      UPDATE public.rooms SET stage_state = 'IDLE', current_queue_id = NULL WHERE id = p_room_id RETURNING * INTO v_room;
      RETURN v_room;
    END IF;

    SELECT * INTO v_next FROM public.queue_items
      WHERE room_id = p_room_id AND status = 'queued'
      ORDER BY position ASC, created_at ASC
      LIMIT 1;

    IF v_next.id IS NOT NULL THEN
      UPDATE public.queue_items SET status = 'calling' WHERE id = v_next.id;
      PERFORM public._compact_queue_positions(p_room_id);
      UPDATE public.rooms SET stage_state = 'UP_NEXT', current_queue_id = v_next.id WHERE id = p_room_id RETURNING * INTO v_room;
    ELSE
      UPDATE public.rooms SET stage_state = 'IDLE', current_queue_id = NULL WHERE id = p_room_id RETURNING * INTO v_room;
    END IF;
  END IF;

  RETURN v_room;
END;
$$;

-- Controle remoto do telão pelo KJ
CREATE OR REPLACE FUNCTION public.host_control_stage(
  p_room_id UUID,
  p_pin TEXT,
  p_action TEXT,
  p_payload JSONB DEFAULT '{}'::jsonb
)
RETURNS public.rooms
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_room public.rooms;
  v_next public.queue_items;
  v_target_id UUID;
BEGIN
  PERFORM public._assert_host_pin(p_room_id, p_pin);
  SELECT * INTO v_room FROM public.rooms WHERE id = p_room_id FOR UPDATE;

  CASE p_action
    WHEN 'call_next' THEN
      IF v_room.current_queue_id IS NOT NULL AND v_room.stage_state IN ('PLAYING', 'UP_NEXT') THEN
        UPDATE public.queue_items SET status = 'completed', finished_at = now()
          WHERE id = v_room.current_queue_id AND status IN ('calling', 'singing');
      END IF;
      SELECT * INTO v_next FROM public.queue_items
        WHERE room_id = p_room_id AND status = 'queued'
        ORDER BY position ASC, created_at ASC LIMIT 1;
      IF v_next.id IS NOT NULL THEN
        UPDATE public.queue_items SET status = 'calling' WHERE id = v_next.id;
        PERFORM public._compact_queue_positions(p_room_id);
        UPDATE public.rooms SET stage_state = 'UP_NEXT', current_queue_id = v_next.id WHERE id = p_room_id RETURNING * INTO v_room;
      ELSE
        UPDATE public.rooms SET stage_state = 'IDLE', current_queue_id = NULL WHERE id = p_room_id RETURNING * INTO v_room;
      END IF;

    WHEN 'call_specific' THEN
      v_target_id := (p_payload->>'queue_item_id')::uuid;
      IF v_room.current_queue_id IS NOT NULL AND v_room.stage_state IN ('PLAYING', 'UP_NEXT') THEN
        UPDATE public.queue_items SET status = 'completed', finished_at = now()
          WHERE id = v_room.current_queue_id AND status IN ('calling', 'singing');
      END IF;
      UPDATE public.queue_items SET status = 'calling', is_priority = true WHERE id = v_target_id AND room_id = p_room_id;
      PERFORM public._compact_queue_positions(p_room_id);
      UPDATE public.rooms SET stage_state = 'UP_NEXT', current_queue_id = v_target_id WHERE id = p_room_id RETURNING * INTO v_room;

    WHEN 'start_playing_now' THEN
      IF v_room.current_queue_id IS NOT NULL THEN
        UPDATE public.queue_items SET status = 'singing', started_at = COALESCE(started_at, now())
          WHERE id = v_room.current_queue_id;
        UPDATE public.rooms SET stage_state = 'PLAYING' WHERE id = p_room_id RETURNING * INTO v_room;
      END IF;

    WHEN 'skip_current' THEN
      IF v_room.current_queue_id IS NOT NULL THEN
        UPDATE public.queue_items SET status = 'skipped', finished_at = now()
          WHERE id = v_room.current_queue_id;
      END IF;
      SELECT * INTO v_next FROM public.queue_items
        WHERE room_id = p_room_id AND status = 'queued'
        ORDER BY position ASC, created_at ASC LIMIT 1;
      IF v_next.id IS NOT NULL THEN
        UPDATE public.queue_items SET status = 'calling' WHERE id = v_next.id;
        PERFORM public._compact_queue_positions(p_room_id);
        UPDATE public.rooms SET stage_state = 'UP_NEXT', current_queue_id = v_next.id WHERE id = p_room_id RETURNING * INTO v_room;
      ELSE
        UPDATE public.rooms SET stage_state = 'IDLE', current_queue_id = NULL WHERE id = p_room_id RETURNING * INTO v_room;
      END IF;

    WHEN 'finish_and_score' THEN
      IF v_room.current_queue_id IS NOT NULL THEN
        UPDATE public.queue_items SET status = 'completed', finished_at = now()
          WHERE id = v_room.current_queue_id;
        UPDATE public.songs_catalog sc
          SET play_count = sc.play_count + 1, last_played_at = now()
          FROM public.queue_items qi
          WHERE qi.id = v_room.current_queue_id AND sc.id = qi.song_id;
      END IF;
      UPDATE public.rooms SET stage_state = 'RESULTS' WHERE id = p_room_id RETURNING * INTO v_room;

    WHEN 'set_state' THEN
      UPDATE public.rooms
        SET stage_state = p_payload->>'stage_state',
            intermission_message = COALESCE(p_payload->>'intermission_message', intermission_message)
        WHERE id = p_room_id
        RETURNING * INTO v_room;

    WHEN 'player_command' THEN
      UPDATE public.rooms
        SET player_command = p_payload || jsonb_build_object('timestamp', extract(epoch from clock_timestamp()) * 1000)
        WHERE id = p_room_id
        RETURNING * INTO v_room;

    ELSE
      RAISE EXCEPTION 'Ação inválida: %', p_action;
  END CASE;

  RETURN v_room;
END;
$$;

-- Atualizar configurações ao vivo e/ou rotacionar PIN de entrada
CREATE OR REPLACE FUNCTION public.host_update_settings(
  p_room_id UUID,
  p_pin TEXT,
  p_settings JSONB,
  p_rotate_join_pin BOOLEAN DEFAULT false
)
RETURNS public.rooms
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_room public.rooms;
BEGIN
  PERFORM public._assert_host_pin(p_room_id, p_pin);
  UPDATE public.rooms
    SET settings = settings || COALESCE(p_settings, '{}'::jsonb),
        join_pin = CASE WHEN p_rotate_join_pin
          THEN lpad((floor(random() * 9000) + 1000)::int::text, 4, '0')
          ELSE join_pin
        END
    WHERE id = p_room_id
    RETURNING * INTO v_room;
  RETURN v_room;
END;
$$;

-- Gerenciar item da fila (aprovar, recusar, ausente +2, remover)
CREATE OR REPLACE FUNCTION public.host_manage_queue_item(
  p_room_id UUID,
  p_pin TEXT,
  p_queue_item_id UUID,
  p_action TEXT
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_item public.queue_items;
  v_new_pos INT;
BEGIN
  PERFORM public._assert_host_pin(p_room_id, p_pin);
  SELECT * INTO v_item FROM public.queue_items WHERE id = p_queue_item_id AND room_id = p_room_id;
  IF v_item.id IS NULL THEN
    RETURN;
  END IF;

  CASE p_action
    WHEN 'approve' THEN
      UPDATE public.queue_items SET status = 'queued' WHERE id = p_queue_item_id;
    WHEN 'reject' THEN
      UPDATE public.queue_items SET status = 'rejected' WHERE id = p_queue_item_id;
    WHEN 'remove' THEN
      DELETE FROM public.queue_items WHERE id = p_queue_item_id;
    WHEN 'mark_absent' THEN
      IF v_item.absence_count >= 1 THEN
        UPDATE public.queue_items SET status = 'skipped', absence_count = v_item.absence_count + 1 WHERE id = p_queue_item_id;
      ELSE
        SELECT LEAST(v_item.position + 2, COALESCE(MAX(position), 1))
          INTO v_new_pos
          FROM public.queue_items WHERE room_id = p_room_id AND status = 'queued';
        UPDATE public.queue_items
          SET position = v_new_pos + 1, absence_count = v_item.absence_count + 1
          WHERE id = p_queue_item_id;
      END IF;
  END CASE;

  PERFORM public._compact_queue_positions(p_room_id);
END;
$$;

-- Reordenar fila por Drag & Drop
CREATE OR REPLACE FUNCTION public.host_reorder_queue(
  p_room_id UUID,
  p_pin TEXT,
  p_ordered_ids UUID[]
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_idx INT;
BEGIN
  PERFORM public._assert_host_pin(p_room_id, p_pin);
  FOR v_idx IN 1..coalesce(array_length(p_ordered_ids, 1), 0) LOOP
    UPDATE public.queue_items
      SET position = v_idx
      WHERE id = p_ordered_ids[v_idx] AND room_id = p_room_id AND status = 'queued';
  END LOOP;
END;
$$;

-- Adicionar pedido manualmente pelo balcão
CREATE OR REPLACE FUNCTION public.host_add_manual_song(
  p_room_id UUID,
  p_pin TEXT,
  p_singer_name TEXT,
  p_youtube_video_id TEXT,
  p_song_title TEXT,
  p_song_artist TEXT,
  p_thumbnail_url TEXT,
  p_duration_seconds INT DEFAULT 210,
  p_table_label TEXT DEFAULT NULL,
  p_partner_name TEXT DEFAULT NULL
)
RETURNS public.queue_items
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_song_id UUID;
  v_next_pos INT;
  v_item public.queue_items;
BEGIN
  PERFORM public._assert_host_pin(p_room_id, p_pin);

  INSERT INTO public.songs_catalog (
    youtube_video_id, title, artist, thumbnail_url, duration_seconds, category
  )
  VALUES (
    trim(p_youtube_video_id), trim(p_song_title), trim(p_song_artist), p_thumbnail_url,
    GREATEST(30, coalesce(p_duration_seconds, 210)), 'Outros'
  )
  ON CONFLICT (youtube_video_id) DO UPDATE SET is_embeddable = true
  RETURNING id INTO v_song_id;

  SELECT COALESCE(MAX(position), 0) + 1 INTO v_next_pos
    FROM public.queue_items WHERE room_id = p_room_id AND status = 'queued';

  INSERT INTO public.queue_items (
    room_id, singer_name, table_label, partner_name, song_id,
    youtube_video_id, song_title, song_artist, thumbnail_url,
    duration_seconds, status, position, round_number, is_priority
  )
  VALUES (
    p_room_id, trim(p_singer_name), nullif(trim(coalesce(p_table_label, '')), ''),
    nullif(trim(coalesce(p_partner_name, '')), ''), v_song_id,
    trim(p_youtube_video_id), trim(p_song_title), trim(p_song_artist),
    p_thumbnail_url, GREATEST(30, coalesce(p_duration_seconds, 210)),
    'queued', v_next_pos, 0, true
  )
  RETURNING * INTO v_item;

  RETURN v_item;
END;
$$;

-- Banir / Desbanir usuário (remove pedidos ativos ao banir)
CREATE OR REPLACE FUNCTION public.host_toggle_ban(
  p_room_id UUID,
  p_pin TEXT,
  p_participant_id UUID,
  p_banned BOOLEAN
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  PERFORM public._assert_host_pin(p_room_id, p_pin);
  UPDATE public.participants
    SET is_banned = p_banned
    WHERE id = p_participant_id AND room_id = p_room_id;

  IF p_banned THEN
    DELETE FROM public.queue_items
      WHERE room_id = p_room_id
        AND participant_id = p_participant_id
        AND status IN ('pending_approval', 'queued');
    PERFORM public._compact_queue_positions(p_room_id);
  END IF;
END;
$$;

-- Manutenção com segurança: limpar fila, zerar ranking, nova noite, encerrar evento
CREATE OR REPLACE FUNCTION public.host_maintenance(
  p_room_id UUID,
  p_pin TEXT,
  p_action TEXT
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  PERFORM public._assert_host_pin(p_room_id, p_pin);

  CASE p_action
    WHEN 'clear_queue' THEN
      DELETE FROM public.queue_items
        WHERE room_id = p_room_id AND status IN ('pending_approval', 'queued');
    WHEN 'reset_ranking' THEN
      DELETE FROM public.votes WHERE room_id = p_room_id;
      UPDATE public.queue_items SET average_score = 0, votes_count = 0 WHERE room_id = p_room_id;
    WHEN 'new_night' THEN
      DELETE FROM public.votes WHERE room_id = p_room_id;
      DELETE FROM public.queue_items WHERE room_id = p_room_id;
      UPDATE public.rooms
        SET stage_state = 'IDLE',
            current_queue_id = NULL,
            status = 'active',
            join_pin = lpad((floor(random() * 9000) + 1000)::int::text, 4, '0')
        WHERE id = p_room_id;
    WHEN 'close_event' THEN
      UPDATE public.rooms SET status = 'closed', stage_state = 'IDLE', current_queue_id = NULL WHERE id = p_room_id;
  END CASE;
END;
$$;

-- ----------------------------------------------------------------------------
-- 6. Row Level Security (RLS)
-- ----------------------------------------------------------------------------

ALTER TABLE public.rooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.room_secrets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.participants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.songs_catalog ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.queue_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.votes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.search_cache ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quota_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.playlists ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.playlist_items ENABLE ROW LEVEL SECURITY;

-- Leitura pública segura (sem PII, sem hashes de PIN)
DROP POLICY IF EXISTS "rooms_public_read" ON public.rooms;
CREATE POLICY "rooms_public_read" ON public.rooms FOR SELECT USING (true);

DROP POLICY IF EXISTS "participants_public_read" ON public.participants;
CREATE POLICY "participants_public_read" ON public.participants FOR SELECT USING (true);

DROP POLICY IF EXISTS "songs_public_read" ON public.songs_catalog;
CREATE POLICY "songs_public_read" ON public.songs_catalog FOR SELECT USING (true);

DROP POLICY IF EXISTS "queue_public_read" ON public.queue_items;
CREATE POLICY "queue_public_read" ON public.queue_items FOR SELECT USING (true);

DROP POLICY IF EXISTS "votes_public_read" ON public.votes;
CREATE POLICY "votes_public_read" ON public.votes FOR SELECT USING (true);

DROP POLICY IF EXISTS "quota_public_read" ON public.quota_log;
CREATE POLICY "quota_public_read" ON public.quota_log FOR SELECT USING (true);

DROP POLICY IF EXISTS "playlists_public_read" ON public.playlists;
CREATE POLICY "playlists_public_read" ON public.playlists FOR SELECT USING (true);

DROP POLICY IF EXISTS "playlist_items_public_read" ON public.playlist_items;
CREATE POLICY "playlist_items_public_read" ON public.playlist_items FOR SELECT USING (true);

-- room_secrets e search_cache ficam bloqueados para SELECT/escrita pública (apenas SECURITY DEFINER / service_role)

-- ----------------------------------------------------------------------------
-- 7. Permissões de execução das RPCs
-- ----------------------------------------------------------------------------
GRANT EXECUTE ON FUNCTION public.create_room(TEXT, TEXT, TEXT, JSONB) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.verify_host_pin(TEXT, TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.join_room_participant(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.request_song(UUID, UUID, TEXT, TEXT, TEXT, TEXT, INT, TEXT, TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.cancel_own_request(UUID, UUID) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.cast_vote(UUID, UUID, NUMERIC) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.report_unembeddable_video(TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.advance_stage_auto(UUID, TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.host_control_stage(UUID, TEXT, TEXT, JSONB) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.host_update_settings(UUID, TEXT, JSONB, BOOLEAN) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.host_manage_queue_item(UUID, TEXT, UUID, TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.host_reorder_queue(UUID, TEXT, UUID[]) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.host_add_manual_song(UUID, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, INT, TEXT, TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.host_toggle_ban(UUID, TEXT, UUID, BOOLEAN) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.host_maintenance(UUID, TEXT, TEXT) TO anon, authenticated;

-- ----------------------------------------------------------------------------
-- 8. Publicação Supabase Realtime (idempotente)
-- ----------------------------------------------------------------------------
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    CREATE PUBLICATION supabase_realtime;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'rooms'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.rooms;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'queue_items'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.queue_items;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'votes'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.votes;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'participants'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.participants;
  END IF;
END $$;
