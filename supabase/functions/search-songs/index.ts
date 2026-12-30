// ============================================================================
// Supabase Edge Function: search-songs (Opcional — YouTube Data API v3 Gratuita)
// Deploy: supabase functions deploy search-songs
// Secrets: supabase secrets set YOUTUBE_API_KEY=...
// ============================================================================
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const DAILY_SEARCH_LIMIT = 90;

function normalize(input: string): string {
  return (input || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\b(karaoke|playback|letra|lyrics)\b/g, ' ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const url = new URL(req.url);
    const rawQuery = (url.searchParams.get('q') || '').trim();
    const normQuery = normalize(rawQuery);

    if (normQuery.length < 3) {
      return new Response(JSON.stringify({ songs: [], fallback: true }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL') || '';
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
    const youtubeKey = Deno.env.get('YOUTUBE_API_KEY') || '';

    const supabase = supabaseUrl && serviceRoleKey
      ? createClient(supabaseUrl, serviceRoleKey)
      : null;

    // 1. Tenta cache de busca no Postgres (zero cota!)
    if (supabase) {
      const { data: cached } = await supabase
        .from('search_cache')
        .select('results, expires_at')
        .eq('query_normalized', normQuery)
        .maybeSingle();

      if (cached && new Date(cached.expires_at).getTime() > Date.now()) {
        return new Response(
          JSON.stringify({ songs: cached.results, source: 'cache', fallback: false }),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
    }

    // 2. Se não houver YOUTUBE_API_KEY configurada, faz fallback gracioso
    if (!youtubeKey) {
      return new Response(
        JSON.stringify({
          songs: [],
          fallback: true,
          message: 'YOUTUBE_API_KEY não configurada. Use o catálogo local ou cole o link do YouTube.',
        }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // 3. Verifica cota diária (limite seguro de 90/100 buscas por dia)
    const today = new Date().toISOString().slice(0, 10);
    let currentCalls = 0;
    if (supabase) {
      const { data: quotaRow } = await supabase
        .from('quota_log')
        .select('search_calls')
        .eq('day', today)
        .maybeSingle();
      currentCalls = quotaRow?.search_calls || 0;

      if (currentCalls >= DAILY_SEARCH_LIMIT) {
        return new Response(
          JSON.stringify({
            songs: [],
            fallback: true,
            quota_used: currentCalls,
            message: 'Cota diária gratuita de busca atingida (90/100). Buscando no catálogo da casa!',
          }),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
    }

    // 4. Consulta YouTube Data API v3 (filtrando apenas incorporáveis)
    const ytUrl = new URL('https://www.googleapis.com/youtube/v3/search');
    ytUrl.searchParams.set('part', 'snippet');
    ytUrl.searchParams.set('type', 'video');
    ytUrl.searchParams.set('videoEmbeddable', 'true');
    ytUrl.searchParams.set('maxResults', '15');
    ytUrl.searchParams.set('q', `${rawQuery} karaoke`);
    ytUrl.searchParams.set('key', youtubeKey);

    const ytRes = await fetch(ytUrl.toString());
    if (!ytRes.ok) {
      return new Response(
        JSON.stringify({
          songs: [],
          fallback: true,
          message: 'YouTube API temporariamente indisponível ou cota esgotada. Use o catálogo local.',
        }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const ytData = await ytRes.json();
    const songs = (ytData.items || []).map((item: {
      id?: { videoId?: string };
      snippet?: { title?: string; channelTitle?: string; thumbnails?: { high?: { url?: string }; default?: { url?: string } } };
    }) => ({
      id: `yt-${item.id?.videoId}`,
      youtube_video_id: item.id?.videoId || '',
      title: item.snippet?.title || 'Sem título',
      artist: item.snippet?.channelTitle || 'YouTube',
      thumbnail_url:
        item.snippet?.thumbnails?.high?.url ||
        item.snippet?.thumbnails?.default?.url ||
        `https://i.ytimg.com/vi/${item.id?.videoId}/hqdefault.jpg`,
      duration_seconds: 210,
      category: 'YouTube',
      is_embeddable: true,
      play_count: 0,
      source: 'youtube',
    })).filter((s: { youtube_video_id: string }) => Boolean(s.youtube_video_id));

    // 5. Atualiza cache + catálogo + contador de cota
    if (supabase) {
      await supabase.from('quota_log').upsert({
        day: today,
        search_calls: currentCalls + 1,
        updated_at: new Date().toISOString(),
      });

      const expires = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
      await supabase.from('search_cache').upsert({
        query_normalized: normQuery,
        results: songs,
        expires_at: expires,
      });

      if (songs.length > 0) {
        await supabase.from('songs_catalog').upsert(
          songs.map((s: {
            youtube_video_id: string;
            title: string;
            artist: string;
            thumbnail_url: string;
            duration_seconds: number;
            category: string;
          }) => ({
            youtube_video_id: s.youtube_video_id,
            title: s.title,
            artist: s.artist,
            thumbnail_url: s.thumbnail_url,
            duration_seconds: s.duration_seconds,
            category: s.category,
            is_embeddable: true,
          })),
          { onConflict: 'youtube_video_id', ignoreDuplicates: true }
        );
      }
    }

    return new Response(
      JSON.stringify({
        songs,
        quota_used: currentCalls + 1,
        fallback: false,
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (err) {
    return new Response(
      JSON.stringify({
        songs: [],
        fallback: true,
        message: err instanceof Error ? err.message : 'Erro interno na busca.',
      }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
