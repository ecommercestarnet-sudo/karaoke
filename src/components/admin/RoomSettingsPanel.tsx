import { useState } from 'react';
import { RefreshCw, Save, Sparkles } from 'lucide-react';
import { karaokeService } from '../../services/karaokeService';
import { useToast } from '../../hooks/useToast';
import type { QuotaStatus, Room, RoomSettings } from '../../types/karaoke';

interface RoomSettingsPanelProps {
  room: Room;
  pin: string;
  quota: QuotaStatus;
}

export function RoomSettingsPanel({ room, pin, quota }: RoomSettingsPanelProps) {
  const { showToast } = useToast();
  const [blockedText, setBlockedText] = useState((room.settings.blocked_words || []).join(', '));

  const update = async (patch: Partial<RoomSettings>, rotatePin = false) => {
    try {
      await karaokeService.hostUpdateSettings(room, pin, patch, rotatePin);
      showToast('Configuração atualizada ao vivo!', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erro ao salvar.', 'error');
    }
  };

  const quotaPct = Math.min(100, Math.round((quota.search_calls / Math.max(1, quota.limit)) * 100));

  return (
    <div className="space-y-4">
      <div className="glass-panel rounded-3xl p-5">
        <h2 className="mb-4 font-display text-xl font-bold text-white">
          Regras da Sala (Tempo Real)
        </h2>

        <div className="grid gap-3 md:grid-cols-2">
          {[
            {
              key: 'fair_queue' as const,
              title: 'Fila Justa (Round-Robin)',
              desc: 'Intercala cantores para ninguém monopolizar o microfone.',
            },
            {
              key: 'auto_advance' as const,
              title: 'Avanço Automático',
              desc: 'Ao terminar a nota, chama automaticamente o próximo da fila.',
            },
            {
              key: 'moderation_enabled' as const,
              title: 'Moderação Manual de Pedidos',
              desc: 'Novos pedidos precisam ser aprovados antes de ir para a fila.',
            },
            {
              key: 'voting_enabled' as const,
              title: 'Votação do Público',
              desc: 'Permite dar notas e exibir placar ao final de cada música.',
            },
            {
              key: 'show_qr_on_tv' as const,
              title: 'Exibir QR Code no Telão',
              desc: 'Mantém um QR compacto visível durante as apresentações.',
            },
            {
              key: 'require_join_pin' as const,
              title: 'Exigir PIN da Noite ao Entrar',
              desc: 'Evita acessos de fotos antigas do QR Code.',
            },
          ].map((item) => (
            <label
              key={item.key}
              className="flex cursor-pointer items-center justify-between gap-3 rounded-2xl border border-white/10 bg-stage-bg/60 p-4"
            >
              <div>
                <p className="font-display text-sm font-bold text-white">{item.title}</p>
                <p className="text-xs text-zinc-400">{item.desc}</p>
              </div>
              <input
                type="checkbox"
                checked={Boolean(room.settings[item.key])}
                onChange={(e) => void update({ [item.key]: e.target.checked })}
                className="h-5 w-5 shrink-0 accent-purple-500"
              />
            </label>
          ))}
        </div>

        <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-white/10 bg-stage-bg/60 p-3.5">
            <label className="text-xs font-semibold text-zinc-400">Máx. músicas por pessoa</label>
            <select
              value={room.settings.max_pending_per_user}
              onChange={(e) => void update({ max_pending_per_user: Number(e.target.value) })}
              className="mt-2 w-full rounded-xl border border-white/10 bg-stage-card px-3 py-2 text-sm font-bold text-white"
            >
              <option value={1}>1 música</option>
              <option value={2}>2 músicas</option>
              <option value={3}>3 músicas</option>
              <option value={5}>5 músicas</option>
            </select>
          </div>

          <div className="rounded-2xl border border-white/10 bg-stage-bg/60 p-3.5">
            <label className="text-xs font-semibold text-zinc-400">Mín. votos p/ Ranking</label>
            <input
              type="number"
              min={0}
              max={50}
              value={room.settings.min_votes_for_ranking}
              onChange={(e) =>
                void update({ min_votes_for_ranking: Math.max(0, Number(e.target.value)) })
              }
              className="mt-2 w-full rounded-xl border border-white/10 bg-stage-card px-3 py-2 text-sm font-bold text-white"
            />
          </div>

          <div className="rounded-2xl border border-white/10 bg-stage-bg/60 p-3.5">
            <label className="text-xs font-semibold text-zinc-400">Vinheta Chamada (seg)</label>
            <input
              type="number"
              min={3}
              max={45}
              value={room.settings.up_next_seconds}
              onChange={(e) =>
                void update({
                  up_next_seconds: Math.min(45, Math.max(3, Number(e.target.value))),
                })
              }
              className="mt-2 w-full rounded-xl border border-white/10 bg-stage-card px-3 py-2 text-sm font-bold text-white"
            />
          </div>

          <div className="rounded-2xl border border-white/10 bg-stage-bg/60 p-3.5">
            <label className="text-xs font-semibold text-zinc-400">Tempo do Placar (seg)</label>
            <input
              type="number"
              min={4}
              max={30}
              value={room.settings.results_seconds}
              onChange={(e) =>
                void update({
                  results_seconds: Math.min(30, Math.max(4, Number(e.target.value))),
                })
              }
              className="mt-2 w-full rounded-xl border border-white/10 bg-stage-card px-3 py-2 text-sm font-bold text-white"
            />
          </div>
        </div>

        {/* Blocked words */}
        <div className="mt-5 rounded-2xl border border-white/10 bg-stage-bg/60 p-4">
          <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-zinc-400">
            Palavras bloqueadas em apelidos (separadas por vírgula)
          </label>
          <div className="flex flex-col gap-2 sm:flex-row">
            <input
              value={blockedText}
              onChange={(e) => setBlockedText(e.target.value)}
              className="flex-1 rounded-xl border border-white/10 bg-stage-card px-3.5 py-2.5 text-sm text-white"
            />
            <button
              type="button"
              onClick={() =>
                void update({
                  blocked_words: blockedText
                    .split(',')
                    .map((w) => w.trim())
                    .filter(Boolean),
                })
              }
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-neon-purple px-4 py-2.5 text-xs font-bold text-white"
            >
              <Save className="h-4 w-4" />
              Salvar Lista
            </button>
          </div>
        </div>

        {/* Rotating PIN quick action */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-stage-bg/60 p-4">
          <div>
            <p className="text-sm font-bold text-white">PIN da Noite Atual: {room.join_pin}</p>
            <p className="text-xs text-zinc-400">
              Ao rotacionar o PIN, apenas quem estiver vendo o Telão consegue entrar.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void update({}, true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-amber-500/35 bg-amber-500/15 px-3.5 py-2 text-xs font-bold text-amber-200 hover:bg-amber-500/25"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Rotacionar PIN
          </button>
        </div>
      </div>

      {/* YouTube Quota Monitor */}
      <div className="glass-panel rounded-3xl p-5">
        <div className="mb-2 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-neon-cyan" />
            <h3 className="font-display text-base font-bold text-white">
              Cota Diária Gratuita da YouTube Data API v3
            </h3>
          </div>
          <span className="font-display text-sm font-bold text-neon-cyan">
            {quota.search_calls} / {quota.limit} buscas
          </span>
        </div>
        <div className="h-2.5 w-full overflow-hidden rounded-full bg-white/10">
          <div
            className={`h-full transition-all ${
              quotaPct > 80 ? 'bg-amber-400' : 'bg-gradient-to-r from-neon-cyan to-neon-purple'
            }`}
            style={{ width: `${quotaPct}%` }}
          />
        </div>
        <p className="mt-2 text-xs text-zinc-400">
          O catálogo local e o recurso &ldquo;Colar link do YouTube&rdquo; gastam{' '}
          <strong className="text-white">zero buscas</strong>. Ao atingir {quota.limit}/dia, o
          sistema continua funcionando normalmente usando o catálogo em cache.
        </p>
      </div>
    </div>
  );
}
