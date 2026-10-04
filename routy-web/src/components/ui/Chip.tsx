'use client';

import { forwardRef } from 'react';
import type { ButtonHTMLAttributes } from 'react';
import clsx from 'clsx';

export interface ChipProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** 단일 선택이든 다중 선택이든 선택 여부만 넘기면 된다. */
  selected?: boolean;
  dim?: boolean;
  /** 4등분처럼 폭이 좁은 자리에서 좌우 패딩을 줄인다. */
  compact?: boolean;
  fullWidth?: boolean;
}

/**
 * pill 칩. 언어 칩·민감성·알레르기 프리셋이 쓴다.
 * 선택되면 연핑크 서페이스 + 캔디 핑크 테두리·글자. 테두리 두께는 선택 전후 같아서 크기가 흔들리지 않는다.
 */
const Chip = forwardRef<HTMLButtonElement, ChipProps>(function Chip(
  {
    selected = false,
    dim = false,
    compact = false,
    fullWidth = false,
    className,
    children,
    type = 'button',
    ...rest
  },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      aria-pressed={selected}
      className={clsx(
        'touch-target ui-transition hover-fade inline-flex h-[38px] items-center justify-center rounded-full border-[1.5px]',
        'text-[14px] font-bold leading-none',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-glow-primary focus-visible:ring-offset-2',
        compact ? 'px-2' : 'px-[18px]',
        fullWidth && 'w-full',
        selected
          ? 'border-glow-primary bg-glow-surface text-glow-primary'
          : 'border-glow-outline bg-white text-glow-ink',
        dim && 'dimmed',
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  );
});

export default Chip;
