import { describe, expect, it } from 'vitest';
import type { Stamp } from '@comet/shared';
import { useInMemoryLocalStorage } from './test-utils/local-storage';
import { emojiStamp } from './default-stamps';
import { loadStampUsage, recordStampUse } from './stamp-usage';

const STORAGE_KEY = 'comet_stamp_usage';
const cat: Stamp = {
  id: 'stamp-cat',
  name: 'ねこ',
  imageUrl: 'https://example.com/cat.png',
  category: 'custom',
};

describe('stamp-usage', () => {
  useInMemoryLocalStorage();

  it('returns an empty history when nothing is saved', () => {
    expect(loadStampUsage()).toEqual([]);
  });

  it('counts each send and orders by count, then by the latest send', () => {
    const rabbit = emojiStamp('1f430', '🐰');
    const dog = emojiStamp('1f436', '🐶');
    recordStampUse(cat, 1);
    recordStampUse(rabbit, 2);
    recordStampUse(dog, 3);
    recordStampUse(cat, 4);

    expect(loadStampUsage()).toEqual([
      { id: 'stamp-cat', name: 'ねこ', count: 2, lastUsedAt: 4 },
      { id: 'emoji-1f436', name: '🐶', count: 1, lastUsedAt: 3 },
      { id: 'emoji-1f430', name: '🐰', count: 1, lastUsedAt: 2 },
    ]);
  });

  it('keeps at most 100 stamps and forgets the least used ones', () => {
    for (let i = 0; i < 101; i++) {
      recordStampUse({ ...cat, id: `stamp-${i}` }, i);
    }
    recordStampUse({ ...cat, id: 'stamp-0' }, 200);

    const ids = loadStampUsage().map((entry) => entry.id);
    expect(ids).toHaveLength(100);
    // 1 回しか使っていない中でいちばん古いものから忘れる
    expect(ids[0]).toBe('stamp-0');
    expect(ids).not.toContain('stamp-1');
  });

  it('ignores saved data that is broken or has the wrong shape', () => {
    window.localStorage.setItem(STORAGE_KEY, '{not json');
    expect(loadStampUsage()).toEqual([]);

    window.localStorage.setItem(STORAGE_KEY, '{"id":"stamp-cat"}');
    expect(loadStampUsage()).toEqual([]);

    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify([
        { id: 'stamp-cat', name: 'ねこ', count: 3, lastUsedAt: 1 },
        { id: 'stamp-dog', name: 'いぬ', count: '3', lastUsedAt: 1 },
        { id: '', name: 'x', count: 1, lastUsedAt: 1 },
        null,
      ])
    );
    expect(loadStampUsage().map((entry) => entry.id)).toEqual(['stamp-cat']);
  });
});
