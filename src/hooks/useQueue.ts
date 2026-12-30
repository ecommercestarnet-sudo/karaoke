import { useMemo } from 'react';
import { estimateWaitMinutes } from '../lib/fairQueue';
import type { QueueItem } from '../types/karaoke';

export function useQueue(queue: QueueItem[], currentItem: QueueItem | null) {
  return useMemo(() => {
    const pendingApproval = queue
      .filter((q) => q.status === 'pending_approval')
      .sort((a, b) => a.created_at.localeCompare(b.created_at));

    const queued = queue
      .filter((q) => q.status === 'queued')
      .sort((a, b) => a.position - b.position || a.created_at.localeCompare(b.created_at));

    const completed = queue
      .filter((q) => q.status === 'completed')
      .sort((a, b) => (b.finished_at || '').localeCompare(a.finished_at || ''));

    const nextItem = queued[0] || null;

    const getWaitMinutes = (itemId: string) => estimateWaitMinutes(queue, itemId, currentItem);

    return {
      pendingApproval,
      queued,
      completed,
      nextItem,
      getWaitMinutes,
    };
  }, [queue, currentItem]);
}
