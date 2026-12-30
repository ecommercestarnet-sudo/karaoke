import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  Disc3,
  ExternalLink,
  ListMusic,
  Lock,
  Mic2,
  MonitorPlay,
  QrCode,
  Settings,
  Shield,
  Smartphone,
} from 'lucide-react';
import { useQueue } from '../hooks/useQueue';
import { useRoom } from '../hooks/useRoom';
import { clearHostPin, getSavedHostPin, saveHostPin } from '../services/karaokeService';
import { ConnectionBadge } from '../components/ui/ConnectionBadge';
import { Skeleton } from '../components/ui/Skeleton';
import { ModerationReportPanel } from '../components/admin/ModerationReportPanel';
import { PinGate } from '../components/admin/PinGate';
import { PlaylistsPanel } from '../components/admin/PlaylistsPanel';
import { QrCodePrintPanel } from '../components/admin/QrCodePrintPanel';
import { QueueManagerPanel } from '../components/admin/QueueManagerPanel';
import { RoomSettingsPanel } from '../components/admin/RoomSettingsPanel';
import { StageRemotePanel } from '../components/admin/StageRemotePanel';

type AdminTab = 'control' | 'qrcode' | 'settings' | 'playlists' | 'moderation';

export function AdminPage() {
  const { roomCode } = useParams();
  const cleanCode = (roomCode || '').toUpperCase().trim();

  const {
    room,
    participants,
    queue,
    playlists,
    catalog,
    quota,
    blockedAlerts,
    currentItem,
    loading,
    notFound,
    isDemo,
    connectionStatus,
  } = useRoom(cleanCode);
  const { queued, pendingApproval } = useQueue(queue, currentItem);

  const [pin, setPin] = useState<string | null>(() => getSavedHostPin(cleanCode));
  const [activeTab, setActiveTab] = useState<AdminTab>('control');

  if (loading) {
    return (
      <div className="mx-auto min-h-screen max-w-6xl space-y-4 bg-stage-bg p-6">
        <Skeleton className="h-16" />
        <Skeleton className="h-48" />
        <Skeleton className="h-64" />
      </div>
    );
  }

  if (notFound || !room) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-stage-bg p-6 text-center">
        <Mic2 className="h-12 w-12 text-zinc-500" />
        <h1 className="font-display text-3xl font-bold text-white">Sala não encontrada</h1>
        <p className="text-zinc-400">O código {cleanCode} não foi localizado.</p>
        <Link
          to="/"
          className="rounded-xl bg-neon-purple px-5 py-2.5 text-sm font-bold text-white"
        >
          Voltar ao Início
        </Link>
      </div>
    );
  }

  if (!pin) {
    return (
      <PinGate
        roomCode={room.code}
        roomName={room.name}
        isDemo={isDemo}
        onUnlock={(verifiedPin) => {
          saveHostPin(room.code, verifiedPin);
          setPin(verifiedPin);
        }}
      />
    );
  }

  const tabs: { id: AdminTab; label: string; icon: typeof ListMusic; badge?: number }[] = [
    {
      id: 'control',
      label: 'Controle & Fila',
      icon: ListMusic,
      badge: pendingApproval.length || undefined,
    },
    { id: 'qrcode', label: 'QR Code', icon: QrCode },
    { id: 'settings', label: 'Regras', icon: Settings },
    { id: 'playlists', label: 'Shows', icon: Disc3 },
    { id: 'moderation', label: 'Moderação & Relatório', icon: Shield },
  ];

  return (
    <div className="min-h-screen bg-stage-bg bg-stage-radial pb-16">
      {/* Header */}
      <header className="no-print sticky top-0 z-30 border-b border-white/10 bg-stage-bg/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <Link
              to="/"
              className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-neon-purple to-neon-magenta shadow-neon-purple"
              title="Início"
            >
              <Mic2 className="h-5 w-5 text-white" />
            </Link>
            <div>
              <h1 className="font-display text-lg font-bold leading-tight text-white">
                {room.name}
              </h1>
              <p className="text-xs text-zinc-400">
                Painel KJ • Sala <strong className="text-neon-cyan">{room.code}</strong> •{' '}
                {queued.length} na fila • {participants.length} pessoa(s)
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <ConnectionBadge status={connectionStatus} />

            <a
              href={`/tv/${room.code}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl border border-neon-cyan/40 bg-neon-cyan/15 px-3 py-1.5 text-xs font-bold text-cyan-100 hover:bg-neon-cyan/25"
            >
              <MonitorPlay className="h-3.5 w-3.5" />
              Telão
              <ExternalLink className="h-3 w-3" />
            </a>

            <a
              href={`/sala/${room.code}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl border border-neon-purple/40 bg-neon-purple/15 px-3 py-1.5 text-xs font-bold text-purple-100 hover:bg-neon-purple/25"
            >
              <Smartphone className="h-3.5 w-3.5" />
              Público
              <ExternalLink className="h-3 w-3" />
            </a>

            <button
              type="button"
              onClick={() => {
                clearHostPin(room.code);
                setPin(null);
              }}
              className="rounded-xl border border-white/10 bg-white/5 p-2 text-zinc-400 hover:text-white"
              title="Bloquear painel"
              aria-label="Bloquear painel"
            >
              <Lock className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Tab navigation */}
        <div className="mx-auto flex max-w-6xl gap-1.5 overflow-x-auto px-4 pb-3 sm:px-6">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex shrink-0 items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition ${
                  active
                    ? 'bg-gradient-to-r from-neon-purple to-neon-magenta text-white shadow-neon-purple'
                    : 'border border-white/10 bg-white/[0.03] text-zinc-300 hover:bg-white/10'
                }`}
              >
                <Icon className="h-4 w-4" />
                {tab.label}
                {tab.badge !== undefined && (
                  <span className="rounded-full bg-amber-400 px-1.5 py-0.5 text-[10px] font-black text-stage-bg">
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 pt-5 sm:px-6">
        {activeTab === 'control' && (
          <div className="space-y-5">
            <StageRemotePanel
              room={room}
              pin={pin}
              currentItem={currentItem}
              blockedAlerts={blockedAlerts}
              isDemo={isDemo}
            />
            <QueueManagerPanel
              room={room}
              pin={pin}
              queued={queued}
              pendingApproval={pendingApproval}
              catalog={catalog}
            />
          </div>
        )}

        {activeTab === 'qrcode' && <QrCodePrintPanel room={room} pin={pin} />}

        {activeTab === 'settings' && (
          <RoomSettingsPanel room={room} pin={pin} quota={quota} />
        )}

        {activeTab === 'playlists' && (
          <PlaylistsPanel room={room} pin={pin} playlists={playlists} catalog={catalog} />
        )}

        {activeTab === 'moderation' && (
          <ModerationReportPanel
            room={room}
            pin={pin}
            participants={participants}
            queue={queue}
          />
        )}
      </main>
    </div>
  );
}
