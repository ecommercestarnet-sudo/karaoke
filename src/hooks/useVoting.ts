import { useCallback, useMemo, useState } from 'react';
import { karaokeService } from '../services/karaokeService';
import type { Participant, QueueItem, Room, Vote } from '../types/karaoke';

export function useVoting(
  room: Room | null,
  currentItem: QueueItem | null,
  votes: Vote[],
  participant: Participant | null
) {
  const [submitting, setSubmitting] = useState(false);

  const myVote = useMemo(() => {
    if (!currentItem || !participant) return null;
    return (
      votes.find(
        (v) => v.queue_item_id === currentItem.id && v.voter_participant_id === participant.id
      ) || null
    );
  }, [votes, currentItem, participant]);

  const isOwnPerformance = Boolean(
    currentItem && participant && currentItem.participant_id === participant.id
  );

  const canVote = Boolean(
    room &&
      room.settings.voting_enabled &&
      currentItem &&
      participant &&
      !participant.is_banned &&
      !isOwnPerformance &&
      (room.stage_state === 'PLAYING' || room.stage_state === 'RESULTS')
  );

  const submitVote = useCallback(
    async (score: number) => {
      if (!room || !currentItem || !participant) return;
      setSubmitting(true);
      try {
        return await karaokeService.castVote(room.code, currentItem.id, participant.id, score);
      } finally {
        setSubmitting(false);
      }
    },
    [room, currentItem, participant]
  );

  return {
    myVote,
    isOwnPerformance,
    canVote,
    submitting,
    submitVote,
  };
}
