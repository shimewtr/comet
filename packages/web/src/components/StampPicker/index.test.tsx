import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Stamp } from '@comet/shared';
import { useInMemoryLocalStorage } from '../../test-utils/local-storage';
import { StampPicker } from '.';

vi.mock('../../stamp-search', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../stamp-search')>();
  // 本物の絵文字データ（400KB）は読まず、並んでいるスタンプとカスタムスタンプだけで探す
  return { ...actual, loadEmojiSearchIndex: () => new Promise(() => {}) };
});

const cat: Stamp = {
  id: 'stamp-cat',
  name: 'はくしゅ_ねこ',
  imageUrl: 'https://example.com/cat.png',
  category: 'custom',
};

function renderPicker() {
  const onSelectStamp = vi.fn();
  const onAddCustomStamp = vi.fn();
  render(
    <StampPicker
      customStamps={[cat]}
      onSelectStamp={onSelectStamp}
      onAddCustomStamp={onAddCustomStamp}
    />
  );
  return {
    input: screen.getByRole('searchbox', { name: 'スタンプを検索' }),
    onSelectStamp,
    onAddCustomStamp,
  };
}

describe('StampPicker search', () => {
  useInMemoryLocalStorage();
  afterEach(cleanup);

  it('always shows the search box above the default stamps', () => {
    renderPicker();
    expect(screen.getByRole('searchbox')).toBeTruthy();
    expect(screen.getByRole('button', { name: '👏 を送る' })).toBeTruthy();
  });

  it('lists the shared stamps first without a heading, then the custom stamps', () => {
    renderPicker();
    expect(screen.getAllByRole('heading').map((h) => h.textContent)).toEqual([
      'カスタム',
    ]);
    const tabs = screen
      .getAllByRole('tab')
      .map((tab) => tab.getAttribute('aria-label'));
    expect(tabs).toEqual(['共通のスタンプ', 'カスタム']);
    const custom = screen.getByRole('region', { name: 'カスタム' });
    expect(
      within(custom).getByRole('button', { name: 'はくしゅ_ねこ を送る' })
    ).toBeTruthy();
  });

  it('replaces the default stamps with results and sends the first one on Enter', () => {
    const { input, onSelectStamp } = renderPicker();

    fireEvent.change(input, { target: { value: 'はくしゅ' } });

    const results = screen
      .getAllByRole('button', { name: / を送る$/ })
      .map((button) => button.getAttribute('aria-label'));
    expect(results).toEqual(['👏 を送る', '🙌 を送る', 'はくしゅ_ねこ を送る']);
    expect(screen.getAllByRole('button', { name: / を送る$/ })).toHaveLength(3);

    fireEvent.keyDown(input, { key: 'Enter' });
    expect(onSelectStamp).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'emoji-1f44f' })
    );
  });

  it('goes back to the default stamps on Escape', () => {
    const { input } = renderPicker();
    fireEvent.change(input, { target: { value: 'はくしゅ' } });

    fireEvent.keyDown(input, { key: 'Escape' });

    expect((input as HTMLInputElement).value).toBe('');
    const shared = screen.getByRole('region', { name: '共通のスタンプ' });
    expect(
      within(shared).getAllByRole('button', { name: / を送る$/ })
    ).toHaveLength(40);
  });

  it('offers adding a stamp when nothing matches', () => {
    const { input, onAddCustomStamp } = renderPicker();
    fireEvent.change(input, { target: { value: 'うさぎ' } });

    expect(
      screen.getByText('「うさぎ」に合うスタンプはありません')
    ).toBeTruthy();
    fireEvent.click(
      screen.getByRole('button', { name: '＋ カスタムスタンプを追加' })
    );
    // 検索した言葉を、追加するスタンプの名前の候補として渡す
    expect(onAddCustomStamp).toHaveBeenCalledWith('うさぎ');
  });
});
