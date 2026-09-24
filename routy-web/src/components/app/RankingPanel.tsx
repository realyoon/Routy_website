'use client';

import clsx from 'clsx';
import { useTranslations } from 'next-intl';
import { CATEGORY_KEYS, RANKED_PRODUCTS } from '@/lib/mock/appMock';
import type { PastelTone } from '@/lib/mock/appMock';
import SideTabs from './SideTabs';
import StageNotice from './StageNotice';
import PillChip from './ui/PillChip';
import { APP_TAP } from './ui/appStyles';

/** 파스텔 토큰을 클래스로 옮긴다. 색 값은 tailwind.config.ts 에만 있다. */
const TONE_BG: Record<PastelTone, string> = {
  blush: 'bg-pastel-blush',
  mint: 'bg-pastel-mint',
  sand: 'bg-pastel-sand',
  lilac: 'bg-pastel-lilac',
};

/** 메인 화면의 좌측 패널 — 인기 순위. */
export default function RankingPanel() {
  const t = useTranslations('app.ranking');

  return (
    <div className="flex flex-col gap-2.5 p-3.5">
      <SideTabs value="ranking" />
      <StageNotice />

      {/* 어떤 기준으로 뽑은 순위인지 한 줄로 */}
      <p className="text-[10.5px] font-medium text-brand-soft">{t('criteria')}</p>

      {/* 카테고리 필터. 칩이 늘어나면 가로로 스크롤된다. */}
      <div
        role="group"
        aria-label={t('categoryLabel')}
        className="-mx-0.5 flex gap-1.5 overflow-x-auto px-0.5 pb-0.5"
      >
        {CATEGORY_KEYS.map((key) => (
          <PillChip key={key}>{t(`categories.${key}`)}</PillChip>
        ))}
      </div>

      <ol aria-label={t('listLabel')} className="flex flex-col gap-1">
        {RANKED_PRODUCTS.map((product, index) => (
          <li key={product.id}>
            {/* 1위만 연핑크로 강조한다. */}
            <article
              className={clsx(
                'flex items-center gap-2.5 rounded-[9px] px-2.5 py-2',
                index === 0 ? 'bg-blush-100' : 'bg-white',
              )}
            >
              <span className="w-[12px] shrink-0 text-center text-[11.5px] font-bold text-brand">
                {index + 1}
              </span>

              {/* 제품 사진이 들어올 자리 */}
              <span
                aria-hidden="true"
                className={clsx(
                  'h-[32px] w-[32px] shrink-0 rounded-[7px]',
                  TONE_BG[product.tone],
                )}
              />

              <span className="flex min-w-0 flex-1 flex-col gap-[3px]">
                <span className="truncate text-[11.5px] font-bold leading-none text-ink-900">
                  {product.name}
                </span>
                <span className="truncate text-[9.5px] leading-none text-ink-500">
                  {product.price} · {product.feature}
                </span>
              </span>

              <span
                className={clsx(
                  'shrink-0 text-[9.5px] font-bold',
                  product.storeCount > 0 ? 'text-mint-600' : 'text-brand',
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
        className={`w-full rounded-[9px] border border-edge bg-mist py-[9px] text-[11px] font-bold text-ink-500 ${APP_TAP}`}
      >
        {t('viewAll')}
      </button>
    </div>
  );
}
