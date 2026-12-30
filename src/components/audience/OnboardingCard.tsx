import { useState, type FormEvent } from 'react';
import { Mic2, ShieldCheck } from 'lucide-react';
import { AVATAR_EMOJIS, type Room } from '../../types/karaoke';

interface OnboardingCardProps {
  room: Room;
  onJoin: (payload: {
    displayName: string;
    avatar: string;
    tableLabel: string;
    joinPin: string;
  }) => Promise<void>;
}

export function OnboardingCard({ room, onJoin }: OnboardingCardProps) {
  const [displayName, setDisplayName] = useState('');
  const [tableLabel, setTableLabel] = useState('');
  const [avatar, setAvatar] = useState<string>(AVATAR_EMOJIS[0]);
  const [joinPin, setJoinPin] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (displayName.trim().length < 2) {
      setError('Digite seu nome ou apelido (mínimo 2 letras).');
      return;
    }
    setError('');
    setSubmitting(true);
    try {
      await onJoin({ displayName, avatar, tableLabel, joinPin });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível entrar na sala.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-stage-bg bg-stage-radial px-4 py-8">
      <div className="glass-panel w-full max-w-md rounded-3xl p-6 shadow-2xl">
        <div className="mb-5 text-center">
          <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-neon-purple via-neon-magenta to-neon-cyan shadow-neon-purple">
            <Mic2 className="h-7 w-7 text-white" />
          </div>
          <p className="text-xs font-bold uppercase tracking-widest text-neon-cyan">
            Sala {room.code}
          </p>
          <h1 className="mt-1 font-display text-2xl font-bold text-white">{room.name}</h1>
          <p className="mt-1 text-sm text-zinc-400">
            Sem cadastro! Escolha seu apelido e avatar para cantar e votar.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-sm font-medium text-zinc-200">
              Seu Nome ou Apelido
            </label>
            <input
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              maxLength={28}
              placeholder="Ex.: Mariana, João da Mesa 5..."
              autoFocus
              required
              className="w-full rounded-xl border border-white/10 bg-stage-bg px-4 py-3.5 text-base text-white placeholder:text-zinc-500 focus:border-neon-purple focus:outline-none focus:ring-2 focus:ring-neon-purple/30"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-zinc-200">
              Mesa ou Setor <span className="text-zinc-500">(opcional)</span>
            </label>
            <input
              value={tableLabel}
              onChange={(e) => setTableLabel(e.target.value)}
              maxLength={18}
              placeholder="Ex.: Mesa 04, Balcão"
              className="w-full rounded-xl border border-white/10 bg-stage-bg px-4 py-3 text-base text-white placeholder:text-zinc-500 focus:border-neon-purple focus:outline-none"
            />
          </div>

          {room.settings.require_join_pin && (
            <div>
              <label className="mb-1.5 flex items-center gap-1.5 text-sm font-medium text-amber-200">
                <ShieldCheck className="h-4 w-4" />
                PIN da Noite (mostrado no Telão)
              </label>
              <input
                value={joinPin}
                onChange={(e) => setJoinPin(e.target.value)}
                maxLength={6}
                placeholder="Ex.: 4821"
                required
                className="w-full rounded-xl border border-amber-500/40 bg-stage-bg px-4 py-3 font-display text-lg font-bold tracking-widest text-amber-200 focus:border-amber-400 focus:outline-none"
              />
            </div>
          )}

          <div>
            <label className="mb-2 block text-sm font-medium text-zinc-200">
              Escolha seu Avatar
            </label>
            <div className="grid grid-cols-6 gap-2">
              {AVATAR_EMOJIS.map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  onClick={() => setAvatar(emoji)}
                  className={`flex h-12 items-center justify-center rounded-xl text-2xl transition ${
                    avatar === emoji
                      ? 'scale-105 border-2 border-neon-purple bg-neon-purple/25 shadow-neon-purple'
                      : 'border border-white/10 bg-white/5 hover:bg-white/10'
                  }`}
                >
                  {emoji}
                </button>
              ))}
            </div>
          </div>

          {error && (
            <p className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-sm text-rose-200">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-2xl bg-gradient-to-r from-neon-purple via-neon-magenta to-neon-cyan py-4 text-base font-bold text-white shadow-neon-purple transition hover:brightness-110 active:scale-[0.98] disabled:opacity-50"
          >
            {submitting ? 'Entrando...' : 'Entrar no Karaokê 🎤'}
          </button>
        </form>
      </div>
    </div>
  );
}
