'use client';

import clsx from 'clsx';
import { useTranslations } from 'next-intl';
import { useRouter } from '@/i18n/navigation';
import { APP_TAP } from './ui/appStyles';

const ROUTES = {
  ranking: '/app',
  reviews: '/app/reviews',
} as const;

type TabValue = keyof typeof ROUTES;

const ORDER: TabValue[] = ['ranking', 'reviews'];

/**
 * 좌측 패널 상단의 인기 순위 / 후기 탭.
 * 연한 배경 컨테이너 안에 2개가 나란히, 선택된 탭만 흰 배경 + 브랜드 컬러 + 굵게.
 * 인증 화면의 Tabs 와 치수·색이 달라 여기서 직접 그린다.
 */
export default function SideTabs({ value }: { value: TabValue }) {
  const router = useRouter();
  const t = useTranslations('app.tabs');

  const move = (next: TabValue) => {
    if (next !== value) router.push(ROUTES[next]);
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    const index = ORDER.indexOf(value);
    let next = -1;
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') next = (index + 1) % ORDER.length;
    else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp')
      next = (index - 1 + ORDER.length) % ORDER.length;
    if (next < 0) return;

    event.preventDefault();
    move(ORDER[next]);
  };

  return (
    <div
      role="tablist"
      aria-label={`${t('ranking')} / ${t('reviews')}`}
      onKeyDown={handleKeyDown}
      className="flex gap-1 rounded-[11px] bg-blush-100/70 p-[4px]"
    >
      {ORDER.map((tab) => {
        const selected = tab === value;
        return (
          <button
            key={tab}
            type="button"
            role="tab"
            aria-selected={selected}
            tabIndex={selected ? 0 : -1}
            onClick={() => move(tab)}
            className={clsx(
              'flex-1 rounded-[9px] py-[10px] text-[15px] leading-none',
              APP_TAP,
              selected ? 'bg-white font-bold text-brand' : 'bg-transparent font-medium text-brand-soft',
            )}
          >
            {t(tab)}
          </button>
        );
      })}
    </div>
  );
}
