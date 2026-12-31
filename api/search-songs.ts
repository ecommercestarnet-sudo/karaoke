// ============================================================================
// Vercel Serverless Function (Opcional): /api/search-songs
// Alternativa gratuita caso prefira não subir a Edge Function do Supabase.
// Configure YOUTUBE_API_KEY nas Environment Variables da Vercel.
// ============================================================================

interface ReqLike {
  method?: string;
  query?: Record<string, string | string[] | undefined>;
}

interface ResLike {
  setHeader(name: string, value: string): void;
  status(code: number): { json(body: unknown): void; end(): void };
}

function decodeHtmlEntities(str: string): string {
  return (str || '')
    .replace(/&amp;/g, '&')
    .replace(/&#39;|&#x27;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>');
}

export default async function handler(req: ReqLike, res: ResLike) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Cache-Control', 's-maxage=86400, stale-while-revalidate=604800');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  const rawQ = Array.isArray(req.query?.q) ? req.query?.q[0] : req.query?.q;
  const query = (rawQ || '').trim();

  if (query.length < 3) {
    return res.status(200).json({ songs: [], fallback: true });
  }

  const apiKey = process.env.YOUTUBE_API_KEY;
  if (!apiKey) {
    return res.status(200).json({
      songs: [],
      fallback: true,
      message:
        'YOUTUBE_API_KEY não configurada no servidor. Use o catálogo local ou cole um link do YouTube.',
    });
  }

  const supabaseUrl = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').trim();
  const supabaseKey = (
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_ANON_KEY ||
    process.env.VITE_SUPABASE_ANON_KEY ||
    ''
  ).trim();

  // Verifica cota diária atual no Supabase (trava segura em 90/100 buscas/dia)
  let quotaUsed = 0;
  if (supabaseUrl && supabaseKey) {
    try {
      const today = new Date().toISOString().slice(0, 10);
      const qRes = await fetch(
        `${supabaseUrl}/rest/v1/quota_log?day=eq.${today}&select=search_calls`,
        {
          headers: {
            apikey: supabaseKey,
            Authorization: `Bearer ${supabaseKey}`,
          },
        }
      );
      if (qRes.ok) {
        const rows = (await qRes.json()) as Array<{ search_calls?: number }>;
        quotaUsed = rows?.[0]?.search_calls || 0;
        if (quotaUsed >= 90) {
          return res.status(200).json({
            songs: [],
            quota_used: quotaUsed,
            fallback: true,
            message:
              'Cota diária gratuita de busca atingida (90/100). Buscando no catálogo da casa!',
          });
        }
      }
    } catch {
      // Continua normalmente caso quota_log não responda
    }
  }

  try {
    const ytUrl = new URL('https://www.googleapis.com/youtube/v3/search');
    ytUrl.searchParams.set('part', 'snippet');
    ytUrl.searchParams.set('type', 'video');
    ytUrl.searchParams.set('videoEmbeddable', 'true');
    ytUrl.searchParams.set('maxResults', '15');
    ytUrl.searchParams.set('q', `${query} karaoke`);
    ytUrl.searchParams.set('key', apiKey);

    const ytRes = await fetch(ytUrl.toString());
    if (!ytRes.ok) {
      return res.status(200).json({
        songs: [],
        fallback: true,
        message: 'Cota diária gratuita da YouTube API atingida. Usando catálogo da casa.',
      });
    }

    // Incrementa o contador real no Supabase (RPC SECURITY DEFINER)
    if (supabaseUrl && supabaseKey) {
      try {
        const incRes = await fetch(`${supabaseUrl}/rest/v1/rpc/increment_youtube_quota`, {
          method: 'POST',
          headers: {
            apikey: supabaseKey,
            Authorization: `Bearer ${supabaseKey}`,
            'Content-Type': 'application/json',
          },
          body: '{}',
        });
        if (incRes.ok) {
          const updated = await incRes.json();
          if (typeof updated === 'number') quotaUsed = updated;
        }
      } catch {
        // Ignora caso a RPC ainda não tenha sido criada no banco
      }
    }

    const ytData = (await ytRes.json()) as {
      items?: Array<{
        id?: { videoId?: string };
        snippet?: {
          title?: string;
          channelTitle?: string;
          thumbnails?: { high?: { url?: string }; default?: { url?: string } };
        };
      }>;
    };

    const songs = (ytData.items || [])
      .map((item) => ({
        id: `yt-${item.id?.videoId}`,
        youtube_video_id: item.id?.videoId || '',
        title: decodeHtmlEntities(item.snippet?.title || 'Sem título'),
        artist: decodeHtmlEntities(item.snippet?.channelTitle || 'YouTube'),
        thumbnail_url:
          item.snippet?.thumbnails?.high?.url ||
          item.snippet?.thumbnails?.default?.url ||
          `https://i.ytimg.com/vi/${item.id?.videoId}/hqdefault.jpg`,
        duration_seconds: 210,
        category: 'YouTube',
        is_embeddable: true,
        play_count: 0,
        source: 'youtube',
      }))
      .filter((s) => Boolean(s.youtube_video_id));

    return res.status(200).json({ songs, quota_used: quotaUsed, fallback: false });
  } catch {
    return res.status(200).json({
      songs: [],
      fallback: true,
      message: 'Erro ao consultar o YouTube. Exibindo catálogo local.',
    });
  }
}
