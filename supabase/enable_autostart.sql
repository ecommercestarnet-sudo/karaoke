-- ============================================================================
-- PalcoLivre — Ativar Modo Sem DJ (Auto-Start quando a fila sai de vazia)
-- Execute este script no SQL Editor do projeto Supabase (wioottdmfxymzkbabvxr).
-- ============================================================================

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
