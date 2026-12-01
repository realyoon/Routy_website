'use client';

import { useState } from 'react';
import clsx from 'clsx';
import { IconCheck } from '@tabler/icons-react';
import { useTranslations } from 'next-intl';
import type { ProductDto } from '@/lib/api';
import type { Priority } from '@/lib/api/routes';
import { MAX_ROUTE_PRODUCTS } from '@/lib/map/routeGeometry';
import { CATEGORY_KEYS } from '@/lib/mock/appMock';
import type { CategoryKey } from '@/lib/mock/appMock';
import PillChip from '../ui/PillChip';
import { GLOW_TAP } from '../ui/appStyles';

export type Picked = Map<string, Priority>;

type Filter = 'all' | 'picked' | CategoryKey;
const FILTERS: Filter[] = ['all', ...CATEGORY_KEYS, 'picked'];

/**
 * 루트에 넣을 제품 고르기 (최대 10개). 고른 제품마다 '꼭 사기 / 있으면 사기'를 바꿀 수 있다.
 * 꼭 사기는 살 수 있는 매장이 없으면 루트를 짜지 않고, 있으면 사기는 빼고 짠다.
 */
export default function RouteProductPicker({
  products,
  picked,
  onChange,
}: {
  products: ProductDto[];
  picked: Picked;
  /** 직전 선택을 받아 다음 선택을 돌려주는 함수로 바꾼다 (빠르게 여러 번 눌러도 앞의 선택이 사라지지 않게) */
  onChange: (update: (previous: Picked) => Picked) => void;
}) {
  const t = useTranslations('app.map.picker');
  const tRanking = useTranslations('app.ranking');
  const full = picked.size >= MAX_ROUTE_PRODUCTS;

  // 인기 순위 화면과 같은 카테고리 칩 + '고른 제품'(여러 카테고리에서 고른 것을 한 번에 확인)
  const [filter, setFilter] = useState<Filter>('all');
  const shown = products.filter((product) =>
    filter === 'all' ? true : filter === 'picked' ? picked.has(product.id) : product.category === filter,
  );

  const toggle = (id: string) =>
    onChange((previous) => {
      const next = new Map(previous);
      if (next.has(id)) next.delete(id);
      else if (next.size < MAX_ROUTE_PRODUCTS) next.set(id, 'MUST');
      return next;
    });

  const setPriority = (id: string, priority: Priority) =>
    onChange((previous) => new Map(previous).set(id, priority));

  return (
    <section aria-labelledby="route-picker-title" className="flex flex-col gap-2.5">
      <div className="flex items-baseline justify-between">
        <h2 id="route-picker-title" className="text-[16px] font-extrabold text-glow-ink">
          {t('title')}
        </h2>
        <span className="text-[12.5px] font-bold text-glow-inkMuted" aria-live="polite">
          {t('count', { count: picked.size, max: MAX_ROUTE_PRODUCTS })}
        </span>
      </div>

      {/* 칩이 늘어나면 가로로 스크롤된다. 다른 칩으로 옮겨도 고른 제품은 그대로 남는다 */}
      <div role="group" aria-label={tRanking('categoryLabel')} className="-mx-0.5 flex gap-1.5 overflow-x-auto px-0.5 pb-0.5">
        {FILTERS.map((key) => (
          <PillChip key={key} palette="glow" tone={key === filter ? 'solid' : 'plain'} onClick={() => setFilter(key)}>
            {key === 'all'
              ? tRanking('categoryAll')
              : key === 'picked'
                ? t('pickedFilter', { count: picked.size })
                : tRanking(`categories.${key}`)}
          </PillChip>
        ))}
      </div>

      {shown.length === 0 && (
        <p className="py-3 text-center text-[13px] font-medium text-glow-inkMuted">{t('emptyFilter')}</p>
      )}

      <ul className="flex flex-col gap-2">
        {shown.map((product) => {
          const priority = picked.get(product.id);
          const selected = priority !== undefined;
          return (
            <li
              key={product.id}
              className={clsx(
                'rounded-[14px] border-[1.5px] bg-white',
                selected ? 'border-glow-primary' : 'border-glow-outline',
              )}
            >
              <button
                type="button"
                role="checkbox"
                aria-checked={selected}
                disabled={!selected && full}
                onClick={() => toggle(product.id)}
                className={clsx(
                  'flex w-full items-center gap-3 rounded-[14px] px-3.5 py-3 text-left disabled:opacity-40',
                  GLOW_TAP,
                )}
              >
                <span
                  aria-hidden="true"
                  className={clsx(
                    'flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-[7px] border-[1.5px]',
                    selected ? 'border-glow-primary bg-glow-primary text-glow-ink' : 'border-glow-outlineStrong',
                  )}
                >
                  {selected && <IconCheck size={15} stroke={3} />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[12px] font-bold text-glow-inkMuted">{product.brand}</span>
                  <span className="block truncate text-[14px] font-semibold text-glow-ink">{product.name}</span>
                </span>
              </button>

              {selected && (
                <div role="radiogroup" aria-label={t('priorityLabel')} className="flex gap-1.5 px-3.5 pb-3 pl-[50px]">
                  {(['MUST', 'NICE'] as const).map((value) => (
                    <button
                      key={value}
                      type="button"
                      role="radio"
                      aria-checked={priority === value}
                      onClick={() => setPriority(product.id, value)}
                      className={clsx(
                        'rounded-full px-3 py-[6px] text-[12px] font-bold leading-none',
                        GLOW_TAP,
                        priority === value ? 'bg-glow-ink text-white' : 'bg-glow-surface text-glow-inkMuted',
                      )}
                    >
                      {t(`priority.${value}`)}
                    </button>
                  ))}
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
