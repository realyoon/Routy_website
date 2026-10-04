'use client';

import { forwardRef } from 'react';
import Image from 'next/image';
import { useTranslations } from 'next-intl';
import { GLOW_TAP } from '@/components/app/ui/appStyles';
import { Link } from '@/i18n/navigation';

interface GoalItem {
  title: string;
  desc: string;
}

/** 콜라주 타일. 위치는 콜라주 상자 기준 %라 폭이 바뀌어도 겹침 비율이 유지된다. */
const TILES = [
  { src: '/images/start/woman.png', box: 'left-[4%] top-0 h-[33%] w-[60%] -rotate-3' },
  { src: '/images/start/cream.png', box: 'right-0 top-[5%] aspect-square w-[40%] rotate-[5deg]' },
  { src: '/images/start/map.png', box: 'left-0 top-[31%] h-[29%] w-[94%] rotate-[1.5deg]' },
  { src: '/images/start/toner.png', box: 'bottom-[2%] left-[2%] h-[38%] w-[46%] -rotate-2' },
  { src: '/images/start/sunessence.png', box: 'bottom-[9%] right-0 h-[24%] w-[56%] rotate-3' },
];

/** 4방향 반짝이. 장식이라 스크린리더에서 감춘다. */
function Sparkle({ className }: { className: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" className={className}>
      <path
        d="M12 0 C13 8 16 11 24 12 C16 13 13 16 12 24 C11 16 8 13 0 12 C8 11 11 8 12 0 Z"
        className="fill-startDeco-sparkle"
      />
    </svg>
  );
}

/** 다섯 장 꽃잎 블롭. 사진 뒤에 깔리는 장식이다. */
function FlowerBlob({ className }: { className: string }) {
  return (
    <svg viewBox="0 0 100 100" aria-hidden="true" focusable="false" className={className}>
      <g className="fill-startDeco-blob">
        {[0, 72, 144, 216, 288].map((deg) => (
          <ellipse key={deg} cx="50" cy="27" rx="19" ry="25" transform={`rotate(${deg} 50 50)`} />
        ))}
      </g>
      <circle cx="50" cy="50" r="11" className="fill-glow-accent" />
    </svg>
  );
}

/**
 * 시작 화면 2 — 제품 목표. 왼쪽(약 54%) 장점 4개, 오른쪽(약 46%) 사진 콜라주, 맨 아래 시작하기 버튼.
 * 콜라주는 캡션 없이 사진만 둔다. 의미는 왼쪽 글이 전하므로 사진은 장식(alt="")으로 처리한다.
 */
const ProductGoalsPanel = forwardRef<HTMLElement>(function ProductGoalsPanel(_props, ref) {
  const t = useTranslations('start.goals');
  const items = t.raw('items') as GoalItem[];

  return (
    <section
      ref={ref}
      className="flex h-full snap-start snap-always flex-col overflow-y-auto bg-white px-5 pb-6 pt-6"
    >
      <div className="flex items-center gap-2.5">
        <span
          aria-hidden="true"
          className="flex h-[30px] w-[30px] shrink-0 items-center justify-center rounded-full bg-glow-primary text-[15px] font-extrabold leading-none text-glow-ink"
        >
          2
        </span>
        <h2 className="text-[22px] font-extrabold leading-none tracking-[-0.4px] text-glow-ink">
          {t('title')}
        </h2>
      </div>

      <div className="my-auto flex items-center gap-3 py-6">
        <ul className="flex w-[54%] flex-col divide-y divide-glow-outlineTint">
          {items.map((item) => (
            <li key={item.title} className="py-3 first:pt-0 last:pb-0">
              <p className="text-[15px] font-extrabold leading-snug text-glow-ink">{item.title}</p>
              <p className="mt-1 text-[12.5px] font-medium leading-relaxed text-glow-inkMuted">
                {item.desc}
              </p>
            </li>
          ))}
        </ul>

        <div className="relative h-[360px] w-[46%] shrink-0">
          <FlowerBlob className="absolute -right-3 top-[18%] h-[46%] w-[95%]" />
          <Sparkle className="absolute -left-2 top-[27%] z-20 h-5 w-5" />
          <Sparkle className="absolute right-[6%] top-[60%] z-20 h-3.5 w-3.5" />
          <Sparkle className="absolute bottom-0 right-[30%] z-20 h-4 w-4" />

          {TILES.map((tile) => (
            <div
              key={tile.src}
              className={`absolute overflow-hidden rounded-[14px] border-[3px] border-white bg-glow-surface shadow-glow ${tile.box}`}
            >
              <Image src={tile.src} alt="" fill sizes="200px" className="object-cover" />
            </div>
          ))}
        </div>
      </div>

      <Link
        href="/login"
        className={`flex h-[56px] w-full shrink-0 items-center justify-center rounded-[14px] bg-glow-primary text-[16px] font-extrabold leading-none text-glow-ink ${GLOW_TAP}`}
      >
        {t('start')}
      </Link>
    </section>
  );
});

export default ProductGoalsPanel;
