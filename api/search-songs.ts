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

    return res.status(200).json({ songs, fallback: false });
  } catch {
    return res.status(200).json({
      songs: [],
      fallback: true,
      message: 'Erro ao consultar o YouTube. Exibindo catálogo local.',
    });
  }
}
