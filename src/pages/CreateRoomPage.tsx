import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Check,
  Copy,
  KeyRound,
  Mic2,
  MonitorPlay,
  RefreshCw,
  SlidersHorizontal,
  Smartphone,
} from 'lucide-react';
import { generateRoomCode } from '../lib/fairQueue';
import { karaokeService, saveHostPin } from '../services/karaokeService';
import { useToast } from '../hooks/useToast';
import { DEFAULT_ROOM_SETTINGS, type Room, type RoomSettings } from '../types/karaoke';

export function CreateRoomPage() {
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [name, setName] = useState('');
  const [code, setCode] = useState(() => generateRoomCode());
  const [pin, setPin] = useState('1234');
  const [settings, setSettings] = useState<RoomSettings>({ ...DEFAULT_ROOM_SETTINGS });
  const [creating, setCreating] = useState(false);
  const [createdRoom, setCreatedRoom] = useState<Room | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (name.trim().length < 2) {
      showToast('Informe o nome do bar, evento ou festa.', 'warning');
      return;
    }
    if (code.trim().length < 3) {
      showToast('O código da sala deve ter pelo menos 3 caracteres.', 'warning');
      return;
    }
    if (pin.trim().length < 4) {
      showToast('O PIN do organizador deve ter pelo menos 4 dígitos.', 'warning');
      return;
    }

    setCreating(true);
    try {
      const room = await karaokeService.createRoom(code, name, pin, settings);
      saveHostPin(room.code, pin.trim());
      setCreatedRoom(room);
      showToast('Sala criada com sucesso! Tudo pronto para o show.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erro ao criar sala.', 'error');
    } finally {
      setCreating(false);
    }
  };

  const copyLink = async (label: string, path: string) => {
    const full = `${window.location.origin}${path}`;
    try {
      await navigator.clipboard.writeText(full);
      setCopiedKey(label);
      showToast(`Link de ${label} copiado!`, 'success');
      window.setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      showToast(full, 'info');
    }
  };

  if (createdRoom) {
    const links = [
      {
        key: 'TV',
        label: 'Tela do Palco / TV',
        path: `/tv/${createdRoom.code}`,
        icon: <MonitorPlay className="h-5 w-5 text-neon-cyan" />,
        desc: 'Abra no notebook conectado à TV ou projetor.',
      },
      {
        key: 'Público',
        label: 'App do Público (QR Code)',
        path: `/sala/${createdRoom.code}`,
        icon: <Smartphone className="h-5 w-5 text-neon-purple" />,
        desc: 'Link para os convidados pedirem músicas e votarem.',
      },
      {
        key: 'KJ',
        label: 'Painel do Organizador / KJ',
        path: `/admin/${createdRoom.code}`,
        icon: <SlidersHorizontal className="h-5 w-5 text-neon-magenta" />,
        desc: `Acesso protegido pelo PIN: ${pin}`,
      },
    ];

    return (
      <div className="min-h-screen bg-stage-bg bg-stage-radial px-4 py-10">
        <div className="mx-auto max-w-2xl">
          <div className="glass-panel rounded-3xl p-6 sm:p-8">
            <div className="mb-4 inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-500/20 text-emerald-300">
              <Check className="h-6 w-6" />
            </div>
            <h1 className="font-display text-3xl font-bold text-white">
              {createdRoom.name} está no ar!
            </h1>
            <p className="mt-2 text-zinc-300">
              Código da sala:{' '}
              <span className="rounded-lg bg-white/10 px-2.5 py-1 font-display font-bold tracking-wider text-neon-cyan">
                {createdRoom.code}
              </span>
            </p>

            <div className="mt-6 space-y-3">
              {links.map((l) => (
                <div
                  key={l.key}
                  className="flex flex-col gap-3 rounded-2xl border border-white/10 bg-stage-bg/70 p-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex items-start gap-3">
                    <div className="mt-0.5 rounded-xl bg-white/5 p-2.5">{l.icon}</div>
                    <div>
                      <p className="font-display font-bold text-white">{l.label}</p>
                      <p className="text-xs text-zinc-400">{l.desc}</p>
                      <code className="mt-1 block text-xs text-zinc-300">{l.path}</code>
                    </div>
                  </div>
                  <div className="flex shrink-0 gap-2">
                    <button
                      type="button"
                      onClick={() => copyLink(l.key, l.path)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs font-semibold text-zinc-200 hover:bg-white/10"
                    >
                      {copiedKey === l.key ? (
                        <Check className="h-3.5 w-3.5 text-emerald-400" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                      Copiar
                    </button>
                    <button
                      type="button"
                      onClick={() => navigate(l.path)}
                      className="rounded-xl bg-neon-purple px-3.5 py-2 text-xs font-semibold text-white hover:bg-purple-500"
                    >
                      Abrir
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-6 flex flex-wrap justify-between gap-3">
              <Link to="/" className="text-sm font-medium text-zinc-400 hover:text-white">
                ← Voltar ao início
              </Link>
              <button
                type="button"
                onClick={() => navigate(`/admin/${createdRoom.code}`)}
                className="rounded-xl bg-gradient-to-r from-neon-purple to-neon-magenta px-5 py-2.5 text-sm font-bold text-white shadow-neon-purple"
              >
                Ir para o Painel do KJ
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-stage-bg bg-stage-radial px-4 py-8 sm:py-12">
      <div className="mx-auto max-w-2xl">
        <Link
          to="/"
          className="mb-6 inline-flex items-center gap-1.5 text-sm font-medium text-zinc-400 transition hover:text-white"
        >
          <ArrowLeft className="h-4 w-4" />
          Voltar
        </Link>

        <div className="glass-panel rounded-3xl p-6 sm:p-8">
          <div className="mb-6 flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-neon-purple to-neon-magenta shadow-neon-purple">
              <Mic2 className="h-5 w-5 text-white" />
            </div>
            <div>
              <h1 className="font-display text-2xl font-bold text-white">Criar Nova Sala</h1>
              <p className="text-sm text-zinc-400">
                Configure seu evento em segundos e gere o QR Code na hora.
              </p>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label className="mb-1.5 block text-sm font-medium text-zinc-200">
                Nome do Bar, Festa ou Evento
              </label>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ex.: Sexta do Karaokê — Bar do Zé"
                required
                className="w-full rounded-xl border border-white/10 bg-stage-bg px-4 py-3 text-white placeholder:text-zinc-500 focus:border-neon-purple focus:outline-none focus:ring-2 focus:ring-neon-purple/30"
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-sm font-medium text-zinc-200">
                  Código Único da Sala
                </label>
                <div className="flex gap-2">
                  <input
                    value={code}
                    onChange={(e) =>
                      setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9-]/g, ''))
                    }
                    maxLength={16}
                    required
                    className="flex-1 rounded-xl border border-white/10 bg-stage-bg px-4 py-3 font-display font-bold uppercase tracking-wider text-neon-cyan focus:border-neon-cyan focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setCode(generateRoomCode())}
                    className="rounded-xl border border-white/10 bg-white/5 px-3 text-zinc-300 hover:bg-white/10 hover:text-white"
                    title="Gerar outro código"
                  >
                    <RefreshCw className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div>
                <label className="mb-1.5 flex items-center gap-1.5 text-sm font-medium text-zinc-200">
                  <KeyRound className="h-4 w-4 text-neon-magenta" />
                  PIN do Organizador (KJ)
                </label>
                <input
                  value={pin}
                  onChange={(e) => setPin(e.target.value.replace(/\s/g, ''))}
                  minLength={4}
                  maxLength={12}
                  required
                  placeholder="Ex.: 1234"
                  className="w-full rounded-xl border border-white/10 bg-stage-bg px-4 py-3 font-display font-bold tracking-widest text-white focus:border-neon-magenta focus:outline-none"
                />
              </div>
            </div>

            <div className="rounded-2xl border border-white/10 bg-stage-bg/60 p-4">
              <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-zinc-400">
                Regras iniciais (pode mudar ao vivo no painel)
              </p>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-white/5 bg-white/[0.03] p-3">
                  <div>
                    <p className="text-sm font-semibold text-white">Fila Justa (Round-Robin)</p>
                    <p className="text-xs text-zinc-400">Intercala os cantores</p>
                  </div>
                  <input
                    type="checkbox"
                    checked={settings.fair_queue}
                    onChange={(e) => setSettings((s) => ({ ...s, fair_queue: e.target.checked }))}
                    className="h-5 w-5 accent-purple-500"
                  />
                </label>

                <label className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-white/5 bg-white/[0.03] p-3">
                  <div>
                    <p className="text-sm font-semibold text-white">Votação do Público</p>
                    <p className="text-xs text-zinc-400">Notas de 0 a 10 e ranking</p>
                  </div>
                  <input
                    type="checkbox"
                    checked={settings.voting_enabled}
                    onChange={(e) =>
                      setSettings((s) => ({ ...s, voting_enabled: e.target.checked }))
                    }
                    className="h-5 w-5 accent-pink-500"
                  />
                </label>

                <label className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-white/5 bg-white/[0.03] p-3">
                  <div>
                    <p className="text-sm font-semibold text-white">Moderação Manual</p>
                    <p className="text-xs text-zinc-400">KJ aprova cada pedido</p>
                  </div>
                  <input
                    type="checkbox"
                    checked={settings.moderation_enabled}
                    onChange={(e) =>
                      setSettings((s) => ({ ...s, moderation_enabled: e.target.checked }))
                    }
                    className="h-5 w-5 accent-cyan-500"
                  />
                </label>

                <div className="flex items-center justify-between gap-3 rounded-xl border border-white/5 bg-white/[0.03] p-3">
                  <div>
                    <p className="text-sm font-semibold text-white">Máx. por pessoa</p>
                    <p className="text-xs text-zinc-400">Pedidos ativos na fila</p>
                  </div>
                  <select
                    value={settings.max_pending_per_user}
                    onChange={(e) =>
                      setSettings((s) => ({
                        ...s,
                        max_pending_per_user: Number(e.target.value),
                      }))
                    }
                    className="rounded-lg border border-white/10 bg-stage-card px-2.5 py-1.5 text-sm font-bold text-white"
                  >
                    <option value={1}>1</option>
                    <option value={2}>2</option>
                    <option value={3}>3</option>
                    <option value={5}>5</option>
                  </select>
                </div>
              </div>
            </div>

            <button
              type="submit"
              disabled={creating}
              className="w-full rounded-2xl bg-gradient-to-r from-neon-purple via-neon-magenta to-neon-cyan py-3.5 text-base font-bold text-white shadow-neon-purple transition hover:brightness-110 disabled:opacity-50"
            >
              {creating ? 'Criando sala...' : 'Criar Sala e Gerar Links'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
