import { describe, expect, it } from 'vitest';
import { useInMemoryLocalStorage } from './test-utils/local-storage';
import {
  DEFAULT_EMOJI_STAMPS,
  DEFAULT_STAMP_COUNT,
  buildDefaultStamps,
  clearLegacyPaletteStorage,
  emojiStamp,
} from './default-stamps';

const custom = (i: number) => ({
  id: `stamp-${i}`,
  name: `s${i}`,
  imageUrl: `https://example.com/${i}.png`,
  category: 'custom' as const,
});

describe('default-stamps', () => {
  useInMemoryLocalStorage();

  it('has 40 distinct emoji to fill the default stamps', () => {
    expect(DEFAULT_STAMP_COUNT).toBe(40);
    expect(DEFAULT_EMOJI_STAMPS).toHaveLength(40);
    expect(new Set(DEFAULT_EMOJI_STAMPS.map((stamp) => stamp.id)).size).toBe(
      40
    );
  });

  it('puts the first 12 custom stamps after 28 emoji', () => {
    const stamps = Array.from({ length: 20 }, (_, i) => custom(i));
    const defaults = buildDefaultStamps(stamps);
    expect(defaults).toHaveLength(40);
    expect(defaults.slice(0, 28)).toEqual(DEFAULT_EMOJI_STAMPS.slice(0, 28));
    expect(defaults.slice(28)).toEqual(stamps.slice(0, 12));
  });

  it('fills the rest with emoji when custom stamps are few', () => {
    const defaults = buildDefaultStamps([custom(0)]);
    expect(defaults).toHaveLength(40);
    expect(defaults[28]?.id).toBe('stamp-0');
    expect(defaults.filter((stamp) => stamp.id.startsWith('emoji-'))).toEqual(
      DEFAULT_EMOJI_STAMPS.slice(0, 39)
    );
    expect(buildDefaultStamps([])).toEqual(DEFAULT_EMOJI_STAMPS);
  });

  it('puts frequently used stamps first in the 12 slots after the 28 emoji', () => {
    const stamps = Array.from({ length: 20 }, (_, i) => custom(i));
    const usage = [
      { id: 'emoji-1f430', name: '🐰', count: 5, lastUsedAt: 2 },
      { id: 'stamp-15', name: 's15', count: 3, lastUsedAt: 1 },
    ];
    const defaults = buildDefaultStamps(stamps, usage);
    expect(defaults).toHaveLength(40);
    expect(defaults.slice(0, 28)).toEqual(DEFAULT_EMOJI_STAMPS.slice(0, 28));
    expect(defaults.slice(28)).toEqual([
      emojiStamp('1f430', '🐰'),
      custom(15),
      ...stamps.slice(0, 10),
    ]);
  });

  it('does not repeat a stamp that is already among the 28 emoji or the custom stamps', () => {
    const usage = [
      { id: 'emoji-1f44f', name: '👏', count: 9, lastUsedAt: 3 },
      { id: 'stamp-0', name: 's0', count: 2, lastUsedAt: 2 },
      { id: 'emoji-1f60a', name: '😊', count: 1, lastUsedAt: 1 },
    ];
    const defaults = buildDefaultStamps([custom(0), custom(1)], usage);
    const ids = defaults.map((stamp) => stamp.id);
    expect(ids).toHaveLength(40);
    expect(new Set(ids).size).toBe(40);
    expect(ids.slice(28, 31)).toEqual(['stamp-0', 'emoji-1f60a', 'stamp-1']);
  });

  it('skips a used custom stamp that is no longer registered', () => {
    const usage = [{ id: 'stamp-gone', name: 'x', count: 9, lastUsedAt: 1 }];
    expect(buildDefaultStamps([], usage)).toEqual(DEFAULT_EMOJI_STAMPS);
  });

  it('builds an emoji stamp with the emoji- id', () => {
    expect(emojiStamp('1f44f', '👏')).toEqual({
      id: 'emoji-1f44f',
      name: '👏',
      imageUrl: '',
      category: 'emotion',
    });
  });

  it('removes the palette that the old palette feature saved', () => {
    window.localStorage.setItem('comet_stamp_palette', '[]');
    clearLegacyPaletteStorage();
    expect(window.localStorage.getItem('comet_stamp_palette')).toBeNull();
  });
});
