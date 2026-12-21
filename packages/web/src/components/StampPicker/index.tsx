import { useEffect, useMemo, useState } from 'react';
import { type Stamp } from '@comet/shared';
import { SectionBase } from '../common/SectionBase';
import { SearchIcon } from '../../assets/icons';
import { StampGrid } from './StampGrid';
import { StampBrowser } from './StampBrowser';
import {
  buildDefaultStamps,
  clearLegacyPaletteStorage,
} from '../../default-stamps';
import {
  STAMP_SEARCH_PLACEHOLDER,
  loadEmojiSearchIndex,
  searchStamps,
  type EmojiSearchEntry,
} from '../../stamp-search';
import './style.scss';

interface StampPickerProps {
  /** サーバに登録済みのカスタムスタンプ。取得と管理は App 側（useCustomStamps）で行う */
  customStamps: Stamp[];
  onSelectStamp: (stamp: Stamp) => void;
  /** 検索で見つからなかったときの「カスタムスタンプを追加」。検索した言葉を名前の候補として渡す */
  onAddCustomStamp?: (name: string) => void;
  disabled?: boolean;
}

/**
 * スタンプ欄。上に検索欄を常に出し、その下に全員共通のスタンプ 40 個を並べる。
 * 打つと 40 個の代わりに検索結果を並べる。並びを個人ごとに変える機能は持たない
 */
export function StampPicker({
  customStamps,
  onSelectStamp,
  onAddCustomStamp,
  disabled = false,
}: StampPickerProps) {
  const [query, setQuery] = useState('');
  // 試作用の切り替え。画面右下のボタンで変え、ブラウザに残す
  const [isBrowseLayout, setBrowseLayout] = useState(
    () => window.localStorage.getItem('comet_proto_browse') !== 'off'
  );
  const toggleLayout = () => {
    setBrowseLayout((current) => {
      window.localStorage.setItem('comet_proto_browse', current ? 'off' : 'on');
      return !current;
    });
  };
  // すべての絵文字の検索用データ。検索欄に触れたときに読み込み、それまでは並んでいるスタンプとカスタムだけから探す
  const [emojiIndex, setEmojiIndex] = useState<EmojiSearchEntry[] | null>(null);
  const defaults = useMemo(
    () => buildDefaultStamps(customStamps),
    [customStamps]
  );
  const isSearching = query.trim() !== '';
  // 試作：未接続（disabled）のあいだも押した動きだけ見られるように、ボタンは押せるままにして送信はしない
  const gridDisabled = false;
  const handleGridSelect = (stamp: Stamp) => {
    if (!disabled) onSelectStamp(stamp);
  };
  const results = useMemo(
    () =>
      isSearching
        ? searchStamps(query, { defaults, customStamps, emojiIndex })
        : [],
    [isSearching, query, defaults, customStamps, emojiIndex]
  );

  // 以前の「パレット」機能が残した保存データを片付ける
  useEffect(() => {
    clearLegacyPaletteStorage();
  }, []);

  const loadIndex = () => {
    if (emojiIndex) return;
    loadEmojiSearchIndex()
      .then(setEmojiIndex)
      .catch((error: unknown) => {
        // 読み込めなくても、並んでいるスタンプとカスタムスタンプの検索は続けられる
        console.error('Failed to load emoji search data:', error);
      });
  };

  // Enter で先頭の結果を送り、Esc で検索をやめて元の並びに戻る
  const handleSearchKeyDown = (
    event: React.KeyboardEvent<HTMLInputElement>
  ) => {
    if (event.nativeEvent.isComposing) return;
    if (event.key === 'Enter') {
      event.preventDefault();
      if (!disabled && results[0]) onSelectStamp(results[0]);
    } else if (event.key === 'Escape') {
      setQuery('');
    }
  };

  return (
    <SectionBase className="stamp-picker">
      <div className="stamp-area">
        {/* 検索欄は開く操作なしで常に出しておく。打てばすぐ下が検索結果に変わる */}
        <div className="stamp-search">
          <SearchIcon className="stamp-search-icon" />
          <input
            type="search"
            className="stamp-search-input"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              loadIndex();
            }}
            onFocus={loadIndex}
            onKeyDown={handleSearchKeyDown}
            placeholder={STAMP_SEARCH_PLACEHOLDER}
            aria-label="スタンプを検索"
            enterKeyHint="send"
          />
          {isSearching && (
            <button
              type="button"
              className="stamp-search-clear"
              onClick={() => setQuery('')}
              aria-label="検索をやめる"
              title="検索をやめる"
            >
              <svg
                width="10"
                height="10"
                viewBox="0 0 8 8"
                fill="none"
                aria-hidden="true"
              >
                <path
                  d="M1.5 1.5l5 5M6.5 1.5l-5 5"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                />
              </svg>
            </button>
          )}
        </div>

        {!isSearching ? (
          // 試作：一覧表示（絵文字ピッカー風）と、共通の 40 個だけの表示を切り替えて比べる
          isBrowseLayout ? (
            <StampBrowser
              defaults={defaults}
              customStamps={customStamps}
              disabled={gridDisabled}
              onSelect={handleGridSelect}
            />
          ) : (
            <StampGrid
              stamps={defaults}
              disabled={gridDisabled}
              onSelect={handleGridSelect}
            />
          )
        ) : results.length > 0 ? (
          <div className="stamp-search-results" aria-live="polite">
            <p className="stamp-search-summary">
              「{query.trim()}」の検索結果 {results.length}件
            </p>
            <StampGrid
              stamps={results}
              disabled={gridDisabled}
              onSelect={handleGridSelect}
            />
          </div>
        ) : (
          <div className="stamp-search-empty" aria-live="polite">
            <p>「{query.trim()}」に合うスタンプはありません</p>
            {onAddCustomStamp && (
              <button
                type="button"
                className="stamp-search-add"
                onClick={() => onAddCustomStamp(query.trim())}
              >
                ＋ カスタムスタンプを追加
              </button>
            )}
          </div>
        )}
      </div>
      <button
        type="button"
        className="proto-layout-toggle"
        onClick={toggleLayout}
      >
        試作：
        {isBrowseLayout ? '一覧表示（絵文字ピッカー風）' : '共通の 40 個だけ'}
        <span>
          （押して切り替え・未接続でもスタンプを押した動きは見られます）
        </span>
      </button>
    </SectionBase>
  );
}
