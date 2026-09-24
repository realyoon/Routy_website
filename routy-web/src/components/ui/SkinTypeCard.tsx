'use client';

import { forwardRef } from 'react';
import type { ButtonHTMLAttributes } from 'react';
import clsx from 'clsx';

export interface SkinTypeCardProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  title: string;
  description: string;
  selected?: boolean;
  dim?: boolean;
}

const SkinTypeCard = forwardRef<HTMLButtonElement, SkinTypeCardProps>(function SkinTypeCard(
  { title, description, selected = false, dim = false, className, type = 'button', ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      aria-pressed={selected}
      className={clsx(
        'touch-target flex w-full flex-col items-start gap-1 rounded-[14px] px-4 py-3.5 text-left',
        'ui-transition',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-400 focus-visible:ring-offset-2',
        selected ? 'bg-pink-100' : 'bg-[#F7F4F5] hover:bg-pink-50',
        dim && 'dimmed',
        className,
      )}
      {...rest}
    >
      <span
        className={clsx(
          'text-[15px] font-bold leading-tight',
          selected ? 'text-pink-600' : 'text-ink-900',
        )}
      >
        {title}
      </span>
      <span className="text-[12.5px] font-medium leading-tight text-ink-500">{description}</span>
    </button>
  );
});

export default SkinTypeCard;
