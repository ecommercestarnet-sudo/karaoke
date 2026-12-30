import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  Mic2,
  MonitorPlay,
  Plus,
  QrCode,
  ShieldCheck,
  SlidersHorizontal,
  Smartphone,
  Sparkles,
  Users,
  Zap,
} from 'lucide-react';
import { demoStore } from '../lib/demoStore';
import { isSupabaseConfigured } from '../lib/supabase';

export function HomePage() {
  const navigate = useNavigate();
  const [roomCode, setRoomCode] = useState('');
  const [error, setError] = useState('');

  const handleEnter = (target: 'sala' | 'tv' | 'admin') => {
    const clean = roomCode.trim().toUpperCase();
    if (clean.length < 3) {
      setError('Digite o código da sala (ex.: DEMO-2026).');
      return;
    }
    setError('');
    navigate(`/${target}/${clean}`);
  };

  const handleOpenDemo = (target: 'sala' | 'tv' | 'admin') => {
    demoStore.ensureDemoRoom();
    navigate(`/${target}/DEMO-2026`);
  };

  return (
    <div className="min-h-screen bg-stage-bg bg-stage-radial">
      {/* Header */}
      <header className="mx-auto flex max-w-6xl items-center justify-between px-4 py-5 sm:px-6">
        <div className="flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-neon-purple via-neon-magenta to-neon-cyan shadow-neon-purple">
            <Mic2 className="h-5 w-5 text-white" />
          </div>
          <div>
            <span className="font-display text-lg font-bold tracking-tight text-white">
              PalcoLivre
            </span>
            <p className="text-[11px] font-medium text-zinc-400">Karaokê Profissional • R$ 0</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span
            className={`hidden items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium sm:inline-flex ${
              isSupabaseConfigured
                ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                : 'border-neon-purple/40 bg-neon-purple/15 text-purple-200'
            }`}
          >
            <span
              className={`h-2 w-2 rounded-full ${
                isSupabaseConfigured ? 'bg-emerald-400' : 'bg-neon-purple'
              }`}
            />
            {isSupabaseConfigured ? 'Supabase Conectado' : 'Modo Demo Pronto'}
          </span>
          <button
            type="button"
            onClick={() => navigate('/criar-sala')}
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-neon-purple to-neon-magenta px-4 py-2 text-sm font-semibold text-white shadow-neon-purple transition hover:brightness-110"
          >
            <Plus className="h-4 w-4" />
            Criar Sala
          </button>
        </div>
      </header>

      {/* Hero */}
      <main className="mx-auto max-w-6xl px-4 pb-20 pt-8 sm:px-6 sm:pt-14">
        <div className="grid gap-10 lg:grid-cols-12 lg:items-center">
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45 }}
            className="lg:col-span-7"
          >
            <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-neon-cyan/30 bg-neon-cyan/10 px-3.5 py-1.5 text-xs font-semibold text-cyan-200">
              <Sparkles className="h-3.5 w-3.5" />
              3 Telas Sincronizadas em Tempo Real • 100% Gratuito
            </div>

            <h1 className="font-display text-4xl font-bold leading-[1.1] tracking-tight text-white sm:text-6xl">
              O karaokê do seu bar com <span className="neon-text">fila justa</span> e show ao vivo.
            </h1>

            <p className="mt-5 max-w-2xl text-base leading-relaxed text-zinc-300 sm:text-lg">
              O público escaneia o QR Code no celular, pede músicas do catálogo local ou do YouTube,
              vota ao vivo e envia reações pro telão — enquanto o KJ comanda tudo sem mensalidade.
            </p>

            {/* Quick actions */}
            <div className="mt-8 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => navigate('/criar-sala')}
                className="inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-neon-purple via-neon-magenta to-neon-cyan px-6 py-3.5 text-base font-bold text-white shadow-neon-purple transition hover:brightness-110 active:scale-[0.98]"
              >
                Criar Nova Sala
                <ArrowRight className="h-5 w-5" />
              </button>
              <button
                type="button"
                onClick={() => handleOpenDemo('sala')}
                className="inline-flex items-center gap-2 rounded-2xl border border-white/15 bg-white/5 px-6 py-3.5 text-base font-semibold text-white transition hover:bg-white/10"
              >
                <Sparkles className="h-5 w-5 text-neon-cyan" />
                Abrir Demo Ao Vivo
              </button>
            </div>

            {/* Room code entry card */}
            <div className="glass-panel mt-8 rounded-2xl p-4 sm:p-5">
              <label
                htmlFor="room-code-input"
                className="mb-2 block text-xs font-semibold uppercase tracking-wider text-zinc-400"
              >
                Entrar em uma sala pelo código
              </label>
              <div className="flex flex-col gap-2.5 sm:flex-row">
                <input
                  id="room-code-input"
                  value={roomCode}
                  onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
                  placeholder="EX.: SHOW-4821 ou DEMO-2026"
                  className="flex-1 rounded-xl border border-white/10 bg-stage-bg px-4 py-3 font-display text-base font-semibold uppercase tracking-wider text-white placeholder:text-zinc-500 focus:border-neon-purple focus:outline-none focus:ring-2 focus:ring-neon-purple/30"
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleEnter('sala');
                  }}
                />
                <div className="grid grid-cols-3 gap-2 sm:flex">
                  <button
                    type="button"
                    onClick={() => handleEnter('sala')}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-neon-purple px-3.5 py-3 text-sm font-semibold text-white transition hover:bg-purple-500"
                  >
                    <Smartphone className="h-4 w-4" />
                    Público
                  </button>
                  <button
                    type="button"
                    onClick={() => handleEnter('tv')}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-neon-cyan/40 bg-neon-cyan/15 px-3.5 py-3 text-sm font-semibold text-cyan-100 transition hover:bg-neon-cyan/25"
                  >
                    <MonitorPlay className="h-4 w-4" />
                    Telão
                  </button>
                  <button
                    type="button"
                    onClick={() => handleEnter('admin')}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3.5 py-3 text-sm font-semibold text-zinc-100 transition hover:bg-white/10"
                  >
                    <SlidersHorizontal className="h-4 w-4" />
                    KJ
                  </button>
                </div>
              </div>
              {error && <p className="mt-2 text-xs font-medium text-rose-400">{error}</p>}
            </div>
          </motion.div>

          {/* Interactive 3-screen demo card */}
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.1 }}
            className="lg:col-span-5"
          >
            <div className="glass-panel relative overflow-hidden rounded-3xl p-6 shadow-2xl">
              <div className="mb-1 flex items-center justify-between">
                <span className="rounded-full bg-neon-magenta/20 px-3 py-1 text-xs font-bold text-pink-200">
                  TESTE AGORA • SEM CADASTRO
                </span>
                <span className="font-display text-xs font-bold text-zinc-400">
                  PIN KJ: <strong className="text-white">1234</strong>
                </span>
              </div>

              <h2 className="mt-3 font-display text-2xl font-bold text-white">
                Modo Demonstração (3 Telas)
              </h2>
              <p className="mt-1.5 text-sm text-zinc-300">
                Abra as 3 telas em abas separadas do navegador. Elas se sincronizam em tempo real
                instantaneamente via <code className="text-neon-cyan">BroadcastChannel</code>!
              </p>

              <div className="mt-5 space-y-3">
                <button
                  type="button"
                  onClick={() => handleOpenDemo('tv')}
                  className="group flex w-full items-center justify-between rounded-2xl border border-neon-cyan/30 bg-neon-cyan/10 p-4 text-left transition hover:bg-neon-cyan/20"
                >
                  <div className="flex items-center gap-3.5">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-neon-cyan/20 text-neon-cyan">
                      <MonitorPlay className="h-6 w-6" />
                    </div>
                    <div>
                      <p className="font-display font-bold text-white">1. Tela do Palco / TV</p>
                      <p className="text-xs text-zinc-300">/tv/DEMO-2026 • Player, QR Code e Reações</p>
                    </div>
                  </div>
                  <ArrowRight className="h-5 w-5 text-neon-cyan transition group-hover:translate-x-1" />
                </button>

                <button
                  type="button"
                  onClick={() => handleOpenDemo('sala')}
                  className="group flex w-full items-center justify-between rounded-2xl border border-neon-purple/35 bg-neon-purple/10 p-4 text-left transition hover:bg-neon-purple/20"
                >
                  <div className="flex items-center gap-3.5">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-neon-purple/20 text-neon-purple">
                      <Smartphone className="h-6 w-6" />
                    </div>
                    <div>
                      <p className="font-display font-bold text-white">2. App do Público (Celular)</p>
                      <p className="text-xs text-zinc-300">/sala/DEMO-2026 • Pedir, Votar e Ranking</p>
                    </div>
                  </div>
                  <ArrowRight className="h-5 w-5 text-neon-purple transition group-hover:translate-x-1" />
                </button>

                <button
                  type="button"
                  onClick={() => handleOpenDemo('admin')}
                  className="group flex w-full items-center justify-between rounded-2xl border border-neon-magenta/35 bg-neon-magenta/10 p-4 text-left transition hover:bg-neon-magenta/20"
                >
                  <div className="flex items-center gap-3.5">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-neon-magenta/20 text-neon-magenta">
                      <SlidersHorizontal className="h-6 w-6" />
                    </div>
                    <div>
                      <p className="font-display font-bold text-white">3. Painel do KJ / Host</p>
                      <p className="text-xs text-zinc-300">
                        /admin/DEMO-2026 • Controle Remoto & Drag&Drop
                      </p>
                    </div>
                  </div>
                  <ArrowRight className="h-5 w-5 text-neon-magenta transition group-hover:translate-x-1" />
                </button>
              </div>
            </div>
          </motion.div>
        </div>

        {/* Highlights grid */}
        <section className="mt-16 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            {
              icon: <Users className="h-5 w-5 text-neon-purple" />,
              title: 'Fila Justa (Round-Robin)',
              desc: 'Quem já cantou vai para a próxima rodada. Ninguém monopoliza o microfone.',
            },
            {
              icon: <QrCode className="h-5 w-5 text-neon-cyan" />,
              title: 'QR Code Local & Impressão',
              desc: 'Gerado no navegador sem API paga. Pronto para baixar PNG ou imprimir nas mesas.',
            },
            {
              icon: <Zap className="h-5 w-5 text-neon-magenta" />,
              title: 'Busca Híbrida + Cache',
              desc: 'Catálogo local primeiro + colar link do YouTube via oEmbed (zero cota!).',
            },
            {
              icon: <ShieldCheck className="h-5 w-5 text-emerald-400" />,
              title: 'RLS, Anti-Spam e Fallback',
              desc: 'Voto único no banco, trava de duplicidade e pulo automático se vídeo bloquear (101/150).',
            },
          ].map((item) => (
            <div
              key={item.title}
              className="rounded-2xl border border-white/10 bg-stage-card/70 p-5"
            >
              <div className="mb-3 inline-flex h-10 w-10 items-center justify-center rounded-xl bg-white/5">
                {item.icon}
              </div>
              <h3 className="font-display font-bold text-white">{item.title}</h3>
              <p className="mt-1 text-sm leading-relaxed text-zinc-400">{item.desc}</p>
            </div>
          ))}
        </section>

        <footer className="mt-16 border-t border-white/10 pt-6 text-center text-xs text-zinc-500">
          PalcoLivre • Projeto open source 100% gratuito (React, Vite, Tailwind, Supabase Free &
          YouTube IFrame API). A execução pública de músicas em estabelecimentos comerciais requer
          regularização de direitos autorais (ECAD).
        </footer>
      </main>
    </div>
  );
}
