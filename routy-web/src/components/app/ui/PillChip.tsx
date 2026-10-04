'use client';

import { forwardRef } from 'react';
import type { ButtonHTMLAttributes } from 'react';
import clsx from 'clsx';
import { APP_TAP, GLOW_TAP } from './appStyles';

export type PillChipTone = 'plain' | 'selected' | 'solid';

/** brand 는 후기 화면이 쓰는 기존 색, glow 는 /app 메인 화면의 Glow Route 색. */
export type PillChipPalette = 'brand' | 'glow';

export interface PillChipProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /**
   * plain    선택 안 됨 - 흰 배경 + 회색 텍스트
   * selected 선택됨 - 연핑크 배경 + 브랜드 텍스트
   * solid    강조 - 브랜드 배경 + 흰 텍스트
   */
  tone?: PillChipTone;
  palette?: PillChipPalette;
}

const TONE: Record<PillChipPalette, Record<PillChipTone, string>> = {
  brand: {
    plain: 'border border-edge bg-white text-ink-500',
    selected: 'border border-blush-100 bg-blush-100 text-brand',
    solid: 'border border-brand bg-brand text-white',
  },
  // 핑크 배경 위 글자는 흰색이 아니라 ink 다.
  glow: {
    plain: 'border-[1.5px] border-glow-outline bg-white text-glow-inkMuted',
    selected: 'border-[1.5px] border-glow-primary bg-glow-surface text-glow-primary',
    solid: 'border-[1.5px] border-glow-primary bg-glow-primary text-glow-ink',
  },
};

/**
 * 서비스 화면의 필 형태 칩. 완전히 둥근 모서리.
 * 명세 치수(26px / 좌우 11px)를 전체 화면 크기에 맞춰 34px / 15px 로 키웠다.
 * 인증 화면의 Chip(38px)과 치수가 달라 별도 컴포넌트로 둔다.
 */
const PillChip = forwardRef<HTMLButtonElement, PillChipProps>(function PillChip(
  { tone = 'plain', palette = 'brand', className, children, type = 'button', ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      aria-pressed={tone === 'plain' ? false : true}
      className={clsx(
        'inline-flex h-[34px] shrink-0 items-center gap-1 rounded-full px-[15px]',
        'text-[14px] font-bold leading-none',
        palette === 'glow' ? GLOW_TAP : APP_TAP,
        TONE[palette][tone],
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  );
});

export default PillChip;
