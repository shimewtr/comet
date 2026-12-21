import type { Stamp } from '@comet/shared';
import { resolvePaletteEntry, type PaletteEntry } from './stamp-palette';

/** 検索欄の案内。常時表示の検索欄とパレット編集ダイアログの検索欄でそろえる */
export const STAMP_SEARCH_PLACEHOLDER = 'スタンプを検索（はくしゅ、clap など）';

/** 検索結果に出す最大の件数。初期パレットと同じ 40 個までにして、スクロールさせない */
export const SEARCH_RESULT_LIMIT = 40;

/** 絵文字 1 個ぶんの検索用データ。keywords は normalizeKeyword 済み */
export interface EmojiSearchEntry {
  unified: string;
  emoji: string;
  keywords: string[];
}

/**
 * 初期パレットの絵文字に足す「ひらがなのよみ」。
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
let pickerDataPromise: Promise<EmojiDataFile> | null = null;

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

/**
 * パレット編集ダイアログのピッカー（emoji-picker-react）に渡す絵文字データ。
 * ピッカーの検索は「名前に入力した文字を含むか」で探すので、日本語データの名前に、
 * 常時表示の検索と同じ言葉（英語名・ひらがなにそろえた名前・よみ）を足して、どちらの検索でも同じものが見つかるようにする
 */
export function loadPickerEmojiData(): Promise<EmojiDataFile> {
  if (!pickerDataPromise) {
    pickerDataPromise = loadEmojiDataFiles()
      .then(([ja, en]) => buildPickerEmojiData(ja, en))
      .catch((error: unknown) => {
        pickerDataPromise = null;
        throw error;
      });
  }
  return pickerDataPromise;
}

export function buildPickerEmojiData(
  ja: EmojiDataFile,
  en: EmojiDataFile
): EmojiDataFile {
  const keywordsByUnified = new Map(
    buildEmojiSearchIndex(ja, en).map((entry) => [
      entry.unified,
      entry.keywords,
    ])
  );
  const emojis = Object.fromEntries(
    Object.entries(ja.emojis).map(([category, list]) => [
      category,
      list.map((emoji) => {
        const extra = (keywordsByUnified.get(emoji.u) ?? []).filter(
          (keyword) => !emoji.n.includes(keyword)
        );
        // ピッカーは名前の最後を表示名に使うので、足す言葉は先頭に置く
        return { ...emoji, n: [...extra, ...emoji.n] };
      }),
    ])
  );
  return { ...ja, emojis };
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

function emojiStamp(unified: string, emoji: string): Stamp {
  return {
    id: `emoji-${unified}`,
    name: emoji,
    imageUrl: '',
    category: 'emotion',
  };
}

interface SearchOptions {
  palette: readonly PaletteEntry[];
  customStamps: readonly Stamp[];
  /** まだ読み込んでいないときは null。パレットとカスタムスタンプだけから探す */
  emojiIndex: readonly EmojiSearchEntry[] | null;
}

/**
 * スタンプを名前・よみで探す。並び順は
 * 「前方一致 → 部分一致」の順で、同じ順位の中では「パレットにあるもの → カスタム → そのほかの絵文字」。
 * パレットにあるものを先に出すのは、ふだん使っているスタンプほど探されやすいため
 */
export function searchStamps(
  rawQuery: string,
  { palette, customStamps, emojiIndex }: SearchOptions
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
  palette.forEach((entry) => add(resolvePaletteEntry(entry, customStamps)));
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

/** 検索結果をパレットの項目として扱う（StampPalette でそのまま並べる） */
export function paletteEntriesFromStamps(
  stamps: readonly Stamp[]
): PaletteEntry[] {
  return stamps.map((stamp) => ({ id: stamp.id, name: stamp.name }));
}
