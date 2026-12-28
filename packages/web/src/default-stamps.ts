import type { Stamp } from '@comet/shared';

/** 最初から並べるスタンプの数。OS の絵文字 28 個と、カスタムスタンプ 12 個にする */
export const DEFAULT_STAMP_COUNT = 40;
const DEFAULT_CUSTOM_STAMP_COUNT = 12;
const DEFAULT_PRIMARY_EMOJI_COUNT =
  DEFAULT_STAMP_COUNT - DEFAULT_CUSTOM_STAMP_COUNT;

/**
 * 最初から並べる絵文字。7 個ずつ意味でまとめて並べる。
 * 先頭の 28 個を使い、カスタムスタンプが 12 個に満たないときは続きで埋める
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
  // カスタムスタンプが足りないときに埋める分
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

/**
 * 最初から並べるスタンプ。絵文字 28 個のあとに、登録済みのカスタムスタンプを一覧の先頭から 12 個並べる。
 * カスタムスタンプが 12 個に満たないとき（まだ読み込み中のときも含む）は、残りを絵文字で埋める。
 * 並びは全員で同じで、個人ごとには変えない（ほかのスタンプは検索で探す）
 */
export function buildDefaultStamps(customStamps: readonly Stamp[]): Stamp[] {
  const custom = customStamps.slice(0, DEFAULT_CUSTOM_STAMP_COUNT);
  const emoji = DEFAULT_EMOJI_STAMPS.slice(
    0,
    DEFAULT_STAMP_COUNT - custom.length
  );
  return [
    ...emoji.slice(0, DEFAULT_PRIMARY_EMOJI_COUNT),
    ...custom,
    ...emoji.slice(DEFAULT_PRIMARY_EMOJI_COUNT),
  ];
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
