import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Flame, ListMusic, LogOut, Mic2, Music2, Trophy } from 'lucide-react';
import { useQueue } from '../hooks/useQueue';
import { useReactions } from '../hooks/useReactions';
import { useRoom } from '../hooks/useRoom';
import { useWakeLock } from '../hooks/useWakeLock';
import { computeRanking } from '../lib/ranking';
import { getSavedParticipant, karaokeService } from '../services/karaokeService';
import { useToast } from '../hooks/useToast';
import { ConnectionBadge } from '../components/ui/ConnectionBadge';
import { Skeleton } from '../components/ui/Skeleton';
import { LiveVotingTab } from '../components/audience/LiveVotingTab';
import { OnboardingCard } from '../components/audience/OnboardingCard';
import { QueueTab } from '../components/audience/QueueTab';
import { RankingTab } from '../components/audience/RankingTab';
import { RequestSongTab } from '../components/audience/RequestSongTab';
import type { Participant } from '../types/karaoke';

type AudienceTab = 'live' | 'request' | 'queue' | 'ranking';

export function AudiencePage() {
  const { roomCode } = useParams();
  const cleanCode = (roomCode || '').toUpperCase().trim();
  const { showToast } = useToast();

  const {
    room,
    participants,
    queue,
    votes,
    catalog,
    currentItem,
    loading,
    notFound,
    connectionStatus,
    refresh,
  } = useRoom(cleanCode);
  const { queued, pendingApproval, getWaitMinutes } = useQueue(queue, currentItem);
  const { sendReaction, cooldownActive, cooldownProgress } = useReactions(cleanCode);

  const [participant, setParticipant] = useState<Participant | null>(() =>
    getSavedParticipant(cleanCode)
  );
  const [activeTab, setActiveTab] = useState<AudienceTab>('live');

  // Mantém a tela do celular acesa enquanto o cantor acompanha a sala
  useWakeLock(Boolean(participant));

  // Mantém o objeto do participante sincronizado (ex.: se for banido)
  useEffect(() => {
    if (!participant || participants.length === 0) return;
    const latest = participants.find((p) => p.id === participant.id);
    if (latest) setParticipant(latest);
  }, [participants, participant?.id]);

  const ranking = useMemo(
    () => computeRanking(queue, participants, room?.settings.min_votes_for_ranking ?? 1),
    [queue, participants, room?.settings.min_votes_for_ranking]
  );

  const handleJoin = async (payload: {
    displayName: string;
    avatar: string;
    tableLabel: string;
    joinPin: string;
  }) => {
    const joined = await karaokeService.joinRoom(
      cleanCode,
      payload.displayName,
      payload.avatar,
      payload.tableLabel,
      payload.joinPin
    );
    setParticipant(joined);
    await refresh();
    showToast(`Bem-vindo(a), ${joined.display_name}!`, 'success');
  };

  const handleLeave = () => {
    localStorage.removeItem(`palcolivre_part_${cleanCode}`);
    setParticipant(null);
  };

  if (loading) {
    return (
      <div className="mx-auto min-h-screen max-w-lg space-y-4 bg-stage-bg p-4">
        <Skeleton className="h-14" />
        <Skeleton className="h-52" />
        <Skeleton className="h-40" />
      </div>
    );
  }

  if (notFound || !room) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-stage-bg p-6 text-center">
        <Mic2 className="h-12 w-12 text-zinc-500" />
        <h1 className="font-display text-2xl font-bold text-white">Sala não encontrada</h1>
        <p className="text-sm text-zinc-400">
          O código <strong>{cleanCode}</strong> não existe ou foi digitado errado.
        </p>
        <Link
          to="/"
          className="rounded-xl bg-neon-purple px-5 py-2.5 text-sm font-bold text-white"
        >
          Voltar ao Início
        </Link>
      </div>
    );
  }

  if (room.status === 'closed') {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-stage-bg p-6 text-center">
        <h1 className="font-display text-2xl font-bold text-white">Evento Encerrado</h1>
        <p className="text-sm text-zinc-400">
          Obrigado por cantar em <strong>{room.name}</strong>! Até a próxima noite.
        </p>
        <Link
          to="/"
          className="rounded-xl bg-white/10 px-5 py-2.5 text-sm font-semibold text-white"
        >
          Voltar ao Início
        </Link>
      </div>
    );
  }

  if (!participant) {
    return <OnboardingCard room={room} onJoin={handleJoin} />;
  }

  const tabs: { id: AudienceTab; label: string; icon: typeof Flame; badge?: number }[] = [
    { id: 'live', label: 'Ao Vivo', icon: Flame },
    { id: 'request', label: 'Pedir', icon: Music2 },
    { id: 'queue', label: 'Fila', icon: ListMusic, badge: queued.length || undefined },
    { id: 'ranking', label: 'Ranking', icon: Trophy },
  ];

  return (
    <div className="min-h-screen bg-stage-bg bg-stage-radial pb-24">
      {/* Sticky mobile header */}
      <header className="sticky top-0 z-30 border-b border-white/10 bg-stage-bg/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-lg items-center justify-between gap-2 px-4 py-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="text-2xl">{participant.avatar}</span>
            <div className="min-w-0">
              <p className="truncate font-display text-sm font-bold text-white">
                {participant.display_name}
              </p>
              <p className="truncate text-[11px] text-zinc-400">
                {room.name} • {room.code}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <ConnectionBadge status={connectionStatus} />
            <button
              type="button"
              onClick={handleLeave}
              className="rounded-lg p-1.5 text-zinc-400 hover:bg-white/10 hover:text-white"
              title="Trocar apelido"
              aria-label="Trocar apelido"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-lg px-4 py-4">
        {participant.is_banned ? (
          <div className="glass-panel rounded-3xl border-rose-500/40 p-6 text-center">
            <h2 className="font-display text-xl font-bold text-rose-300">
              Participação bloqueada
            </h2>
            <p className="mt-2 text-sm text-zinc-300">
              O organizador desta sala restringiu temporariamente seu acesso aos pedidos e votos.
            </p>
          </div>
        ) : activeTab === 'live' ? (
          <LiveVotingTab
            room={room}
            participant={participant}
            participants={participants}
            currentItem={currentItem}
            votes={votes}
            onSendReaction={sendReaction}
            cooldownActive={cooldownActive}
            cooldownProgress={cooldownProgress}
            onGoToRequest={() => setActiveTab('request')}
          />
        ) : activeTab === 'request' ? (
          <RequestSongTab
            room={room}
            participant={participant}
            catalog={catalog}
            queue={queue}
            onRequested={() => setActiveTab('queue')}
          />
        ) : activeTab === 'queue' ? (
          <QueueTab
            room={room}
            participant={participant}
            participants={participants}
            queued={queued}
            pendingApproval={pendingApproval}
            currentItem={currentItem}
            getWaitMinutes={getWaitMinutes}
          />
        ) : (
          <RankingTab ranking={ranking} />
        )}
      </main>

      {/* Fixed bottom tab bar */}
      <nav className="safe-bottom fixed bottom-0 left-0 right-0 z-40 border-t border-white/10 bg-stage-card/95 backdrop-blur-lg">
        <div className="mx-auto grid max-w-lg grid-cols-4 px-2 pt-1.5">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`relative flex flex-col items-center justify-center rounded-xl py-2 text-[11px] font-semibold transition ${
                  active ? 'text-white' : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                <div className="relative">
                  <Icon
                    className={`h-5 w-5 ${active ? 'text-neon-cyan' : 'text-zinc-400'}`}
                  />
                  {tab.badge !== undefined && (
                    <span className="absolute -right-2.5 -top-1.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-neon-magenta px-1 text-[10px] font-bold text-white">
                      {tab.badge}
                    </span>
                  )}
                </div>
                <span className="mt-1">{tab.label}</span>
                {active && (
                  <span className="absolute top-0 h-0.5 w-8 rounded-full bg-gradient-to-r from-neon-purple to-neon-cyan" />
                )}
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
