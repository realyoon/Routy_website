'use client';

import clsx from 'clsx';
import { useTranslations } from 'next-intl';
import { CATEGORY_KEYS, RANKED_PRODUCTS } from '@/lib/mock/appMock';
import type { PastelTone } from '@/lib/mock/appMock';
import PillChip from './ui/PillChip';
import { GLOW_TAP } from './ui/appStyles';

/**
 * 썸네일 색. 매핑 구조는 그대로 두고 값만 메인 화면 전용 glowPastel 로 바꿨다.
 * pastel-* 는 후기 화면 아바타와 공유하므로 여기서 쓰지 않는다. 색 값은 tailwind.config.ts 에만 있다.
 */
const TONE_BG: Record<PastelTone, string> = {
  blush: 'bg-glowPastel-pink',
  mint: 'bg-glowPastel-mint',
  sand: 'bg-glowPastel-lemon',
  lilac: 'bg-glowPastel-lavender',
};

/** 메인 화면의 인기순위 화면. 페이저 안에서 전체 폭(최대 440px)으로 보인다. */
export default function RankingPanel() {
  const t = useTranslations('app.ranking');
  const tApp = useTranslations('app');

  return (
    <div className="flex min-h-full flex-col gap-3 p-5">
      {/* 탭이 빠져서 화면 이름을 제목으로 둔다. 문구는 기존 탭 라벨을 재사용한다. */}
      <h2 className="text-[22px] font-extrabold leading-tight tracking-[-0.02em] text-glow-ink">{tApp('tabs.ranking')}</h2>

      {/* 어떤 기준으로 뽑은 순위인지 한 줄로 */}
      <p className="text-[14px] font-medium text-glow-inkMuted">{t('criteria')}</p>

      {/* 카테고리 필터. 칩이 늘어나면 가로로 스크롤된다. */}
      <div
        role="group"
        aria-label={t('categoryLabel')}
        className="-mx-0.5 flex gap-1.5 overflow-x-auto px-0.5 pb-0.5"
      >
        {CATEGORY_KEYS.map((key) => (
          <PillChip key={key} palette="glow">{t(`categories.${key}`)}</PillChip>
        ))}
      </div>

      <ol aria-label={t('listLabel')} className="flex flex-col gap-1">
        {RANKED_PRODUCTS.map((product, index) => (
          <li key={product.id}>
            {/* 1위만 연핑크 서페이스로 강조한다. 나머지는 흰 배경. */}
            <article
              className={clsx(
                'flex items-center gap-3 rounded-[14px] px-3 py-2.5',
                index === 0 ? 'bg-glow-surface' : 'bg-white',
              )}
            >
              <span className="w-[18px] shrink-0 text-center text-[15px] font-extrabold text-glow-primary">
                {index + 1}
              </span>

              {/* 제품 사진이 들어올 자리 */}
              <span
                aria-hidden="true"
                className={clsx(
                  'h-[40px] w-[40px] shrink-0 rounded-[10px]',
                  TONE_BG[product.tone],
                )}
              />

              <span className="flex min-w-0 flex-1 flex-col gap-[3px]">
                <span className="truncate text-[15px] font-bold leading-none text-glow-ink">
                  {product.name}
                </span>
                <span className="truncate text-[12.5px] leading-none text-glow-inkMuted">
                  {product.price} · {product.feature}
                </span>
              </span>

              <span
                className={clsx(
                  'shrink-0 text-[12.5px] font-bold',
                  product.storeCount > 0 ? 'text-mint-600' : 'text-glow-primary',
                )}
              >
                {product.storeCount > 0 ? t('stores', { count: product.storeCount }) : t('soldOut')}
              </span>
            </article>
          </li>
        ))}
      </ol>

      <button
        type="button"
        className={`w-full rounded-[14px] border-[1.5px] border-glow-outline bg-white py-[13px] text-[14.5px] font-bold text-glow-ink ${GLOW_TAP}`}
      >
        {t('viewAll')}
      </button>
    </div>
  );
}
