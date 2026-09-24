'use client';

import { forwardRef } from 'react';
import type { ButtonHTMLAttributes } from 'react';
import clsx from 'clsx';
import { APP_TAP } from './appStyles';

export type PillChipTone = 'plain' | 'selected' | 'solid';

export interface PillChipProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /**
   * plain    선택 안 됨 - 흰 배경 + 회색 텍스트
   * selected 선택됨 - 연핑크 배경 + 브랜드 텍스트
   * solid    강조 - 브랜드 배경 + 흰 텍스트
   */
  tone?: PillChipTone;
}

const TONE: Record<PillChipTone, string> = {
  plain: 'border border-edge bg-white text-ink-500',
  selected: 'border border-blush-100 bg-blush-100 text-brand',
  solid: 'border border-brand bg-brand text-white',
};

/**
 * 서비스 화면의 필 형태 칩. 높이 26px, 좌우 패딩 11px, 완전히 둥근 모서리.
 * 인증 화면의 Chip(38px)과 치수가 달라 별도 컴포넌트로 둔다.
 */
const PillChip = forwardRef<HTMLButtonElement, PillChipProps>(function PillChip(
  { tone = 'plain', className, children, type = 'button', ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      aria-pressed={tone === 'plain' ? false : true}
      className={clsx(
        'inline-flex h-[26px] shrink-0 items-center gap-1 rounded-full px-[11px]',
        'text-[11px] font-bold leading-none',
        APP_TAP,
        TONE[tone],
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  );
});

export default PillChip;
