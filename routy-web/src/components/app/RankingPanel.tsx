'use client';

import { useTranslations } from 'next-intl';
import Button from '@/components/ui/Button';
import Chip from '@/components/ui/Chip';
import { CATEGORY_KEYS, RANKED_PRODUCTS } from '@/lib/mock/appMock';
import SideTabs from './SideTabs';
import StageNotice from './StageNotice';

/** 메인 화면의 좌측 패널 — 인기 순위. */
export default function RankingPanel() {
  const t = useTranslations('app.ranking');

  return (
    <div className="flex flex-col gap-4 p-4 sm:p-5">
      <SideTabs value="ranking" />
      <StageNotice />

      {/* 어떤 기준으로 뽑은 순위인지 한 줄로 */}
      <p className="text-[13.5px] font-bold text-ink-700">{t('criteria')}</p>

      {/* 카테고리 필터. 칩이 늘어나면 가로로 스크롤된다. */}
      <div
        role="group"
        aria-label={t('categoryLabel')}
        className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1"
      >
        {CATEGORY_KEYS.map((key) => (
          <Chip key={key} className="shrink-0">
            {t(`categories.${key}`)}
          </Chip>
        ))}
      </div>

      <ol aria-label={t('listLabel')} className="flex flex-col">
        {RANKED_PRODUCTS.map((product, index) => (
          <li key={product.id} className="border-b border-lineSoft last:border-b-0">
            <article className="flex items-center gap-3 py-3">
              <span className="w-[22px] shrink-0 text-center text-[15px] font-bold text-pink-600">
                {index + 1}
              </span>

              {/* 제품 사진이 들어올 자리 */}
              <span
                aria-hidden="true"
                className="h-[44px] w-[44px] shrink-0 rounded-[10px] border border-lineSoft"
                style={{ backgroundColor: product.swatch }}
              />

              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="truncate text-[14.5px] font-bold text-ink-900">
                  {product.name}
                </span>
                <span className="truncate text-[13px] text-ink-500">
                  {product.price} · {product.feature}
                </span>
              </span>

              <span
                className={
                  product.storeCount > 0
                    ? 'shrink-0 text-[12.5px] font-bold text-green-600'
                    : 'shrink-0 text-[12.5px] font-bold text-ink-400'
                }
              >
                {product.storeCount > 0
                  ? t('stores', { count: product.storeCount })
                  : t('soldOut')}
              </span>
            </article>
          </li>
        ))}
      </ol>

      <Button variant="outline" fullWidth>
        {t('viewAll')}
      </Button>
    </div>
  );
}
