import { useEffect, useRef, useState } from 'react';
import type { Stamp } from '@comet/shared';
import { StampGrid } from '../StampGrid';
import { loadEmojiCategories, type EmojiCategory } from '../../../stamp-search';

interface StampBrowserProps {
  defaults: readonly Stamp[];
  customStamps: readonly Stamp[];
  disabled?: boolean;
  onSelect: (stamp: Stamp) => void;
}

interface Section {
  key: string;
  label: string;
  stamps: readonly Stamp[];
  /** 見出しを出さない（先頭のよく使うスタンプ。名前はタブと読み上げにだけ使う） */
  hideHeading?: boolean;
}

/**
 * タブのアイコン。emoji-picker-react 標準のアイコン画像（横に 10 個並んだスプライト）の何列目を使うか。
 * 先頭のよく使うスタンプとカスタムは、標準の画像を使わずに SVG で描く（StarTabIcon、CometTabIcon）
 */
const TAB_ICON_COLUMN: Record<string, number> = {
  smileys_people: 0,
  animals_nature: 1,
  food_drink: 2,
  travel_places: 3,
  activities: 4,
  objects: 5,
  symbols: 6,
  flags: 7,
};

/** SVG で描くタブのアイコン。標準のアイコン（20px の枠に描いた線画）と大きさ・線の太さをそろえる */
function DrawnTabIcon({ children }: { children: React.ReactNode }) {
  return (
    <svg
      className="stamp-browser-tab-icon stamp-browser-tab-drawn"
      viewBox="1.5 1.7 17 17"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.05"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}

/** 先頭のよく使うスタンプのタブに使う星 */
function StarTabIcon() {
  return (
    <DrawnTabIcon>
      <path d="M10 4.1l1.53 4.1 4.37.18-3.43 2.72 1.17 4.22L10 12.9l-3.64 2.42 1.17-4.22L4.1 8.38l4.37-.18z" />
    </DrawnTabIcon>
  );
}

/** カスタムのタブに使う Comet のロゴ（輪と、輪を突き抜ける彗星） */
function CometTabIcon() {
  return (
    <DrawnTabIcon>
      <path d="M15.21 4.99L7.39 10.66A1.55 1.55 0 1 0 9.54 12.81z" />
      <path d="M15.42 8.44A5.7 5.7 0 1 1 11.76 4.78" />
    </DrawnTabIcon>
  );
}

/**
 * 絵文字ピッカー風の一覧。上に種類のタブ、下に高さを決めたスクロール領域を置き、
 * 「決まった絵文字とよく使うスタンプの 40 個 → カスタム → すべての絵文字（種類ごと）」を続けて並べる。
 * 先頭の 40 個は見出しなしで出し、カスタムと絵文字の種類には見出しを付ける。
 * 下の端は薄くぼかして、続きがあることを見せる
 */
export function StampBrowser({
  defaults,
  customStamps,
  disabled = false,
  onSelect,
}: StampBrowserProps) {
  const [categories, setCategories] = useState<EmojiCategory[]>([]);
  const [activeKey, setActiveKey] = useState('shared');
  const scrollRef = useRef<HTMLDivElement>(null);
  const sectionRefs = useRef(new Map<string, HTMLElement>());

  // 絵文字の一覧は、表示が落ち着いてから後ろで読み込む
  useEffect(() => {
    let cancelled = false;
    const id = window.setTimeout(() => {
      loadEmojiCategories()
        .then((loaded) => {
          if (!cancelled) setCategories(loaded);
        })
        .catch((error: unknown) => {
          console.error('Failed to load emoji categories:', error);
        });
    }, 300);
    return () => {
      cancelled = true;
      window.clearTimeout(id);
    };
  }, []);

  const sections: Section[] = [
    {
      key: 'shared',
      label: 'よく使うスタンプ',
      stamps: defaults,
      hideHeading: true,
    },
    ...(customStamps.length > 0
      ? [{ key: 'custom', label: 'カスタム', stamps: customStamps }]
      : []),
    ...categories,
  ];

  // スクロール位置に合わせて、いま見ている種類のタブを選択状態にする
  const handleScroll = () => {
    const container = scrollRef.current;
    if (!container) return;
    const top = container.scrollTop + 8;
    let current = sections[0]?.key ?? 'shared';
    for (const section of sections) {
      const el = sectionRefs.current.get(section.key);
      // スクロール領域を position: relative にしているので、offsetTop は領域の上端からの距離になる
      if (el && el.offsetTop <= top) current = section.key;
    }
    setActiveKey(current);
  };

  const jumpTo = (key: string) => {
    const container = scrollRef.current;
    const el = sectionRefs.current.get(key);
    if (!container || !el) return;
    container.scrollTo({ top: el.offsetTop, behavior: 'smooth' });
    setActiveKey(key);
  };

  return (
    <div className="stamp-browser">
      <div
        className="stamp-browser-tabs"
        role="tablist"
        aria-label="スタンプの種類"
      >
        {sections.map((section) => (
          <button
            key={section.key}
            type="button"
            role="tab"
            aria-selected={activeKey === section.key}
            className="stamp-browser-tab"
            onClick={() => jumpTo(section.key)}
            title={section.label}
            aria-label={section.label}
          >
            {section.key === 'shared' ? (
              <StarTabIcon />
            ) : section.key === 'custom' ? (
              <CometTabIcon />
            ) : (
              <span
                className="stamp-browser-tab-icon"
                style={
                  {
                    '--icon-column': TAB_ICON_COLUMN[section.key] ?? 0,
                  } as React.CSSProperties
                }
                aria-hidden="true"
              />
            )}
          </button>
        ))}
      </div>
      <div
        className="stamp-browser-scroll"
        ref={scrollRef}
        onScroll={handleScroll}
      >
        {sections.map((section) => (
          <section
            key={section.key}
            ref={(el) => {
              if (el) sectionRefs.current.set(section.key, el);
              else sectionRefs.current.delete(section.key);
            }}
            className={
              section.hideHeading
                ? 'stamp-browser-section no-heading'
                : 'stamp-browser-section'
            }
            aria-label={section.label}
          >
            {!section.hideHeading && (
              <h4 className="stamp-browser-heading">{section.label}</h4>
            )}
            <StampGrid
              stamps={section.stamps}
              disabled={disabled}
              onSelect={onSelect}
            />
          </section>
        ))}
        {categories.length === 0 && (
          <p className="stamp-browser-loading">絵文字を読み込み中...</p>
        )}
      </div>
    </div>
  );
}
