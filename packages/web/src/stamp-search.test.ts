import { describe, expect, it } from 'vitest';
import type { Stamp } from '@comet/shared';
import {
  SEARCH_RESULT_LIMIT,
  buildEmojiSearchIndex,
  loadEmojiSearchIndex,
  normalizeKeyword,
  searchStamps,
} from './stamp-search';
import { emojiStamp } from './default-stamps';

const custom = (id: string, name: string): Stamp => ({
  id,
  name,
  imageUrl: `https://example.com/${id}.png`,
  category: 'custom',
});

const index = buildEmojiSearchIndex({
  emojis: {
    smileys_people: [
      { u: '1f44f', n: ['手', '拍手', 'パチパチ'] },
      { u: '1f64c', n: ['両手', 'バンザイ'] },
      { u: '1f600', n: ['顔', '笑顔'] },
    ],
    custom: [{ u: 'ignored', n: ['拍手'] }],
  },
});

describe('normalizeKeyword', () => {
  it('folds width, case and katakana into one form', () => {
    expect(normalizeKeyword('ＣＬＡＰ')).toBe('clap');
    expect(normalizeKeyword('バンザイ')).toBe('ばんざい');
    expect(normalizeKeyword('  888 ')).toBe('888');
  });
});

describe('buildEmojiSearchIndex', () => {
  it('merges names, adds hiragana readings and skips the custom category', () => {
    const clap = index.find((entry) => entry.unified === '1f44f');
    expect(clap?.emoji).toBe('👏');
    expect(clap?.keywords).toEqual(
      expect.arrayContaining(['拍手', 'ぱちぱち', 'はくしゅ'])
    );
    expect(index.some((entry) => entry.unified === 'ignored')).toBe(false);
  });
});

describe('searchStamps', () => {
  const defaults = [emojiStamp('1f64c', '🙌'), custom('stamp-888', '888')];
  const customStamps = [
    custom('stamp-888', '888'),
    custom('stamp-cat', 'はくしゅ_ねこ'),
  ];

  it('returns nothing for an empty query', () => {
    expect(
      searchStamps('  ', { defaults, customStamps, emojiIndex: index })
    ).toEqual([]);
  });

  it('finds emoji by reading and custom stamps by name, default stamps first', () => {
    const results = searchStamps('はくしゅ', {
      defaults,
      customStamps,
      emojiIndex: index,
    });
    expect(results.map((stamp) => stamp.id)).toEqual([
      'emoji-1f64c',
      'stamp-cat',
      'emoji-1f44f',
    ]);
  });

  it('ranks prefix matches before partial matches', () => {
    const results = searchStamps('ねこ', {
      defaults: [],
      customStamps: [custom('a', 'はくしゅ_ねこ'), custom('b', 'ねこ')],
      emojiIndex: null,
    });
    expect(results.map((stamp) => stamp.id)).toEqual(['b', 'a']);
  });

  it('matches katakana names with a hiragana query', () => {
    const results = searchStamps('ばんざい', {
      defaults: [],
      customStamps: [],
      emojiIndex: index,
    });
    expect(results.map((stamp) => stamp.name)).toEqual(['🙌']);
  });

  it('still finds default emoji by reading before the index is loaded', () => {
    const results = searchStamps('ばんざい', {
      defaults,
      customStamps,
      emojiIndex: null,
    });
    expect(results.map((stamp) => stamp.id)).toEqual(['emoji-1f64c']);
  });

  it('caps the number of results', () => {
    const many = Array.from({ length: SEARCH_RESULT_LIMIT + 5 }, (_, i) =>
      custom(`s${i}`, `stamp${i}`)
    );
    expect(
      searchStamps('stamp', {
        defaults: [],
        customStamps: many,
        emojiIndex: null,
      })
    ).toHaveLength(SEARCH_RESULT_LIMIT);
  });
});

describe('loadEmojiSearchIndex', () => {
  it('loads Japanese and English names from the bundled data', async () => {
    const loaded = await loadEmojiSearchIndex();
    const clap = loaded.find((entry) => entry.unified === '1f44f');
    expect(clap?.keywords).toEqual(expect.arrayContaining(['拍手', 'clap']));
  });
});
