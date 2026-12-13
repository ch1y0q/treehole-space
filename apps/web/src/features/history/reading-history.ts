export interface HistoryEntry {
  readonly threadId: string;
  readonly title: string;
  readonly visitedAt: number;
  readonly floor?: string;
}

export interface ReadingHistory {
  readonly paused: boolean;
  readonly entries: readonly HistoryEntry[];
}

export const HISTORY_LIMIT = 200;

function validId(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    /^[1-9]\d{0,19}$/.test(value) &&
    BigInt(value) <= 18446744073709551615n
  );
}

function validEntry(value: unknown): value is HistoryEntry {
  if (!value || typeof value !== 'object') return false;
  const { threadId, title, visitedAt, floor } = value as Partial<HistoryEntry>;
  return (
    validId(threadId) &&
    typeof title === 'string' &&
    typeof visitedAt === 'number' &&
    Number.isFinite(new Date(visitedAt).getTime()) &&
    (floor === undefined || validId(floor))
  );
}

export function historyKey(userId: string) {
  return 'treehole.history.' + userId;
}

// Never fall back to a shared history if the profile has not loaded.
export function readHistory(userId: string): ReadingHistory | null {
  if (!validId(userId)) return null;
  let raw;
  try {
    raw = window.localStorage.getItem(historyKey(userId));
  } catch {
    return null;
  }
  if (raw) {
    try {
      const data = JSON.parse(raw);
      if (Array.isArray(data?.entries)) {
        return {
          paused: data.paused === true,
          entries: data.entries.filter(validEntry).slice(0, HISTORY_LIMIT),
        };
      }
    } catch {
      // An interrupted or malformed record should not block future visits.
    }
  }
  return { paused: false, entries: [] };
}

export function updateHistory(userId: string, update: (history: ReadingHistory) => ReadingHistory) {
  const history = readHistory(userId);
  if (!history) return null;
  const next = update(history);
  if (next === history) return history;
  try {
    const key = historyKey(userId);
    if (next.paused || next.entries.length) window.localStorage.setItem(key, JSON.stringify(next));
    else window.localStorage.removeItem(key);
    return next;
  } catch {
    return null;
  }
}

export function recordVisit(userId: string, threadId: string, title: string) {
  if (!validId(threadId)) return;
  const history = updateHistory(userId, (current) => {
    if (current.paused) return current;
    const previous = current.entries.find((entry) => entry.threadId === threadId);
    const entry: HistoryEntry = {
      threadId,
      title: title.trim().slice(0, 160),
      visitedAt: Date.now(),
      floor: previous?.floor,
    };
    const others = current.entries.filter((item) => item.threadId !== threadId);
    return { ...current, entries: [entry, ...others.slice(0, HISTORY_LIMIT - 1)] };
  });
  return history?.entries.find((entry) => entry.threadId === threadId)?.floor;
}

// Re-read before saving so that scrolls never undo a pause or deletion in another tab.
export function recordFloor(userId: string, threadId: string, floor: string) {
  if (!validId(floor)) return;
  updateHistory(userId, (current) => {
    const entry = current.entries.find((item) => item.threadId === threadId);
    if (current.paused || !entry || entry.floor === floor) return current;
    return {
      ...current,
      entries: current.entries.map((item) => (item === entry ? { ...item, floor } : item)),
    };
  });
}
