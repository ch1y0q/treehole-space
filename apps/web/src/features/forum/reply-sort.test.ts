import { afterEach, describe, expect, it, vi } from 'vitest';
import { model } from '@treehole/proto';
import { initialReplySort, rememberReplySort } from './reply-sort';

afterEach(() => vi.unstubAllGlobals());

describe('reply sort preference', () => {
  it('defaults to newest for a fresh browser and unknown preferences', () => {
    for (const value of [null, '', 'NaN', '3']) {
      vi.stubGlobal('window', { localStorage: { getItem: () => value } });
      expect(initialReplySort('0')).toBe(model.Sort.SORTDESC);
    }
  });

  it('only overrides the saved selection for a floor link', () => {
    const storage = new Map<string, string>();
    vi.stubGlobal('window', {
      localStorage: { getItem: storage.get.bind(storage), setItem: storage.set.bind(storage) },
    });
    for (const sort of [model.Sort.SORTPOPULAR, model.Sort.SORTASC, model.Sort.SORTDESC]) {
      rememberReplySort(sort);
      expect(initialReplySort('32')).toBe(model.Sort.SORTASC);
      expect(initialReplySort('0')).toBe(sort);
    }
  });

  it('can read and change the sort with storage disabled', () => {
    vi.stubGlobal('window', {
      get localStorage() {
        throw new Error('disabled');
      },
    });
    expect(initialReplySort('0')).toBe(model.Sort.SORTDESC);
    expect(() => rememberReplySort(model.Sort.SORTASC)).not.toThrow();
  });
});
