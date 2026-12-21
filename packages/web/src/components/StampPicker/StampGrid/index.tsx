import { useEffect, useRef } from 'react';
import type { Stamp } from '@comet/shared';

interface StampGridProps {
  stamps: readonly Stamp[];
  /** スタンプを送れない状態（未接続など） */
  disabled?: boolean;
  onSelect: (stamp: Stamp) => void;
}

/** 押したスタンプの分身が浮かび上がって消えるまでの長さ */
const FLY_DURATION_MS = 600;
/** 分身が浮かび上がる高さ（px） */
const FLY_DISTANCE = 72;
/** 分身が左右に流れる幅の最大（px）。連打したときに重なりすぎないよう、毎回少しずらす */
const FLY_DRIFT = 24;

/**
 * 押したスタンプの小さな分身を、ボタンの上から浮かび上がらせて消す（送ったことの手応え）。
 * 自分の画面だけの演出なので、ボタンの外（document.body）に置いてスタンプの並びを動かさない
 */
function launchFlyingStamp(
  button: HTMLElement,
  stamp: Stamp,
  onDone: (fly: HTMLElement) => void
): HTMLElement {
  const rect = button.getBoundingClientRect();
  let fly: HTMLElement;
  if (stamp.imageUrl) {
    const img = document.createElement('img');
    img.src = stamp.imageUrl;
    img.alt = '';
    fly = img;
  } else {
    fly = document.createElement('span');
    fly.textContent = stamp.name;
  }
  fly.className = 'stamp-fly';
  fly.setAttribute('aria-hidden', 'true');
  fly.style.left = `${rect.left + rect.width / 2}px`;
  fly.style.top = `${rect.top + rect.height / 2}px`;
  document.body.appendChild(fly);

  const drift = (Math.random() - 0.5) * FLY_DRIFT;
  const animation = fly.animate(
    [
      { transform: 'translate(-50%, -50%) scale(0.6)', opacity: 0 },
      {
        transform: `translate(calc(-50% + ${drift / 3}px), calc(-50% - ${FLY_DISTANCE / 3}px)) scale(1)`,
        opacity: 1,
        offset: 0.25,
      },
      {
        transform: `translate(calc(-50% + ${drift}px), calc(-50% - ${FLY_DISTANCE}px)) scale(0.85)`,
        opacity: 0,
      },
    ],
    { duration: FLY_DURATION_MS, easing: 'ease-out' }
  );
  const remove = () => {
    fly.remove();
    onDone(fly);
  };
  animation.onfinish = remove;
  animation.oncancel = remove;
  return fly;
}

/**
 * 送るスタンプを並べたグリッド。最初から並べるスタンプと、検索結果の両方で使う
 */
export function StampGrid({
  stamps,
  disabled = false,
  onSelect,
}: StampGridProps) {
  const pressAnimationsRef = useRef(new Map<string, Animation>());
  // 浮かび上がっている途中の分身。グリッドが消えたら残さず片付ける
  const flyingRef = useRef(new Set<HTMLElement>());

  useEffect(
    () => () => {
      pressAnimationsRef.current.forEach((animation) => animation.cancel());
      pressAnimationsRef.current.clear();
      flyingRef.current.forEach((fly) => fly.remove());
      flyingRef.current.clear();
    },
    []
  );

  /**
   * `:active` では拾えない macOS の「タップでクリック」でも、click を受けたら必ず軽く沈ませる。
   * 同じスタンプの連打時は進行中の動きを止め、先頭から再生する。
   * あわせて、押したスタンプの小さな分身を上へ飛ばす（連打したら押した数だけ飛ぶ）。
   * 動きを減らす設定の人には、どちらも出さない
   */
  const handleClick = (
    event: React.MouseEvent<HTMLButtonElement>,
    stamp: Stamp
  ) => {
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      pressAnimationsRef.current.get(stamp.id)?.cancel();
      const animation = event.currentTarget.animate(
        [
          { transform: 'scale(1)' },
          { transform: 'scale(0.9)', offset: 0.45 },
          { transform: 'scale(1)' },
        ],
        { duration: 180, easing: 'ease-out' }
      );
      pressAnimationsRef.current.set(stamp.id, animation);
      animation.onfinish = () => {
        if (pressAnimationsRef.current.get(stamp.id) === animation) {
          pressAnimationsRef.current.delete(stamp.id);
        }
      };

      flyingRef.current.add(
        launchFlyingStamp(event.currentTarget, stamp, (fly) =>
          flyingRef.current.delete(fly)
        )
      );
    }
    onSelect(stamp);
  };

  return (
    <div className="stamp-tiles">
      {stamps.map((stamp) => (
        <button
          key={stamp.id}
          type="button"
          className="stamp-tile"
          data-stamp-id={stamp.id}
          disabled={disabled}
          onClick={(event) => handleClick(event, stamp)}
          title={stamp.name}
          aria-label={`${stamp.name} を送る`}
        >
          {stamp.imageUrl ? (
            <img src={stamp.imageUrl} alt="" draggable={false} />
          ) : (
            <span aria-hidden="true">{stamp.name}</span>
          )}
        </button>
      ))}
    </div>
  );
}
