import { useRef } from 'react';
import { QRCodeCanvas, QRCodeSVG } from 'qrcode.react';
import { Copy, Download, Mic2, Printer, RefreshCw } from 'lucide-react';
import { karaokeService } from '../../services/karaokeService';
import { useToast } from '../../hooks/useToast';
import type { Room } from '../../types/karaoke';

interface QrCodePrintPanelProps {
  room: Room;
  pin: string;
}

export function QrCodePrintPanel({ room, pin }: QrCodePrintPanelProps) {
  const { showToast } = useToast();
  const canvasWrapperRef = useRef<HTMLDivElement | null>(null);
  const joinUrl = `${window.location.origin}/sala/${room.code}`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(joinUrl);
      showToast('Link do público copiado!', 'success');
    } catch {
      showToast(joinUrl, 'info');
    }
  };

  const handleDownloadPng = () => {
    const canvas = canvasWrapperRef.current?.querySelector('canvas');
    if (!canvas) return;
    const dataUrl = canvas.toDataURL('image/png');
    const link = document.createElement('a');
    link.download = `qrcode-karaoke-${room.code}.png`;
    link.href = dataUrl;
    link.click();
    showToast('QR Code PNG baixado!', 'success');
  };

  const handleRotatePin = async () => {
    try {
      await karaokeService.hostUpdateSettings(room, pin, {}, true);
      showToast('Novo PIN da noite gerado!', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erro ao rotacionar PIN.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="glass-panel no-print grid gap-6 rounded-3xl p-6 md:grid-cols-12 md:items-center">
        <div className="flex flex-col items-center justify-center md:col-span-5">
          <div ref={canvasWrapperRef} className="rounded-3xl bg-white p-5 shadow-neon-cyan">
            <QRCodeCanvas value={joinUrl} size={240} level="H" includeMargin />
          </div>
          <p className="mt-3 font-display text-xl font-bold tracking-widest text-white">
            {room.code}
          </p>
        </div>

        <div className="space-y-4 md:col-span-7">
          <div>
            <h2 className="font-display text-2xl font-bold text-white">
              QR Code da Sala (100% Local)
            </h2>
            <p className="mt-1 text-sm text-zinc-400">
              Gerado diretamente no navegador, sem API externa. Imprima cartões A5/A6 para as mesas
              ou baixe o PNG para artes e telão.
            </p>
          </div>

          <div className="rounded-xl border border-white/10 bg-stage-bg p-3 text-xs text-cyan-200 break-all">
            {joinUrl}
          </div>

          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={() => void handleCopy()}
              className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-sm font-semibold text-white hover:bg-white/10"
            >
              <Copy className="h-4 w-4" />
              Copiar Link
            </button>
            <button
              type="button"
              onClick={handleDownloadPng}
              className="inline-flex items-center gap-2 rounded-xl bg-neon-cyan px-4 py-2.5 text-sm font-bold text-stage-bg hover:bg-cyan-300"
            >
              <Download className="h-4 w-4" />
              Baixar PNG
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-neon-purple to-neon-magenta px-4 py-2.5 text-sm font-bold text-white shadow-neon-purple hover:brightness-110"
            >
              <Printer className="h-4 w-4" />
              Imprimir Cartões de Mesa
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-amber-200">
                PIN Rotativo da Noite
              </p>
              <p className="font-display text-2xl font-bold tracking-widest text-white">
                {room.join_pin || '----'}
              </p>
              <p className="text-[11px] text-amber-100/80">
                Ative a exigência na aba Regras para impedir pedidos de fotos antigas do QR Code.
              </p>
            </div>
            <button
              type="button"
              onClick={() => void handleRotatePin()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500/20 px-3.5 py-2 text-xs font-bold text-amber-100 hover:bg-amber-500/30"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Trocar PIN
            </button>
          </div>
        </div>
      </div>

      {/* Printable 4-up Table Cards (visible in print preview & print) */}
      <div className="print-only grid grid-cols-2 gap-6">
        {[1, 2, 3, 4].map((card) => (
          <div
            key={card}
            className="print-card flex flex-col items-center justify-center rounded-2xl p-6 text-center"
          >
            <div className="mb-2 flex items-center gap-2 text-lg font-extrabold">
              <Mic2 className="h-5 w-5" />
              {room.name}
            </div>
            <p className="mb-4 text-sm font-semibold">Escaneie para cantar e votar!</p>
            <QRCodeSVG value={joinUrl} size={170} level="H" includeMargin={false} />
            <p className="mt-4 text-xs uppercase tracking-widest text-zinc-600">Código da Sala</p>
            <p className="text-2xl font-black tracking-widest">{room.code}</p>
            {room.settings.require_join_pin && room.join_pin && (
              <p className="mt-1 text-sm font-bold">PIN da noite: {room.join_pin}</p>
            )}
            <p className="mt-3 text-[10px] text-zinc-500">
              Sem baixar app • Fila Justa em Tempo Real
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}
