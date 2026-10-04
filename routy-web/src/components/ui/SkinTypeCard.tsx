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

/** 피부 타입 선택 카드. 선택되면 연핑크 서페이스 + 캔디 핑크 테두리·제목. */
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
        'touch-target flex w-full flex-col items-start gap-1 rounded-[14px] border-[1.5px] px-4 py-3.5 text-left',
        'ui-transition hover-fade',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-glow-primary focus-visible:ring-offset-2',
        selected ? 'border-glow-primary bg-glow-surface' : 'border-glow-outline bg-white',
        dim && 'dimmed',
        className,
      )}
      {...rest}
    >
      <span
        className={clsx(
          'text-[15px] font-bold leading-tight',
          selected ? 'text-glow-primary' : 'text-glow-ink',
        )}
      >
        {title}
      </span>
      <span className="text-[12.5px] font-medium leading-tight text-glow-inkMuted">{description}</span>
    </button>
  );
});

export default SkinTypeCard;
