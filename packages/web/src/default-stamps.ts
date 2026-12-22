import type { Stamp } from '@comet/shared';
import type { StampUsageEntry } from './stamp-usage';

/** 最初から並べるスタンプの数。決まった絵文字 28 個と、その人がよく使うスタンプ 12 個にする */
export const DEFAULT_STAMP_COUNT = 40;
const FREQUENT_STAMP_COUNT = 12;
const DEFAULT_PRIMARY_EMOJI_COUNT = DEFAULT_STAMP_COUNT - FREQUENT_STAMP_COUNT;

/**
 * 最初から並べる絵文字。7 個ずつ意味でまとめて並べる。
 * 先頭の 28 個は必ず並べ、残りの 12 個が履歴とカスタムスタンプで埋まらないときは続きで埋める
 */
const DEFAULT_EMOJI: readonly { unified: string; char: string }[] = [
  // ほめる
  { unified: '1f44f', char: '👏' },
  { unified: '1f64c', char: '🙌' },
  { unified: '1f44d', char: '👍' },
  { unified: '1f4af', char: '💯' },
  { unified: '1f525', char: '🔥' },
  { unified: '2728', char: '✨' },
  { unified: '1f680', char: '🚀' },
  // わらう・楽しい
  { unified: '1f602', char: '😂' },
  { unified: '1f923', char: '🤣' },
  { unified: '1f606', char: '😆' },
  { unified: '1f60d', char: '😍' },
  { unified: '1f973', char: '🥳' },
  { unified: '1f389', char: '🎉' },
  { unified: '1f60e', char: '😎' },
  // おどろく・考える
  { unified: '1f62e', char: '😮' },
  { unified: '1f92f', char: '🤯' },
  { unified: '1f440', char: '👀' },
  { unified: '1f914', char: '🤔' },
  { unified: '1f4a1', char: '💡' },
  { unified: '1f605', char: '😅' },
  { unified: '1f64f', char: '🙏' },
  // 気持ち・あいさつ
  { unified: '2764-fe0f', char: '❤️' },
  { unified: '1faf6', char: '🫶' },
  { unified: '1f4aa', char: '💪' },
  { unified: '1f91d', char: '🤝' },
  { unified: '1f64b', char: '🙋' },
  { unified: '1f44b', char: '👋' },
  { unified: '1fae1', char: '🫡' },
  // 履歴とカスタムスタンプが足りないときに埋める分
  { unified: '1f60a', char: '😊' },
  { unified: '1f622', char: '😢' },
  { unified: '1f38a', char: '🎊' },
  { unified: '1f929', char: '🤩' },
  { unified: '1f44c', char: '👌' },
  { unified: '1f3af', char: '🎯' },
  { unified: '2b50', char: '⭐' },
  { unified: '1f646', char: '🙆' },
  { unified: '2705', char: '✅' },
  { unified: '1f4a5', char: '💥' },
  { unified: '1f37b', char: '🍻' },
  { unified: '1f62d', char: '😭' },
];

/** 絵文字をスタンプとして送る形にする。id は全体ピッカー時代と同じ `emoji-<unified>` */
export function emojiStamp(unified: string, char: string): Stamp {
  return {
    id: `emoji-${unified}`,
    name: char,
    imageUrl: '',
    category: 'emotion',
  };
}

export const DEFAULT_EMOJI_STAMPS: readonly Stamp[] = DEFAULT_EMOJI.map(
  ({ unified, char }) => emojiStamp(unified, char)
);

const EMOJI_ID_PREFIX = 'emoji-';

/** 履歴の 1 件をスタンプに戻す。消されたカスタムスタンプは戻せないので null */
function stampFromUsage(
  entry: StampUsageEntry,
  customById: ReadonlyMap<string, Stamp>
): Stamp | null {
  if (entry.id.startsWith(EMOJI_ID_PREFIX)) {
    return emojiStamp(entry.id.slice(EMOJI_ID_PREFIX.length), entry.name);
  }
  return customById.get(entry.id) ?? null;
}

/**
 * 最初から並べるスタンプ。決まった絵文字 28 個のあとに、その人がよく使うスタンプを 12 個並べる。
 * 12 個の中身は、履歴のよく使う順（決まった 28 個に入っているものは除く）→ 登録済みのカスタムスタンプの先頭から
 * → 埋め合わせの絵文字、の順で埋める。履歴がない人やカスタムスタンプを読み込み中のときも 40 個になる
 */
export function buildDefaultStamps(
  customStamps: readonly Stamp[],
  usage: readonly StampUsageEntry[] = []
): Stamp[] {
  const primary = DEFAULT_EMOJI_STAMPS.slice(0, DEFAULT_PRIMARY_EMOJI_COUNT);
  const customById = new Map(customStamps.map((stamp) => [stamp.id, stamp]));
  const candidates = [
    ...usage.map((entry) => stampFromUsage(entry, customById)),
    ...customStamps,
    ...DEFAULT_EMOJI_STAMPS.slice(DEFAULT_PRIMARY_EMOJI_COUNT),
  ];

  const seen = new Set(primary.map((stamp) => stamp.id));
  const frequent: Stamp[] = [];
  for (const stamp of candidates) {
    if (frequent.length >= FREQUENT_STAMP_COUNT) break;
    if (!stamp || seen.has(stamp.id)) continue;
    seen.add(stamp.id);
    frequent.push(stamp);
  }
  return [...primary, ...frequent];
}

/** 以前の「パレット」機能がブラウザに保存していたキー。もう使わないので見つけたら消す */
const LEGACY_PALETTE_STORAGE_KEY = 'comet_stamp_palette';

export function clearLegacyPaletteStorage(): void {
  try {
    window.localStorage.removeItem(LEGACY_PALETTE_STORAGE_KEY);
  } catch {
    // Storage が使えない環境では何も残っていない
  }
}
