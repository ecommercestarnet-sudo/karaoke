import { Radio, Sparkles, Wifi, WifiOff } from 'lucide-react';
import type { ConnectionStatus } from '../../types/karaoke';

export function ConnectionBadge({ status }: { status: ConnectionStatus }) {
  if (status === 'connected') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-xs font-medium text-emerald-300">
        <Wifi className="h-3.5 w-3.5" />
        Ao vivo
      </span>
    );
  }
  if (status === 'demo') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-neon-purple/40 bg-neon-purple/15 px-2.5 py-1 text-xs font-medium text-purple-200">
        <Sparkles className="h-3.5 w-3.5" />
        Demo Local
      </span>
    );
  }
  if (status === 'reconnecting') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/35 bg-amber-500/15 px-2.5 py-1 text-xs font-medium text-amber-200">
        <Radio className="h-3.5 w-3.5 animate-pulse" />
        Reconectando...
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-500/35 bg-rose-500/15 px-2.5 py-1 text-xs font-medium text-rose-200">
      <WifiOff className="h-3.5 w-3.5" />
      Offline
    </span>
  );
}
