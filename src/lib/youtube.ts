import { SEED_CATALOG } from '../data/seedCatalog';
import { SUPABASE_ANON_KEY, SUPABASE_URL, isSupabaseConfigured } from './supabase';
import { normalizeSongText } from './fairQueue';
import type { Song } from '../types/karaoke';

const YT_ID_REGEX =
  /(?:youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/)|youtu\.be\/|music\.youtube\.com\/watch\?(?:.*&)?v=)([A-Za-z0-9_-]{11})/;

const RAW_ID_REGEX = /^[A-Za-z0-9_-]{11}$/;

export function extractYouTubeVideoId(input: string): string | null {
  const trimmed = (input || '').trim();
  if (!trimmed) return null;
  const match = trimmed.match(YT_ID_REGEX);
  if (match && match[1]) return match[1];
  if (RAW_ID_REGEX.test(trimmed)) return trimmed;
  return null;
}

export function getYouTubeThumbnail(videoId: string): string {
  return `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;
}

/**
 * Busca título e miniatura de qualquer vídeo do YouTube usando o endpoint
 * público e gratuito oEmbed (sem necessidade de chave de API!).
 */
export async function fetchYouTubeOEmbed(videoId: string): Promise<Song> {
  const url = `https://www.youtube.com/oembed?url=${encodeURIComponent(
    `https://www.youtube.com/watch?v=${videoId}`
  )}&format=json`;

  try {
    const res = await fetch(url);
    if (!res.ok) {
      throw new Error('Vídeo indisponível ou incorporação desativada.');
    }
    const data = (await res.json()) as {
      title?: string;
      author_name?: string;
      thumbnail_url?: string;
    };

    const rawTitle = (data.title || `Vídeo YouTube (${videoId})`).trim();
    const rawAuthor = (data.author_name || 'YouTube').trim();

    return {
      id: `yt-${videoId}`,
      youtube_video_id: videoId,
      title: rawTitle,
      artist: rawAuthor,
      thumbnail_url: data.thumbnail_url || getYouTubeThumbnail(videoId),
      duration_seconds: 210,
      category: 'YouTube',
      is_embeddable: true,
      play_count: 0,
      source: 'oembed',
    };
  } catch {
    return {
      id: `yt-${videoId}`,
      youtube_video_id: videoId,
      title: `Música do YouTube (${videoId})`,
      artist: 'Link Direto',
      thumbnail_url: getYouTubeThumbnail(videoId),
      duration_seconds: 210,
      category: 'YouTube',
      is_embeddable: true,
      play_count: 0,
      source: 'oembed',
    };
  }
}

export interface HybridSearchResult {
  songs: Song[];
  source: 'local' | 'hybrid' | 'quota_fallback';
  message?: string;
  quotaUsed?: number;
}

export function filterCatalogLocally(
  catalog: Song[],
  query: string,
  category: string
): Song[] {
  const normQuery = normalizeSongText(query);
  let filtered = catalog.filter((s) => s.is_embeddable !== false);

  if (category && category !== 'Todas' && category !== 'Mais Pedidas') {
    filtered = filtered.filter((s) => s.category === category);
  }

  if (normQuery) {
    const terms = normQuery.split(' ').filter(Boolean);
    filtered = filtered.filter((song) => {
      const hay = normalizeSongText(`${song.title} ${song.artist} ${song.category}`);
      return terms.every((t) => hay.includes(t));
    });
  }

  if (category === 'Mais Pedidas' || !normQuery) {
    return [...filtered].sort((a, b) => (b.play_count || 0) - (a.play_count || 0));
  }

  return filtered;
}

/**
 * Estratégia Híbrida e Gratuita:
 * 1. Pesquisa primeiro no catálogo local / banco (instantâneo, zero cota).
 * 2. Apenas se o usuário solicitar busca externa (ou houver poucos resultados locais
 *    e a query tiver 3+ caracteres), chama a Edge Function / Serverless opcional.
 * 3. Se não houver YOUTUBE_API_KEY configurada ou cota estiver perto do limite (90/dia),
 *    faz fallback elegante para o catálogo local + colar link do YouTube.
 */
export async function searchSongsHybrid(
  localCatalog: Song[],
  query: string,
  category: string,
  options?: { forceExternal?: boolean }
): Promise<HybridSearchResult> {
  const pool = localCatalog.length > 0 ? localCatalog : SEED_CATALOG;
  const localMatches = filterCatalogLocally(pool, query, category);
  const trimmed = query.trim();

  // Se o usuário colou um link direto do YouTube, resolve sem gastar cota de busca
  const directVideoId = extractYouTubeVideoId(trimmed);
  if (directVideoId) {
    const existing = pool.find((s) => s.youtube_video_id === directVideoId);
    const song = existing ?? (await fetchYouTubeOEmbed(directVideoId));
    return {
      songs: [song],
      source: existing ? 'local' : 'hybrid',
      message: existing
        ? 'Música encontrada no catálogo da casa (zero cota!).'
        : 'Link do YouTube carregado automaticamente via oEmbed gratuito!',
    };
  }

  const shouldTryExternal =
    trimmed.length >= 3 &&
    (options?.forceExternal === true || localMatches.length < 5);

  if (!shouldTryExternal) {
    return {
      songs: localMatches,
      source: 'local',
    };
  }

  const configuredEndpoint = (
    import.meta.env.VITE_SEARCH_ENDPOINT as string | undefined
  )?.trim();

  const endpoint =
    configuredEndpoint ||
    (isSupabaseConfigured ? `${SUPABASE_URL}/functions/v1/search-songs` : '');

  if (!endpoint) {
    return {
      songs: localMatches,
      source: 'quota_fallback',
      message:
        'Busca externa do YouTube não configurada. Use o catálogo local ou cole um link do YouTube diretamente!',
    };
  }

  try {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (isSupabaseConfigured && endpoint.includes('supabase.co')) {
      headers.Authorization = `Bearer ${SUPABASE_ANON_KEY}`;
      headers.apikey = SUPABASE_ANON_KEY;
    }

    const res = await fetch(`${endpoint}?q=${encodeURIComponent(trimmed)}`, {
      method: 'GET',
      headers,
    });

    if (!res.ok) {
      throw new Error('Busca externa indisponível');
    }

    const payload = (await res.json()) as {
      songs?: Song[];
      quota_used?: number;
      fallback?: boolean;
      message?: string;
    };

    const externalSongs: Song[] = (payload.songs || []).map((s) => ({
      ...s,
      is_embeddable: s.is_embeddable !== false,
      source: s.source || 'youtube',
    }));

    // Mescla sem duplicar youtube_video_id
    const seen = new Set(localMatches.map((s) => s.youtube_video_id));
    const merged = [...localMatches];
    for (const s of externalSongs) {
      if (!seen.has(s.youtube_video_id)) {
        seen.add(s.youtube_video_id);
        merged.push(s);
      }
    }

    return {
      songs: merged,
      source: payload.fallback ? 'quota_fallback' : 'hybrid',
      quotaUsed: payload.quota_used,
      message:
        payload.message ||
        (payload.fallback
          ? 'Buscando no catálogo da casa (cota diária gratuita preservada).'
          : undefined),
    };
  } catch {
    return {
      songs: localMatches,
      source: 'quota_fallback',
      message:
        'Busca externa indisponível no momento. Exibindo catálogo da casa — você também pode colar qualquer link do YouTube.',
    };
  }
}
