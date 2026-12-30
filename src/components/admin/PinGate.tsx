import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { KeyRound, Lock, ShieldCheck } from 'lucide-react';
import { karaokeService } from '../../services/karaokeService';

interface PinGateProps {
  roomCode: string;
  roomName: string;
  isDemo: boolean;
  onUnlock: (pin: string) => void;
}

export function PinGate({ roomCode, roomName, isDemo, onUnlock }: PinGateProps) {
  const [pin, setPin] = useState('');
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setChecking(true);
    try {
      const ok = await karaokeService.verifyHostPin(roomCode, pin);
      if (ok) {
        onUnlock(pin.trim());
      } else {
        setError('PIN inválido. Tente novamente.');
      }
    } catch {
      setError('Erro ao verificar PIN.');
    } finally {
      setChecking(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-stage-bg bg-stage-radial px-4 py-10">
      <div className="glass-panel w-full max-w-md rounded-3xl p-7 text-center shadow-2xl">
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-neon-magenta to-neon-purple shadow-neon-magenta">
          <Lock className="h-7 w-7 text-white" />
        </div>

        <p className="text-xs font-bold uppercase tracking-widest text-neon-cyan">
          Painel do KJ • {roomCode}
        </p>
        <h1 className="mt-1 font-display text-2xl font-bold text-white">{roomName}</h1>
        <p className="mt-1 text-sm text-zinc-400">
          Digite o PIN de organizador para controlar o telão e gerenciar a fila.
        </p>

        {isDemo && (
          <div className="mt-4 inline-flex items-center gap-2 rounded-full border border-neon-purple/40 bg-neon-purple/15 px-3.5 py-1 text-xs font-semibold text-purple-200">
            <ShieldCheck className="h-3.5 w-3.5" />
            Modo Demo — PIN padrão: <strong className="text-white">1234</strong>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div className="relative">
            <KeyRound className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-zinc-400" />
            <input
              type="password"
              value={pin}
              onChange={(e) => setPin(e.target.value)}
              placeholder="PIN do KJ"
              autoFocus
              required
              className="w-full rounded-xl border border-white/10 bg-stage-bg py-3.5 pl-12 pr-4 text-center font-display text-xl font-bold tracking-[0.3em] text-white focus:border-neon-magenta focus:outline-none focus:ring-2 focus:ring-neon-magenta/30"
            />
          </div>

          {error && <p className="text-sm font-medium text-rose-400">{error}</p>}

          <button
            type="submit"
            disabled={checking}
            className="w-full rounded-2xl bg-gradient-to-r from-neon-purple to-neon-magenta py-3.5 font-display text-base font-bold text-white shadow-neon-magenta transition hover:brightness-110 disabled:opacity-50"
          >
            {checking ? 'Verificando...' : 'Entrar no Painel'}
          </button>
        </form>

        <Link to="/" className="mt-5 inline-block text-xs text-zinc-400 hover:text-white">
          ← Voltar ao início
        </Link>
      </div>
    </div>
  );
}
