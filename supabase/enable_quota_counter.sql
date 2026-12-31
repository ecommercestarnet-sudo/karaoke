-- ============================================================================
-- PalcoLivre — Ativar contador real de cota da YouTube API v3 no Painel KJ
-- Execute este script no SQL Editor do projeto Supabase (wioottdmfxymzkbabvxr).
-- ============================================================================

CREATE OR REPLACE FUNCTION public.increment_youtube_quota()
RETURNS INT
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_count INT;
BEGIN
  INSERT INTO public.quota_log (day, search_calls, updated_at)
  VALUES (CURRENT_DATE, 1, now())
  ON CONFLICT (day) DO UPDATE
    SET search_calls = public.quota_log.search_calls + 1,
        updated_at = now()
  RETURNING search_calls INTO v_count;

  RETURN v_count;
END;
$$;

GRANT EXECUTE ON FUNCTION public.increment_youtube_quota() TO anon, authenticated;
