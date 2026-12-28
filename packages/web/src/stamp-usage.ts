import type { Stamp } from '@comet/shared';

const STORAGE_KEY = 'comet_stamp_usage';

/** 覚えておくスタンプの数の上限。超えたら、使った回数が少なく古いものから忘れる */
const MAX_ENTRIES = 100;

/**
 * スタンプ 1 個ぶんの利用履歴。絵文字は name（絵文字そのもの）から表示できるように残す。
 * カスタムスタンプの画像は、表示するときにサーバの一覧から id で引く
 */
export interface StampUsageEntry {
  id: string;
  name: string;
  count: number;
  lastUsedAt: number;
}

function isStampUsageEntry(value: unknown): value is StampUsageEntry {
  if (typeof value !== 'object' || value === null) return false;
  const entry = value as Record<string, unknown>;
  return (
    typeof entry.id === 'string' &&
    entry.id !== '' &&
    typeof entry.name === 'string' &&
    typeof entry.count === 'number' &&
    Number.isFinite(entry.count) &&
    entry.count > 0 &&
    typeof entry.lastUsedAt === 'number' &&
    Number.isFinite(entry.lastUsedAt)
  );
}

/** よく使う順（回数が多い順、同じ回数なら最近使った順） */
function byFrequency(a: StampUsageEntry, b: StampUsageEntry): number {
  return b.count - a.count || b.lastUsedAt - a.lastUsedAt;
}

/** このブラウザで送ったスタンプの履歴を、よく使う順で返す。保存が無い・読めないときは空 */
export function loadStampUsage(): StampUsageEntry[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isStampUsageEntry).sort(byFrequency);
  } catch {
    return [];
  }
}

/** スタンプを送ったことを履歴に足す */
export function recordStampUse(stamp: Stamp, now: number = Date.now()): void {
  const usage = loadStampUsage();
  const current = usage.find((entry) => entry.id === stamp.id);
  const next = [
    ...usage.filter((entry) => entry.id !== stamp.id),
    {
      id: stamp.id,
      name: stamp.name,
      count: (current?.count ?? 0) + 1,
      lastUsedAt: now,
    },
  ]
    .sort(byFrequency)
    .slice(0, MAX_ENTRIES);
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Storage が使えなくてもスタンプの送信は続ける。
  }
}
