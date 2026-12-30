-- ============================================================================
-- PalcoLivre — Seed Inicial do Catálogo (36 clássicos de Karaokê)
-- Dica: substitua qualquer youtube_video_id caso prefira uma versão específica
-- com letra sincronizada (ex.: canais Karaokê / Sing King).
-- ============================================================================

INSERT INTO public.songs_catalog (youtube_video_id, title, artist, thumbnail_url, duration_seconds, category, play_count)
VALUES
  -- Sertanejo
  ('ePjtnSPFWK8', 'Evidências (Karaokê)', 'Chitãozinho & Xororó', 'https://i.ytimg.com/vi/ePjtnSPFWK8/hqdefault.jpg', 279, 'Sertanejo', 142),
  ('fWNaR-rxAic', 'Boate Azul (Karaokê)', 'Bruno & Marrone', 'https://i.ytimg.com/vi/fWNaR-rxAic/hqdefault.jpg', 210, 'Sertanejo', 98),
  ('3sN0qG2qG7M', 'Dormi na Praça (Karaokê)', 'Bruno & Marrone', 'https://i.ytimg.com/vi/3sN0qG2qG7M/hqdefault.jpg', 188, 'Sertanejo', 84),
  ('K4DyBUG242c', 'Infiel (Karaokê)', 'Marília Mendonça', 'https://i.ytimg.com/vi/K4DyBUG242c/hqdefault.jpg', 208, 'Sertanejo', 115),
  ('8Z1eMy2FoX4', 'Fio de Cabelo (Karaokê)', 'Chitãozinho & Xororó', 'https://i.ytimg.com/vi/8Z1eMy2FoX4/hqdefault.jpg', 194, 'Sertanejo', 76),
  ('YqeW9_5kURI', 'Medo Bobo (Karaokê)', 'Maiara & Maraisa', 'https://i.ytimg.com/vi/YqeW9_5kURI/hqdefault.jpg', 176, 'Sertanejo', 91),
  ('JGwWNGJdvx8', 'Largado às Traças (Karaokê)', 'Zé Neto & Cristiano', 'https://i.ytimg.com/vi/JGwWNGJdvx8/hqdefault.jpg', 199, 'Sertanejo', 88),

  -- MPB
  ('kJQP7kiw5Fk', 'Trem das Onze (Karaokê)', 'Adoniran Barbosa', 'https://i.ytimg.com/vi/kJQP7kiw5Fk/hqdefault.jpg', 165, 'MPB', 63),
  ('9bZkp7q19f0', 'Garota de Ipanema (Karaokê)', 'Tom Jobim & Vinícius', 'https://i.ytimg.com/vi/9bZkp7q19f0/hqdefault.jpg', 198, 'MPB', 74),
  ('hT_nvWreIhg', 'Aquarela (Karaokê)', 'Toquinho', 'https://i.ytimg.com/vi/hT_nvWreIhg/hqdefault.jpg', 252, 'MPB', 57),
  ('OPf0YbXqDm0', 'Sozinho (Karaokê)', 'Caetano Veloso', 'https://i.ytimg.com/vi/OPf0YbXqDm0/hqdefault.jpg', 184, 'MPB', 82),
  ('YQHsXMglC9A', 'Gostava Tanto de Você (Karaokê)', 'Tim Maia', 'https://i.ytimg.com/vi/YQHsXMglC9A/hqdefault.jpg', 256, 'MPB', 105),
  ('2Vv-BfVoq4g', 'Azul da Cor do Mar (Karaokê)', 'Tim Maia', 'https://i.ytimg.com/vi/2Vv-BfVoq4g/hqdefault.jpg', 200, 'MPB', 69),
  ('CevxZvSJLk8', 'Velha Infância (Karaokê)', 'Tribalistas', 'https://i.ytimg.com/vi/CevxZvSJLk8/hqdefault.jpg', 242, 'MPB', 79),

  -- Rock Nacional
  ('fJ9rUzIMcZQ', 'Tempo Perdido (Karaokê)', 'Legião Urbana', 'https://i.ytimg.com/vi/fJ9rUzIMcZQ/hqdefault.jpg', 302, 'Rock Nacional', 112),
  ('dQw4w9WgXcQ', 'Pais e Filhos (Karaokê)', 'Legião Urbana', 'https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg', 306, 'Rock Nacional', 93),
  ('ktvTqknDobU', 'Anna Júlia (Karaokê)', 'Los Hermanos', 'https://i.ytimg.com/vi/ktvTqknDobU/hqdefault.jpg', 213, 'Rock Nacional', 108),
  ('RgKAFK5djSk', 'Malandragem (Karaokê)', 'Cássia Eller', 'https://i.ytimg.com/vi/RgKAFK5djSk/hqdefault.jpg', 250, 'Rock Nacional', 96),
  ('60ItHLz5WEA', 'Exagerado (Karaokê)', 'Cazuza', 'https://i.ytimg.com/vi/60ItHLz5WEA/hqdefault.jpg', 224, 'Rock Nacional', 87),
  ('SlPhMPnQ58k', 'Meu Erro (Karaokê)', 'Os Paralamas do Sucesso', 'https://i.ytimg.com/vi/SlPhMPnQ58k/hqdefault.jpg', 208, 'Rock Nacional', 72),
  ('lp-EO5I60KA', 'Pelados em Santos (Karaokê)', 'Mamonas Assassinas', 'https://i.ytimg.com/vi/lp-EO5I60KA/hqdefault.jpg', 202, 'Rock Nacional', 81),

  -- Pop Internacional
  ('450p7goxZqg', 'Bohemian Rhapsody (Karaoke)', 'Queen', 'https://i.ytimg.com/vi/450p7goxZqg/hqdefault.jpg', 355, 'Pop Internacional', 130),
  ('RBumgq5yVrA', 'Shallow (Karaoke)', 'Lady Gaga & Bradley Cooper', 'https://i.ytimg.com/vi/RBumgq5yVrA/hqdefault.jpg', 216, 'Pop Internacional', 95),
  ('09R8_2nJtjg', 'Rolling in the Deep (Karaoke)', 'Adele', 'https://i.ytimg.com/vi/09R8_2nJtjg/hqdefault.jpg', 228, 'Pop Internacional', 89),
  ('pRpeEdMmmQ0', 'Someone Like You (Karaoke)', 'Adele', 'https://i.ytimg.com/vi/pRpeEdMmmQ0/hqdefault.jpg', 285, 'Pop Internacional', 83),
  ('IcrbM1l_BoI', 'Sweet Child O Mine (Karaoke)', 'Guns N Roses', 'https://i.ytimg.com/vi/IcrbM1l_BoI/hqdefault.jpg', 356, 'Pop Internacional', 77),
  ('LsoLEjrDogU', 'I Will Survive (Karaoke)', 'Gloria Gaynor', 'https://i.ytimg.com/vi/LsoLEjrDogU/hqdefault.jpg', 198, 'Pop Internacional', 102),
  ('uelHwf8o7_U', 'My Way (Karaoke)', 'Frank Sinatra', 'https://i.ytimg.com/vi/uelHwf8o7_U/hqdefault.jpg', 275, 'Pop Internacional', 64),

  -- Pagode
  ('ptKq6_n9z3k', 'Deixa Acontecer (Karaokê)', 'Grupo Revelação', 'https://i.ytimg.com/vi/ptKq6_n9z3k/hqdefault.jpg', 240, 'Pagode', 109),
  ('X2WH8mHJnhM', 'Cheia de Manias (Karaokê)', 'Raça Negra', 'https://i.ytimg.com/vi/X2WH8mHJnhM/hqdefault.jpg', 212, 'Pagode', 118),
  ('QJO3ROT-A4E', 'Pé na Areia (Karaokê)', 'Diogo Nogueira', 'https://i.ytimg.com/vi/QJO3ROT-A4E/hqdefault.jpg', 215, 'Pagode', 80),
  ('nfWlot6h_JM', 'Tá Vendo Aquela Lua (Karaokê)', 'Exaltasamba', 'https://i.ytimg.com/vi/nfWlot6h_JM/hqdefault.jpg', 238, 'Pagode', 86),

  -- Axé / Forró
  ('uelHwf8o7_A', 'Asa Branca (Karaokê)', 'Luiz Gonzaga', 'https://i.ytimg.com/vi/uelHwf8o7_A/hqdefault.jpg', 178, 'Axé / Forró', 59),
  ('3AtDnEC4zak', 'Eva (Karaokê)', 'Banda Eva', 'https://i.ytimg.com/vi/3AtDnEC4zak/hqdefault.jpg', 244, 'Axé / Forró', 73),
  ('JRfuAukYTKg', 'Xote da Alegria (Karaokê)', 'Falamansa', 'https://i.ytimg.com/vi/JRfuAukYTKg/hqdefault.jpg', 234, 'Axé / Forró', 67),
  ('0KSOMA3QBU0', 'Sorte Grande (Poeira) (Karaokê)', 'Ivete Sangalo', 'https://i.ytimg.com/vi/0KSOMA3QBU0/hqdefault.jpg', 228, 'Axé / Forró', 92)
ON CONFLICT (youtube_video_id) DO NOTHING;
