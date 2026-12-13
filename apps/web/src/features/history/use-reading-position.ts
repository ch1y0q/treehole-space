import { useCallback, useLayoutEffect, useRef, useState } from 'react';

import { recordFloor, recordVisit } from './reading-history';

// Match the 6rem scroll margin of a linked reply. A long reply spanning the
// reading line wins over any shorter replies already loaded below it.
export function visibleFloor(jumpOffset?: number) {
  if (jumpOffset !== undefined && Math.abs(jumpOffset - window.scrollY) < 1) return;
  const replies = document.querySelectorAll<HTMLElement>('[data-reading-floor]');
  const atEnd = window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2;
  if (atEnd) return replies[replies.length - 1]?.dataset.readingFloor;
  const line = Math.min(window.innerHeight / 3, 112);
  for (const reply of replies) {
    const box = reply.getBoundingClientRect();
    if (box.top >= window.innerHeight / 2) break;
    if (box.bottom > line) return reply.dataset.readingFloor;
  }
}

export function useReadingPosition(
  userId: string | undefined,
  threadId: string | undefined,
  title: string,
) {
  const [previousFloor, setPreviousFloor] = useState<string>();
  const jump = useRef<{ floor?: string; offset: number } | null>(null);

  // A target close to the end of a thread cannot always reach the reading line.
  // Keep that explicit choice until the reader scrolls away.
  const onFloorLocated = useCallback(
    (target: HTMLElement) => {
      const floor = target.dataset.readingFloor;
      jump.current = { floor, offset: window.scrollY };
      if (userId && threadId && floor) recordFloor(userId, threadId, floor);
    },
    [userId, threadId],
  );

  useLayoutEffect(() => {
    if (!userId || !threadId) return;
    setPreviousFloor(recordVisit(userId, threadId, title));
    // Replies can arrive before the profile or the thread.
    if (jump.current?.floor) recordFloor(userId, threadId, jump.current.floor);

    // Opening a thread or prefetching the next page alone must not replace
    // the saved position. Flush a pending scroll before the route unmounts.
    let timer: number | undefined;
    const flush = () => {
      if (timer === undefined) return;
      window.clearTimeout(timer);
      timer = undefined;
      const floor = visibleFloor(jump.current?.offset);
      if (!floor) return;
      jump.current = null;
      recordFloor(userId, threadId, floor);
    };
    const scrolled = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(flush, 300);
    };
    const hidden = () => {
      if (document.hidden) flush();
    };

    window.addEventListener('scroll', scrolled, { passive: true });
    window.addEventListener('pagehide', flush);
    document.addEventListener('visibilitychange', hidden);
    return () => {
      window.removeEventListener('scroll', scrolled);
      window.removeEventListener('pagehide', flush);
      document.removeEventListener('visibilitychange', hidden);
      flush();
    };
  }, [userId, threadId, title]);

  return { previousFloor, onFloorLocated };
}
