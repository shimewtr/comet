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
  icon: string;
  stamps: readonly Stamp[];
  /** 見出しを出さない（先頭の共通のスタンプ。名前はタブと読み上げにだけ使う） */
  hideHeading?: boolean;
}

/**
 * 絵文字ピッカー風の一覧。上に種類のタブ、下に高さを決めたスクロール領域を置き、
 * 「共通の 40 個 → カスタム → すべての絵文字（種類ごと）」を続けて並べる。
 * 先頭の共通の 40 個は見出しなしで出し、カスタムと絵文字の種類には見出しを付ける。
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
      label: '共通のスタンプ',
      icon: '⭐',
      stamps: defaults,
      hideHeading: true,
    },
    ...(customStamps.length > 0
      ? [{ key: 'custom', label: 'カスタム', icon: '🖼️', stamps: customStamps }]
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
            <span aria-hidden="true">{section.icon}</span>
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
