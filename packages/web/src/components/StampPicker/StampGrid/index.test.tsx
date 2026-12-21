import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { StampGrid } from '.';

const originalAnimate = Object.getOwnPropertyDescriptor(
  HTMLElement.prototype,
  'animate'
);

function animationStub() {
  return {
    cancel: vi.fn(),
    onfinish: null,
  } as unknown as Animation;
}

function renderGrid(onSelect = vi.fn()) {
  render(
    <StampGrid
      stamps={[
        { id: 'emoji-1f44f', name: '👏', imageUrl: '', category: 'emotion' },
      ]}
      onSelect={onSelect}
    />
  );
  return {
    button: screen.getByRole('button', { name: '👏 を送る' }),
    onSelect,
  };
}

describe('StampGrid send feedback', () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    if (originalAnimate) {
      Object.defineProperty(HTMLElement.prototype, 'animate', originalAnimate);
    } else {
      delete (HTMLElement.prototype as Partial<HTMLElement>).animate;
    }
  });

  it('animates from the click event and restarts on repeated taps', () => {
    vi.stubGlobal(
      'matchMedia',
      vi.fn(() => ({ matches: false }) as MediaQueryList)
    );
    const animations: Animation[] = [];
    const animate = vi
      .fn<typeof HTMLElement.prototype.animate>()
      .mockImplementation(() => {
        const animation = animationStub();
        animations.push(animation);
        return animation;
      });
    Object.defineProperty(HTMLElement.prototype, 'animate', {
      configurable: true,
      value: animate,
    });
    const { button, onSelect } = renderGrid();

    fireEvent.click(button);
    fireEvent.click(button);

    const pressCalls = animate.mock.calls
      .map((call, index) => ({ call, index }))
      .filter(
        ({ call }) =>
          call[1] && (call[1] as KeyframeAnimationOptions).duration === 180
      );
    expect(pressCalls).toHaveLength(2);
    expect(pressCalls[1]?.call).toEqual([
      [
        { transform: 'scale(1)' },
        { transform: 'scale(0.9)', offset: 0.45 },
        { transform: 'scale(1)' },
      ],
      { duration: 180, easing: 'ease-out' },
    ]);
    // 2 回目の押下で、1 回目の沈み込みを止めて先頭から再生する
    expect(
      animations[pressCalls[0]?.index ?? -1]?.cancel
    ).toHaveBeenCalledOnce();
    expect(onSelect).toHaveBeenCalledTimes(2);
  });

  it('launches a mini copy of the stamp that flies up and is removed afterwards', () => {
    vi.stubGlobal(
      'matchMedia',
      vi.fn(() => ({ matches: false }) as MediaQueryList)
    );
    const animations: Animation[] = [];
    Object.defineProperty(HTMLElement.prototype, 'animate', {
      configurable: true,
      value: vi.fn(() => {
        const animation = animationStub();
        animations.push(animation);
        return animation;
      }),
    });
    const { button } = renderGrid();

    fireEvent.click(button);
    fireEvent.click(button);

    const flies = document.querySelectorAll('.stamp-fly');
    expect(flies).toHaveLength(2);
    expect(flies[0]?.textContent).toBe('👏');
    expect(flies[0]?.getAttribute('aria-hidden')).toBe('true');

    // 浮かび上がりが終わったら分身を消す
    animations.forEach((animation) =>
      (animation.onfinish as (() => void) | null)?.()
    );
    expect(document.querySelectorAll('.stamp-fly')).toHaveLength(0);
  });

  it('sends without animation when reduced motion is requested', () => {
    vi.stubGlobal(
      'matchMedia',
      vi.fn(() => ({ matches: true }) as MediaQueryList)
    );
    const animate = vi.fn<typeof HTMLElement.prototype.animate>();
    Object.defineProperty(HTMLElement.prototype, 'animate', {
      configurable: true,
      value: animate,
    });
    const { button, onSelect } = renderGrid();

    fireEvent.click(button);

    expect(animate).not.toHaveBeenCalled();
    expect(onSelect).toHaveBeenCalledOnce();
  });
});
