import { useEffect, useMemo, useState } from 'react';
import { type Stamp } from '@comet/shared';
import { SectionBase } from '../common/SectionBase';
import { SearchIcon } from '../../assets/icons';
import { StampPalette } from './StampPalette';
import { PaletteEditorDialog } from './PaletteEditorDialog';
import {
  buildDefaultPalette,
  clearStampPalette,
  isDefaultPalette,
  loadStampPalette,
  saveStampPalette,
  type PaletteEntry,
} from '../../stamp-palette';
import {
  STAMP_SEARCH_PLACEHOLDER,
  loadEmojiSearchIndex,
  paletteEntriesFromStamps,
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
 * よく使うスタンプのパレット。上に検索欄を常に出し、打つとパレットの代わりに検索結果を並べる。
 * パレットの中身の変更はモーダルの編集ダイアログで行い、「保存」で反映する（画面のレイアウトを動かさない）
 */
export function StampPicker({
  customStamps,
  onSelectStamp,
  onAddCustomStamp,
  disabled = false,
}: StampPickerProps) {
  // 保存したパレット。null のあいだは初期パレットを出す（カスタムスタンプの読み込みや追加に合わせて変わる）
  const [savedPalette, setSavedPalette] = useState(() => loadStampPalette());
  const [isEditorOpen, setEditorOpen] = useState(false);
  const [query, setQuery] = useState('');
  // すべての絵文字の検索用データ。検索欄に触れたときに読み込み、それまではパレットとカスタムだけから探す
  const [emojiIndex, setEmojiIndex] = useState<EmojiSearchEntry[] | null>(null);
  const palette = useMemo(
    () => savedPalette ?? buildDefaultPalette(customStamps),
    [savedPalette, customStamps]
  );
  const isSearching = query.trim() !== '';
  const results = useMemo(
    () =>
      isSearching
        ? searchStamps(query, { palette, customStamps, emojiIndex })
        : [],
    [isSearching, query, palette, customStamps, emojiIndex]
  );

  // パレットは変更のたびに保存し、初期状態に戻ったら保存を消す
  useEffect(() => {
    if (savedPalette === null) {
      clearStampPalette();
    } else {
      saveStampPalette(savedPalette);
    }
  }, [savedPalette]);

  const handleSave = (entries: PaletteEntry[]) => {
    setSavedPalette(isDefaultPalette(entries, customStamps) ? null : entries);
    setEditorOpen(false);
  };

  const loadIndex = () => {
    if (emojiIndex) return;
    loadEmojiSearchIndex()
      .then(setEmojiIndex)
      .catch((error: unknown) => {
        // 読み込めなくても、パレットとカスタムスタンプの検索は続けられる
        console.error('Failed to load emoji search data:', error);
      });
  };

  // Enter で先頭の結果を送り、Esc で検索をやめてパレットに戻る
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
      <div className="stamp-palette-area">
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
          <StampPalette
            entries={palette}
            customStamps={customStamps}
            editing={false}
            disabled={disabled}
            onSelect={onSelectStamp}
            onRemove={() => {}}
            onReorder={() => {}}
            editToggleActive={isEditorOpen}
            onToggleEditing={() => setEditorOpen(true)}
          />
        ) : results.length > 0 ? (
          <div className="stamp-search-results" aria-live="polite">
            <p className="stamp-search-summary">
              「{query.trim()}」の検索結果 {results.length}件
            </p>
            <StampPalette
              entries={paletteEntriesFromStamps(results)}
              customStamps={customStamps}
              editing={false}
              disabled={disabled}
              showEditToggle={false}
              onSelect={onSelectStamp}
              onRemove={() => {}}
              onReorder={() => {}}
              onToggleEditing={() => {}}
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

        {/* 編集はモーダルのダイアログで行い、「保存」で反映する。スマホ幅では鉛筆ごと出さない */}
        <PaletteEditorDialog
          isOpen={isEditorOpen}
          entries={palette}
          customStamps={customStamps}
          onSave={handleSave}
          onClose={() => setEditorOpen(false)}
        />
      </div>
    </SectionBase>
  );
}
