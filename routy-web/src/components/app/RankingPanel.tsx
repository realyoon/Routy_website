'use client';

import { useCallback, useEffect, useState } from 'react';
import clsx from 'clsx';
import { IconChevronRight, IconStarFilled } from '@tabler/icons-react';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { productApi } from '@/lib/api';
import type { ProductDto } from '@/lib/api';
import { CATEGORY_KEYS } from '@/lib/mock/appMock';
import type { CategoryKey } from '@/lib/mock/appMock';
import ProductThumb from './product/ProductThumb';
import PillChip from './ui/PillChip';
import { GLOW_TAP } from './ui/appStyles';

type Filter = 'all' | CategoryKey;
type Phase = 'loading' | 'ready' | 'failed';

const FILTERS: Filter[] = ['all', ...CATEGORY_KEYS];

/**
 * 메인 화면의 인기 순위. 페이저 안에서 전체 폭(최대 440px)으로 보인다.
 * 카테고리 칩으로 거르고, 제품을 누르면 제품 화면(/app/products/[id])에서 후기를 보고 쓴다.
 * 별점·후기 수는 /api/products 가 후기 저장소에서 계산해 준다.
 */
export default function RankingPanel() {
  const t = useTranslations('app.ranking');

  const [filter, setFilter] = useState<Filter>('all');
  const [items, setItems] = useState<ProductDto[]>([]);
  const [phase, setPhase] = useState<Phase>('loading');

  const load = useCallback(async (next: Filter) => {
    setPhase('loading');
    try {
      const data = await productApi.list(next === 'all' ? undefined : next);
      setItems(data.items);
      setPhase('ready');
    } catch {
      setPhase('failed');
    }
  }, []);

  useEffect(() => {
    void load(filter);
  }, [filter, load]);

  return (
    <div className="flex min-h-full flex-col gap-4 px-5 pb-8 pt-5">
      <header className="flex flex-col gap-1.5">
        {/* 강조 단어는 레몬라임 형광펜. 핑크 글자는 흰 바탕에서 대비가 낮아 쓰지 않는다. */}
        <h2 className="text-[22px] font-extrabold leading-[30px] tracking-[-0.02em] text-glow-ink">
          {t.rich('title', {
            mark: (chunks) => (
              <mark className="rounded-[6px] bg-glow-accent px-1 text-glow-ink">{chunks}</mark>
            ),
          })}
        </h2>
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-[13.5px] font-medium text-glow-inkMuted">{t('criteria')}</p>
          <span className="rounded-full bg-glow-surface px-2 py-[3px] text-[11px] font-bold tracking-[0.04em] text-glow-inkMuted">
            {t('demoBadge')}
          </span>
        </div>
      </header>

      {/* 카테고리 필터. 칩이 늘어나면 가로로 스크롤된다. */}
      <div role="group" aria-label={t('categoryLabel')} className="-mx-0.5 flex gap-1.5 overflow-x-auto px-0.5 pb-0.5">
        {FILTERS.map((key) => (
          <PillChip
            key={key}
            palette="glow"
            tone={key === filter ? 'solid' : 'plain'}
            onClick={() => setFilter(key)}
          >
            {key === 'all' ? t('categoryAll') : t(`categories.${key}`)}
          </PillChip>
        ))}
      </div>

      {phase === 'loading' ? <RankingSkeleton label={t('loading')} /> : null}

      {phase === 'failed' ? (
        <div className="flex flex-col items-center gap-3 rounded-[20px] bg-glow-surface px-4 py-8">
          <p role="alert" className="text-center text-[13.5px] font-medium text-glow-inkMuted">
            {t('loadFailed')}
          </p>
          <button
            type="button"
            onClick={() => void load(filter)}
            className={`h-[40px] rounded-[14px] bg-glow-primary px-5 text-[13.5px] font-extrabold text-glow-ink ${GLOW_TAP}`}
          >
            {t('retry')}
          </button>
        </div>
      ) : null}

      {phase === 'ready' ? (
        <ol aria-label={t('listLabel')} className="flex flex-col">
          {items.map((product) => (
            <li key={product.id} className="border-b border-glow-outline last:border-b-0">
              <Link
                href={`/app/products/${product.id}`}
                className={`flex items-center gap-3 rounded-[14px] py-3 ${GLOW_TAP}`}
              >
                <RankBadge rank={product.rank} />
                <ProductThumb tone={product.tone} size="sm" />

                <span className="flex min-w-0 flex-1 flex-col gap-1">
                  <span className="truncate text-[12.5px] font-medium leading-none text-glow-inkMuted">
                    {product.brand}
                  </span>
                  <span className="line-clamp-2 text-[15px] font-bold leading-[20px] text-glow-ink">
                    {product.name}
                  </span>
                  <span className="flex items-center gap-1 text-[12.5px] leading-none">
                    <IconStarFilled size={13} className="text-glow-primary" aria-hidden="true" />
                    {product.summary.count > 0 ? (
                      <>
                        <span className="font-extrabold text-glow-ink">{product.summary.average.toFixed(1)}</span>
                        <span className="text-glow-inkMuted">({product.summary.count.toLocaleString()})</span>
                      </>
                    ) : (
                      <span className="text-glow-inkMuted">{t('noReviews')}</span>
                    )}
                    <span aria-hidden="true" className="px-0.5 text-glow-outlineStrong">
                      ·
                    </span>
                    <span
                      className={clsx(
                        'font-bold',
                        product.storeCount > 0 ? 'text-glow-success' : 'text-glow-danger',
                      )}
                    >
                      {product.storeCount > 0 ? t('stores', { count: product.storeCount }) : t('soldOut')}
                    </span>
                  </span>
                </span>

                <IconChevronRight size={18} stroke={2} aria-hidden="true" className="shrink-0 text-glow-inkMuted/60" />
              </Link>
            </li>
          ))}
        </ol>
      ) : null}
    </div>
  );
}

/** 1~3위는 캔디 핑크 원, 그 밖은 숫자만. 핑크 위 글자는 ink. */
function RankBadge({ rank }: { rank: number }) {
  const top = rank <= 3;
  return (
    <span
      className={clsx(
        'flex h-[28px] w-[28px] shrink-0 items-center justify-center rounded-full text-[14px] font-extrabold leading-none',
        top ? 'bg-glow-primary text-glow-ink' : 'text-glow-ink',
      )}
    >
      {rank}
    </span>
  );
}

function RankingSkeleton({ label }: { label: string }) {
  return (
    <div aria-busy="true" aria-label={label} className="flex flex-col">
      {[0, 1, 2, 3].map((n) => (
        <div key={n} className="flex items-center gap-3 py-3">
          <span className="h-[28px] w-[28px] shrink-0 animate-pulse rounded-full bg-glow-surface" />
          <span className="h-[56px] w-[56px] shrink-0 animate-pulse rounded-[12px] bg-glow-surface" />
          <span className="flex flex-1 flex-col gap-2">
            <span className="h-[10px] w-[60px] animate-pulse rounded-full bg-glow-surface" />
            <span className="h-[12px] w-[160px] animate-pulse rounded-full bg-glow-surface" />
            <span className="h-[10px] w-[110px] animate-pulse rounded-full bg-glow-surface" />
          </span>
        </div>
      ))}
    </div>
  );
}
