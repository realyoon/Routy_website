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
        'touch-target ui-transition inline-flex h-[38px] items-center justify-center rounded-full',
        'text-[14.5px] font-bold leading-none',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-400 focus-visible:ring-offset-2',
        compact ? 'px-2' : 'px-[18px]',
        fullWidth && 'w-full',
        selected ? 'bg-pink-100 text-pink-600' : 'bg-[#F7F4F5] text-ink-700 hover:bg-pink-50',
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
