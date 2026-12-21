import type { Stamp } from '@comet/shared';
import { emojiStamp } from './default-stamps';

/** 検索欄の案内 */
export const STAMP_SEARCH_PLACEHOLDER = 'スタンプを検索';

/** 検索結果に出す最大の件数。最初から並べるスタンプと同じ 40 個までにして、スクロールさせない */
export const SEARCH_RESULT_LIMIT = 40;

/** 絵文字 1 個ぶんの検索用データ。keywords は normalizeKeyword 済み */
export interface EmojiSearchEntry {
  unified: string;
  emoji: string;
  keywords: string[];
}

/**
 * 最初から並べる絵文字に足す「ひらがなのよみ」。
 * emoji-picker-react の日本語名は漢字やカタカナが多く（👏 は「拍手」）、
 * ひらがなで打つと引っかからないため、よく使うものだけ補う
 */
const EMOJI_ALIASES: Record<string, readonly string[]> = {
  '1f44f': ['はくしゅ', 'ぱちぱち', '888'],
  '1f64c': ['ばんざい', 'はくしゅ'],
  '1f44d': ['いいね', 'ぐっど'],
  '1f4af': ['ひゃくてん', 'まんてん'],
  '1f525': ['ほのお', 'もえる', 'あつい'],
  '2728': ['きらきら'],
  '1f680': ['ろけっと'],
  '1f602': ['わらう', 'わらい', 'くさ'],
  '1f923': ['わらう', 'ばくしょう'],
  '1f606': ['わらう'],
  '1f60d': ['すき', 'はーと'],
  '1f973': ['おいわい', 'ぱーてぃー'],
  '1f389': ['おめでとう', 'くらっかー', 'おいわい'],
  '1f60e': ['さんぐらす', 'かっこいい'],
  '1f62e': ['おどろく', 'すごい', 'へー'],
  '1f92f': ['おどろく', 'すごい'],
  '1f440': ['め', 'みる', 'ちゅうもく'],
  '1f914': ['かんがえる', 'うーん', 'なるほど'],
  '1f4a1': ['ひらめき', 'あいでぃあ', 'なるほど'],
  '1f605': ['あせ', 'にがわらい'],
  '1f64f': ['おねがい', 'ありがとう', 'かんしゃ'],
  '2764-fe0f': ['はーと', 'すき', 'あい'],
  '1faf6': ['はーと', 'すき'],
  '1f4aa': ['がんばれ', 'ちから'],
  '1f91d': ['あくしゅ', 'よろしく'],
  '1f64b': ['はい', 'しつもん', 'てをあげる'],
  '1f44b': ['ばいばい', 'こんにちは', 'てをふる'],
  '1fae1': ['けいれい', 'りょうかい'],
};

/**
 * 検索の表記ゆれをそろえる。全角・半角（NFKC）と大文字・小文字をそろえ、カタカナはひらがなにする
 * （「バンザイ」と「ばんざい」を同じにする）
 */
export function normalizeKeyword(value: string): string {
  return value
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[ァ-ヶ]/g, (char) =>
      String.fromCharCode(char.charCodeAt(0) - 0x60)
    )
    .trim();
}

function emojiFromUnified(unified: string): string {
  return String.fromCodePoint(
    ...unified.split('-').map((code) => parseInt(code, 16))
  );
}

/** emoji-picker-react に同梱の言語別の絵文字データ（JSON）。検索に使うのは名前（n）だけ */
interface EmojiDataFile {
  categories?: Record<string, unknown>;
  emojis: Record<string, { u: string; n: string[]; [key: string]: unknown }[]>;
}

let dataFilesPromise: Promise<[EmojiDataFile, EmojiDataFile]> | null = null;
let indexPromise: Promise<EmojiSearchEntry[]> | null = null;

/**
 * 日本語と英語の絵文字データを読み込む。400KB ほどあるので、使うときに初めて読み込み、以降は使い回す。
 * パッケージは .ts のソースも同梱していて、そのまま解決すると型の検査で落ちるため JSON を直接読む。
 * JSON から推論される型は大きすぎるので、使う部分の形に読み替える
 */
function loadEmojiDataFiles(): Promise<[EmojiDataFile, EmojiDataFile]> {
  if (!dataFilesPromise) {
    dataFilesPromise = Promise.all([
      import('emoji-picker-react/dist/data/emojis-ja.json'),
      import('emoji-picker-react/dist/data/emojis-en.json'),
    ])
      .then(
        ([ja, en]) =>
          [
            ja.default as unknown as EmojiDataFile,
            en.default as unknown as EmojiDataFile,
          ] as [EmojiDataFile, EmojiDataFile]
      )
      .catch((error: unknown) => {
        // 読み込みに失敗したら次に使うときに読み直せるようにする
        dataFilesPromise = null;
        throw error;
      });
  }
  return dataFilesPromise;
}

/**
 * すべての絵文字の検索用データ（日本語名・英語名・よみ）。検索欄に触れたときに初めて読み込む
 */
export function loadEmojiSearchIndex(): Promise<EmojiSearchEntry[]> {
  if (!indexPromise) {
    indexPromise = loadEmojiDataFiles()
      .then(([ja, en]) => buildEmojiSearchIndex(ja, en))
      .catch((error: unknown) => {
        indexPromise = null;
        throw error;
      });
  }
  return indexPromise;
}

export function buildEmojiSearchIndex(
  ...files: EmojiDataFile[]
): EmojiSearchEntry[] {
  const byUnified = new Map<string, Set<string>>();
  for (const file of files) {
    for (const [category, emojis] of Object.entries(file.emojis)) {
      if (category === 'custom') continue;
      for (const { u, n } of emojis) {
        const keywords = byUnified.get(u) ?? new Set<string>();
        n.forEach((name) => keywords.add(normalizeKeyword(name)));
        byUnified.set(u, keywords);
      }
    }
  }
  for (const [unified, aliases] of Object.entries(EMOJI_ALIASES)) {
    const keywords = byUnified.get(unified) ?? new Set<string>();
    aliases.forEach((alias) => keywords.add(normalizeKeyword(alias)));
    byUnified.set(unified, keywords);
  }
  return [...byUnified].map(([unified, keywords]) => ({
    unified,
    emoji: emojiFromUnified(unified),
    keywords: [...keywords],
  }));
}

/** 0: どれかの言葉が query で始まる、1: どれかの言葉が query を含む、null: 当たらない */
function matchRank(keywords: readonly string[], query: string): number | null {
  if (keywords.some((keyword) => keyword.startsWith(query))) return 0;
  if (keywords.some((keyword) => keyword.includes(query))) return 1;
  return null;
}

interface SearchOptions {
  /** 最初から並べているスタンプ。同じ順位の中ではこれを先に出す */
  defaults: readonly Stamp[];
  customStamps: readonly Stamp[];
  /** まだ読み込んでいないときは null。最初から並べているスタンプとカスタムスタンプだけから探す */
  emojiIndex: readonly EmojiSearchEntry[] | null;
}

/**
 * スタンプを名前・よみで探す。並び順は
 * 「前方一致 → 部分一致」の順で、同じ順位の中では「最初から並べているもの → カスタム → そのほかの絵文字」。
 * 最初から並べているものを先に出すのは、よく使うスタンプほど探されやすいため
 */
export function searchStamps(
  rawQuery: string,
  { defaults, customStamps, emojiIndex }: SearchOptions
): Stamp[] {
  const query = normalizeKeyword(rawQuery);
  if (!query) return [];

  const emojiKeywords = new Map<string, readonly string[]>();
  emojiIndex?.forEach((entry) =>
    emojiKeywords.set(`emoji-${entry.unified}`, entry.keywords)
  );
  const keywordsOf = (stamp: Stamp): readonly string[] => {
    if (!stamp.id.startsWith('emoji-')) return [normalizeKeyword(stamp.name)];
    const unified = stamp.id.slice('emoji-'.length);
    return (
      emojiKeywords.get(stamp.id) ??
      (EMOJI_ALIASES[unified] ?? []).map(normalizeKeyword)
    );
  };

  const candidates: Stamp[] = [];
  const seen = new Set<string>();
  const add = (stamp: Stamp | null) => {
    if (!stamp || seen.has(stamp.id)) return;
    seen.add(stamp.id);
    candidates.push(stamp);
  };
  defaults.forEach(add);
  customStamps.forEach(add);
  emojiIndex?.forEach((entry) => add(emojiStamp(entry.unified, entry.emoji)));

  const ranked = candidates
    .map((stamp, order) => ({
      stamp,
      order,
      rank: matchRank(keywordsOf(stamp), query),
    }))
    .filter(
      (item): item is { stamp: Stamp; order: number; rank: number } =>
        item.rank !== null
    );
  ranked.sort((a, b) => a.rank - b.rank || a.order - b.order);
  return ranked.slice(0, SEARCH_RESULT_LIMIT).map((item) => item.stamp);
}

/** 一覧に並べる絵文字の種類。順番と見出しは emoji-picker-react の標準に合わせる */
export const EMOJI_CATEGORIES = [
  { key: 'smileys_people', label: 'スマイリー・人', icon: '😀' },
  { key: 'animals_nature', label: '動物・自然', icon: '🐻' },
  { key: 'food_drink', label: '食べ物・飲み物', icon: '🍔' },
  { key: 'travel_places', label: '旅行・場所', icon: '✈️' },
  { key: 'activities', label: 'アクティビティ', icon: '⚽' },
  { key: 'objects', label: '物', icon: '💡' },
  { key: 'symbols', label: '記号', icon: '🔣' },
  { key: 'flags', label: '旗', icon: '🏳️' },
] as const;

/**
 * 多くの端末で表示できる絵文字だけを出すための上限（Unicode の絵文字バージョン）。
 * これより新しい絵文字は、古い OS では豆腐（□）になるので一覧に出さない
 */
const MAX_EMOJI_VERSION = 14;

export interface EmojiCategory {
  key: string;
  label: string;
  icon: string;
  stamps: Stamp[];
}

/** すべての絵文字を種類ごとに並べたもの。一覧表示に使う */
export function loadEmojiCategories(): Promise<EmojiCategory[]> {
  return loadEmojiDataFiles().then(([ja]) =>
    EMOJI_CATEGORIES.map(({ key, label, icon }) => ({
      key,
      label,
      icon,
      stamps: (ja.emojis[key] ?? [])
        .filter((emoji) => Number(emoji.a ?? 0) <= MAX_EMOJI_VERSION)
        .map((emoji) => emojiStamp(emoji.u, emojiFromUnified(emoji.u))),
    }))
  );
}
