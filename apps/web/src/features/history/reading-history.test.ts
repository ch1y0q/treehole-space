import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  HISTORY_LIMIT,
  historyKey,
  readHistory,
  recordFloor,
  recordVisit,
  updateHistory,
} from './reading-history';

const user = '9007199254740993';

describe('local reading history', () => {
  beforeEach(() => {
    const items = new Map<string, string>();
    vi.stubGlobal('window', {
      localStorage: {
        getItem: (key: string) => items.get(key) ?? null,
        setItem: (key: string, value: string) => items.set(key, value),
        removeItem: (key: string) => items.delete(key),
      },
    });
  });

  afterEach(() => vi.unstubAllGlobals());

  it('keeps one entry per thread in most recently opened order, preserving the exact last floor', () => {
    recordVisit(user, '42', '旧标题');
    recordFloor(user, '42', '9007199254740993');
    recordVisit(user, '50', '另一个主题');
    expect(recordVisit(user, '42', '新标题')).toBe('9007199254740993');
    expect(readHistory(user)?.entries).toMatchObject([
      { threadId: '42', title: '新标题', floor: '9007199254740993' },
      { threadId: '50' },
    ]);
    // With latest-first sorting the last reply read can be a lower floor.
    recordFloor(user, '42', '12');
    expect(readHistory(user)?.entries[0].floor).toBe('12');
  });

  it('isolates accounts and never falls back to an anonymous owner', () => {
    recordVisit(user, '42', '测试');
    recordVisit('', '42', '匿名');
    recordVisit('0', '42', '匿名');
    expect(readHistory('9007199254740992')?.entries).toEqual([]);
    expect(window.localStorage.getItem(historyKey(''))).toBeNull();
    expect(window.localStorage.getItem(historyKey('0'))).toBeNull();
  });

  it('does not recreate a cleared entry or advance when recording is paused', () => {
    recordVisit(user, '8', '原主题');
    recordFloor(user, '8', '3');
    updateHistory(user, (h) => ({ ...h, paused: true }));
    recordVisit(user, '9', '暂停期间的新主题');
    recordFloor(user, '8', '6');
    expect(readHistory(user)).toMatchObject({
      paused: true,
      entries: [{ threadId: '8', floor: '3' }],
    });
    updateHistory(user, (h) => ({ ...h, entries: [] }));
    expect(readHistory(user)).toEqual({ paused: true, entries: [] });
    updateHistory(user, (h) => ({ ...h, paused: false }));
    recordFloor(user, '8', '7');
    expect(window.localStorage.getItem(historyKey(user))).toBeNull();
  });

  it('limits the number of retained threads', () => {
    for (let i = 1; i <= HISTORY_LIMIT + 1; i++) recordVisit(user, String(i), '标题');
    const entries = readHistory(user)!.entries;
    expect(entries).toHaveLength(HISTORY_LIMIT);
    expect(entries.at(-1)?.threadId).toBe('2');
  });

  it('discards damaged records and refuses invalid links and floors', () => {
    const key = historyKey(user);
    window.localStorage.setItem(key, '{');
    expect(readHistory(user)?.entries).toEqual([]);
    const item = { threadId: '42', title: '', visitedAt: 1000 };
    window.localStorage.setItem(
      key,
      JSON.stringify({
        entries: [
          null,
          item,
          { ...item, threadId: '../' },
          { ...item, visitedAt: 1e20 },
          { ...item, floor: '18446744073709551616' },
        ],
      }),
    );
    recordFloor(user, '42', '0');
    recordVisit(user, 'invalid', '无效');
    expect(readHistory(user)?.entries).toEqual([item]);
  });

  it('tolerates disabled storage and write failures', () => {
    window.localStorage.setItem = () => {
      throw new Error('quota exceeded');
    };
    expect(recordVisit(user, '9', '主题')).toBeUndefined();
    vi.stubGlobal('window', {
      get localStorage() {
        throw new Error('denied');
      },
    });
    expect(readHistory(user)).toBeNull();
    expect(recordVisit(user, '9', '主题')).toBeUndefined();
  });
});
