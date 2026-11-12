import clsx from 'clsx';
import { IconSparkles } from '@tabler/icons-react';
import type { PastelTone } from '@/lib/mock/appMock';

/** 썸네일 색. 값은 tailwind.config.ts 의 glowPastel 에만 있다. */
const TONE_BG: Record<PastelTone, string> = {
  blush: 'bg-glowPastel-pink',
  mint: 'bg-glowPastel-mint',
  sand: 'bg-glowPastel-lemon',
  lilac: 'bg-glowPastel-lavender',
};

/**
 * 제품 사진이 들어올 자리. 사진이 생기기 전까지 파스텔 타일 위에 병 모양 실루엣을 그린다.
 * sm 은 순위 목록(56px), lg 는 제품 화면 상단(가로 꽉 참, 4:3).
 */
export default function ProductThumb({
  tone,
  size,
  className,
}: {
  tone: PastelTone;
  size: 'sm' | 'lg';
  className?: string;
}) {
  const large = size === 'lg';
  return (
    <span
      aria-hidden="true"
      className={clsx(
        'relative flex shrink-0 items-end justify-center overflow-hidden',
        TONE_BG[tone],
        large ? 'aspect-[4/3] w-full rounded-[20px]' : 'h-[56px] w-[56px] rounded-[12px]',
        className,
      )}
    >
      {/* 병 실루엣: 뚜껑 + 몸통. 흰 반투명이라 어떤 파스텔 위에서도 보인다. */}
      <span className={clsx('flex flex-col items-center', large ? 'mb-[14%]' : 'mb-[8px]')}>
        <span className={clsx('rounded-t-[4px] bg-white/90', large ? 'h-[28px] w-[44px]' : 'h-[7px] w-[12px]')} />
        <span
          className={clsx(
            'border border-glow-ink/10 bg-white/70',
            large ? 'h-[150px] w-[96px] rounded-[18px]' : 'h-[32px] w-[22px] rounded-[5px]',
          )}
        />
      </span>
      {large ? (
        <span className="absolute right-4 top-4 flex h-[36px] w-[36px] items-center justify-center rounded-full border border-glow-ink bg-glow-accent">
          <IconSparkles size={18} stroke={2} className="text-glow-ink" />
        </span>
      ) : null}
    </span>
  );
}
