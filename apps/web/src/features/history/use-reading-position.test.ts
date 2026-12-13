import { afterEach, describe, expect, it, vi } from 'vitest';
import { visibleFloor } from './use-reading-position';

function showReplies(replies: [string, number, number][], scrollY = 300) {
  vi.stubGlobal('window', { innerHeight: 800, scrollY });
  vi.stubGlobal('document', {
    documentElement: { scrollHeight: 2000 },
    querySelectorAll: () =>
      replies.map(([floor, top, bottom]) => ({
        dataset: { readingFloor: floor },
        getBoundingClientRect: () => ({ top, bottom }),
      })),
  });
}

afterEach(() => vi.unstubAllGlobals());

describe('reading position', () => {
  it('uses screen order for descending replies and keeps a long reply in view', () => {
    showReplies([
      ['60', -300, -120],
      ['59', -120, 96],
      ['58', 96, 700],
      ['57', 700, 900],
    ]);
    expect(visibleFloor()).toBe('58');
  });

  it('does not advance while the reader is still viewing the thread body', () => {
    showReplies([['1', 650, 840]]);
    expect(visibleFloor()).toBeUndefined();
    showReplies([]);
    expect(visibleFloor()).toBeUndefined();
  });

  it('keeps an explicit jump near the end until the reader scrolls', () => {
    showReplies(
      [
        ['58', 120, 300],
        ['59', 300, 480],
        ['60', 480, 660],
      ],
      1200,
    );
    expect(visibleFloor(1200)).toBeUndefined();
    expect(visibleFloor(1199.75)).toBeUndefined();
    expect(visibleFloor(960)).toBe('60');
  });
});
