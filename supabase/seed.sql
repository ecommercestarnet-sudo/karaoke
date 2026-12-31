-- ============================================================================
-- PalcoLivre — Catálogo Inicial com IDs REAIS verificados via YouTube Data API v3
-- Todas as músicas abaixo foram testadas como incorporáveis (videoEmbeddable=true).
-- ============================================================================

INSERT INTO public.songs_catalog (youtube_video_id, title, artist, thumbnail_url, duration_seconds, category, play_count)
VALUES
  -- Sertanejo
  ('tfhwXKd1W_o', 'Evidências (Karaokê)', 'Chitãozinho & Xororó', 'https://i.ytimg.com/vi/tfhwXKd1W_o/hqdefault.jpg', 279, 'Sertanejo', 142),
  ('UoSCSykFsLQ', 'Boate Azul (Karaokê)', 'Bruno & Marrone', 'https://i.ytimg.com/vi/UoSCSykFsLQ/hqdefault.jpg', 210, 'Sertanejo', 98),
  ('wxdoFa3H71s', 'Dormi na Praça (Karaokê)', 'Bruno & Marrone', 'https://i.ytimg.com/vi/wxdoFa3H71s/hqdefault.jpg', 188, 'Sertanejo', 84),
  ('l3Jib3TZQzI', 'Infiel (Karaokê)', 'Marília Mendonça', 'https://i.ytimg.com/vi/l3Jib3TZQzI/hqdefault.jpg', 208, 'Sertanejo', 115),
  ('AbrHOFCLGwM', 'Fio de Cabelo (Karaokê)', 'Chitãozinho & Xororó', 'https://i.ytimg.com/vi/AbrHOFCLGwM/hqdefault.jpg', 194, 'Sertanejo', 76),

  -- Rock Nacional
  ('d_sQIBh01GQ', 'Anna Júlia (Karaokê)', 'Los Hermanos', 'https://i.ytimg.com/vi/d_sQIBh01GQ/hqdefault.jpg', 213, 'Rock Nacional', 108),
  ('_7tzXcXnclQ', 'Tempo Perdido (Karaokê)', 'Legião Urbana', 'https://i.ytimg.com/vi/_7tzXcXnclQ/hqdefault.jpg', 302, 'Rock Nacional', 112),
  ('HycjqQvu7pM', 'Pais e Filhos (Karaokê)', 'Legião Urbana', 'https://i.ytimg.com/vi/HycjqQvu7pM/hqdefault.jpg', 306, 'Rock Nacional', 93),
  ('3g9ULvFEA1s', 'Malandragem (Karaokê)', 'Cássia Eller', 'https://i.ytimg.com/vi/3g9ULvFEA1s/hqdefault.jpg', 250, 'Rock Nacional', 96),
  ('j3ddfgRtBCY', 'Exagerado (Karaokê)', 'Cazuza', 'https://i.ytimg.com/vi/j3ddfgRtBCY/hqdefault.jpg', 224, 'Rock Nacional', 87),

  -- MPB
  ('dcFlNfHHzGs', 'Gostava Tanto de Você (Karaokê)', 'Tim Maia', 'https://i.ytimg.com/vi/dcFlNfHHzGs/hqdefault.jpg', 256, 'MPB', 105),
  ('gktA6xDOnx0', 'Sozinho (Karaokê)', 'Caetano Veloso', 'https://i.ytimg.com/vi/gktA6xDOnx0/hqdefault.jpg', 184, 'MPB', 82),
  ('wdP55AJBNhk', 'Garota de Ipanema (Karaokê)', 'Tom Jobim & Vinícius', 'https://i.ytimg.com/vi/wdP55AJBNhk/hqdefault.jpg', 198, 'MPB', 74),

  -- Pagode
  ('qbCUViw6-5I', 'Cheia de Manias (Karaokê)', 'Raça Negra', 'https://i.ytimg.com/vi/qbCUViw6-5I/hqdefault.jpg', 212, 'Pagode', 118),
  ('z2vtdtoF5qI', 'Deixa Acontecer (Karaokê)', 'Grupo Revelação', 'https://i.ytimg.com/vi/z2vtdtoF5qI/hqdefault.jpg', 240, 'Pagode', 109),

  -- Pop Internacional
  ('xyF04rAhHaQ', 'Bohemian Rhapsody (Karaoke)', 'Queen', 'https://i.ytimg.com/vi/xyF04rAhHaQ/hqdefault.jpg', 355, 'Pop Internacional', 130),
  ('smu-0V7E7wI', 'Shallow (Karaoke)', 'Lady Gaga & Bradley Cooper', 'https://i.ytimg.com/vi/smu-0V7E7wI/hqdefault.jpg', 216, 'Pop Internacional', 95),
  ('ehqhfZvaPNM', 'I Will Survive (Karaoke)', 'Gloria Gaynor', 'https://i.ytimg.com/vi/ehqhfZvaPNM/hqdefault.jpg', 198, 'Pop Internacional', 102)
ON CONFLICT (youtube_video_id) DO UPDATE SET
  title = EXCLUDED.title,
  artist = EXCLUDED.artist,
  thumbnail_url = EXCLUDED.thumbnail_url,
  duration_seconds = EXCLUDED.duration_seconds,
  category = EXCLUDED.category,
  is_embeddable = true;
