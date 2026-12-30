# 🎤 PalcoLivre — Sistema de Karaokê Profissional (R$ 0)

Sistema completo de karaokê em tempo real com **3 telas dedicadas**, **fila justa (Round-Robin)**, **QR Code local para impressão**, **votação ao vivo com ranking**, **chuva de reações**, **busca híbrida no YouTube com cache inteligente** e **custo total de ferramentas R$ 0**.

---

## ✨ Principais Recursos

| Tela | Rota | Função |
|------|------|--------|
| **Início / Criar Sala** | `/` e `/criar-sala` | Cria novas salas com PIN, entra por código ou abre o **Modo Demonstração** em 3 abas |
| **Telão / Palco (TV)** | `/tv/:roomCode` | 6 estados sincronizados (`IDLE`, `UP_NEXT`, `PLAYING`, `RESULTS`, `INTERMISSION`, `RANKING`), player oficial YouTube IFrame API, confete para notas >= 8.5, Web Audio API e chuva de reações |
| **Celular do Público** | `/sala/:roomCode` | Mobile-first/PWA sem cadastro (Apelido + Avatar), votação 1–5 estrelas ou 0–10, busca local + colar link YouTube (oEmbed gratuito), fila com estimativa de espera e alerta com vibração |
| **Painel do KJ / Host** | `/admin/:roomCode` (ou `/dj/:roomCode`) | Protegido por PIN, controle remoto do telão, fila com **Drag & Drop**, aprovações, playlists (*Shows*), moderação, relatório CSV e gerador de QR Code para impressão (PNG / Cartões de mesa) |

### Estratégia 100% Gratuita (R$ 0)
- **Frontend:** React + TypeScript + Vite + Tailwind CSS + Lucide Icons + Framer Motion + Canvas Confetti + `@dnd-kit` + `qrcode.react`.
- **Backend / Realtime / Auth:** **Supabase Free** (PostgreSQL com RLS + RPCs seguras + Realtime Postgres Changes + Broadcast para reações).
- **Músicas / Vídeos:** **YouTube IFrame Player API** oficial + **Catálogo local em cache** (`songs_catalog`) + **Colar Link Direto via oEmbed público** (zero cota!) + **YouTube Data API v3 opcional** protegida por limite diário de 90 buscas.
- **Hospedagem gratuita:** Pronto para **Vercel** (`vercel.json`), **Netlify** ou **Cloudflare Pages** (`public/_redirects`).

---

## 🚀 Rodar Localmente (Modo Demonstração Imediato)

Sem precisar configurar nenhuma chave de API ou banco de dados, você já pode testar **todas as 3 telas sincronizadas em tempo real entre abas** (via `localStorage` + `BroadcastChannel`):

```bash
npm install
npm run dev
```

1. Abra `http://localhost:5173`.
2. Clique em **Abrir Demo Ao Vivo** ou abra as 3 telas em abas separadas:
   - Telão: `http://localhost:5173/tv/DEMO-2026`
   - Celular do Público: `http://localhost:5173/sala/DEMO-2026`
   - Painel do KJ: `http://localhost:5173/admin/DEMO-2026` (**PIN padrão: `1234`**)
3. Faça um pedido na aba do Público, mande reações 🔥👏 e controle o telão pelo Painel do KJ!

---

## 🗄️ Configurar Supabase Free (Produção em Tempo Real)

1. Crie uma conta e projeto gratuito em [supabase.com](https://supabase.com).
2. No painel do projeto, abra **SQL Editor** e execute, nesta ordem:
   - [`supabase/migrations/001_initial_schema.sql`](supabase/migrations/001_initial_schema.sql) (tabelas, índices, triggers, RLS, RPCs e Realtime)
   - [`supabase/seed.sql`](supabase/seed.sql) (36 clássicos de karaokê prontos para uso)
3. Em **Project Settings → API**, copie a `Project URL` e a `anon public key`.
4. Copie `.env.example` para `.env` e preencha:
   ```env
   VITE_SUPABASE_URL=https://seu-projeto.supabase.co
   VITE_SUPABASE_ANON_KEY=sua_chave_anon_aqui
   ```
5. (Opcional) Em **Authentication → Providers**, ative **Anonymous Sign-Ins** se desejar `auth.uid()` para cada dispositivo (o sistema também funciona com `device_token` persistido localmente caso prefira manter desativado).
6. Reinicie `npm run dev` — o badge no topo mudará para **Supabase Conectado**!

> **Dica de manutenção (Plano Free):** projetos Supabase gratuitos pausam após 7 dias sem uso e não têm backup automático. Abra o painel antes do evento para "acordar" o banco e faça backups periódicos com `supabase db dump`.

---

## 🔎 Configurar YouTube Data API v3 (Opcional e Gratuita)

O sistema **já funciona 100% sem chave da API do YouTube** usando o catálogo local + **Colar link do YouTube (oEmbed)**.

Caso queira habilitar a busca direta de novos vídeos no YouTube (cota gratuita padrão: 100 buscas/dia, com trava automática em **90/dia** + cache no Postgres):

1. No [Google Cloud Console](https://console.cloud.google.com), crie um projeto gratuito e ative a **YouTube Data API v3**.
2. Crie uma **Chave de API** e restrinja-a apenas à *YouTube Data API v3*.
3. **Opção A — Supabase Edge Function (recomendado):**
   ```bash
   supabase secrets set YOUTUBE_API_KEY=SUA_CHAVE_AQUI
   supabase functions deploy search-songs
   ```
4. **Opção B — Vercel Serverless Function:**
   - Adicione `YOUTUBE_API_KEY` nas *Environment Variables* do projeto na Vercel.
   - Defina no frontend: `VITE_SEARCH_ENDPOINT=/api/search-songs`.

---

## ☁️ Deploy Gratuito

### Vercel
1. Suba o repositório para o GitHub.
2. Importe na [Vercel](https://vercel.com) (framework **Vite** detectado automaticamente).
3. Configure `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` (e opcionalmente `VITE_SEARCH_ENDPOINT` / `YOUTUBE_API_KEY`).
4. Clique em **Deploy**. O arquivo [`vercel.json`](vercel.json) já configura os rewrites de SPA.

### Cloudflare Pages / Netlify
- Build command: `npm run build`
- Output directory: `dist`
- O arquivo [`public/_redirects`](public/_redirects) garante que `/tv/...`, `/sala/...` e `/admin/...` abram corretamente ao recarregar a página.

---

## ✅ Checklist para Dia de Evento

- [ ] Abrir o Painel do KJ e a TV 10 minutos antes para testar áudio e Wi-Fi.
- [ ] Clicar em **"Ativar Telão com Áudio"** na TV (obrigatório para autoplay com som).
- [ ] Conferir se o QR Code na TV ou nos cartões impressos abre `/sala/CODIGO` no celular.
- [ ] Fazer 1 pedido teste pelo celular e verificar se entra na fila do KJ.
- [ ] Se a casa lotar, ligar **Moderação Manual** e/ou exigir **PIN Rotativo da Noite**.
- [ ] Ao final, exportar o **Relatório CSV** na aba Moderação & Relatório.

---

## ⚖️ Termos do YouTube e Direitos Autorais (ECAD)

- Este software usa exclusivamente o **player oficial incorporado do YouTube (IFrame Player API)**, sem download de mídia, sem remoção de anúncios e sem reprodução oculta em segundo plano.
- Vídeos bloqueados para incorporação (erros `100`, `101`, `150`) são marcados automaticamente e pulados sem travar o telão.
- **ECAD:** o sistema gerencia a fila e a interação do público; **não licencia a execução pública das músicas**. Estabelecimentos comerciais devem manter sua regularização junto ao ECAD e órgãos competentes.
