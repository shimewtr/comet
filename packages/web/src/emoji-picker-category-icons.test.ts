import { describe, expect, it } from 'vitest';
import library from 'emoji-picker-react/dist/emoji-picker-react.esm.js?raw';
import asset from './assets/emoji-picker-category-icons.svg?raw';

/**
 * タブのアイコンは emoji-picker-react が JS の中に持っている標準の画像を写したもの。
 * ライブラリは画像を単体では公開していないので、更新で画像が変わったら気づけるように突き合わせる
 */
describe('emoji-picker-category-icons.svg', () => {
  it('matches the navigation sprite bundled in emoji-picker-react', () => {
    const encoded =
      /var SVGNavigation = 'data:image\/svg\+xml;base64,([^']+)'/.exec(
        library
      )?.[1];
    expect(encoded).toBeDefined();
    expect(atob(encoded ?? '')).toBe(asset);
  });
});
