'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useParams } from 'next/navigation';
import clsx from 'clsx';
import { AnimatePresence, motion } from 'framer-motion';
import { IconAlertTriangle, IconCircleCheck, IconPencil, IconStarFilled, IconX } from '@tabler/icons-react';
import { useTranslations } from 'next-intl';
import ProductReviews from '@/components/app/product/ProductReviews';
import ProductThumb from '@/components/app/product/ProductThumb';
import ReviewComposer from '@/components/app/product/ReviewComposer';
import ReviewSummaryCard from '@/components/app/product/ReviewSummaryCard';
import ReviewsTopBar from '@/components/app/ReviewsTopBar';
import { GLOW_TAP } from '@/components/app/ui/appStyles';
import { ALLERGEN_CODES } from '@/i18n/types';
import { ApiError, productApi } from '@/lib/api';
import type { ProductDto } from '@/lib/api';

type Phase = 'loading' | 'ready' | 'notFound' | 'failed';
type Tab = 'reviews' | 'ingredients';

/**
 * 제품 화면. 인기 순위에서 제품을 누르면 들어온다.
 *
 * 위에서부터 제품 사진 자리 → 브랜드·이름·별점 → 정보 표 → [리뷰 | 성분] 탭.
 * 아래 고정 바의 "후기 작성하기"를 누르면 같은 화면 위로 작성 시트가 올라온다.
 * 등록하면 시트를 닫고 별점 요약과 목록을 다시 불러온다.
 */
export default function ProductPage() {
  const { id } = useParams<{ id: string }>();
  const t = useTranslations('app.product');
  const tRanking = useTranslations('app.ranking');
  const tForm = useTranslations('app.reviewForm');

  const [product, setProduct] = useState<ProductDto | null>(null);
  const [phase, setPhase] = useState<Phase>('loading');
  const [tab, setTab] = useState<Tab>('reviews');
  const [writing, setWriting] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const writeButtonRef = useRef<HTMLButtonElement>(null);

  const load = useCallback(async () => {
    try {
      setProduct(await productApi.get(id));
      setPhase('ready');
    } catch (error) {
      setPhase(error instanceof ApiError && error.status === 404 ? 'notFound' : 'failed');
    }
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(
    () => () => {
      if (toastTimer.current) clearTimeout(toastTimer.current);
    },
    [],
  );

  // 시트가 열려 있으면 Esc 로 닫는다.
  useEffect(() => {
    if (!writing) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') closeSheet();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [writing]);

  const closeSheet = () => {
    setWriting(false);
    // 시트를 닫으면 포커스를 작성 버튼으로 돌려준다.
    requestAnimationFrame(() => writeButtonRef.current?.focus());
  };

  const onSubmitted = () => {
    closeSheet();
    setTab('reviews');
    setRefreshKey((key) => key + 1);
    void load();
    setToast(t('written'));
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 2200);
  };

  return (
    <main className="h-[100dvh] bg-white min-[441px]:bg-frame-canvas">
      <div className="relative mx-auto flex h-full w-full max-w-[440px] flex-col overflow-hidden bg-white font-glow text-glow-ink min-[441px]:border-x min-[441px]:border-glow-outline">
        <ReviewsTopBar title={product?.name ?? ''} backHref="/app" backLabel={t('back')} />

        {/* relative: 안쪽 sr-only(절대 위치) 글자가 이 스크롤 영역 밖 프레임까지 늘리지 않게 가둔다. */}
        <div className="relative min-h-0 flex-1 overflow-y-auto">
          {phase === 'loading' ? <ProductSkeleton label={t('loading')} /> : null}

          {phase === 'notFound' || phase === 'failed' ? (
            <div className="m-5 flex flex-col items-center gap-3 rounded-[20px] bg-glow-surface px-4 py-10">
              <p role="alert" className="text-center text-[14px] font-medium text-glow-inkMuted">
                {phase === 'notFound' ? t('notFound') : t('loadFailed')}
              </p>
              {phase === 'failed' ? (
                <button
                  type="button"
                  onClick={() => {
                    setPhase('loading');
                    void load();
                  }}
                  className={`h-[40px] rounded-[14px] bg-glow-primary px-5 text-[13.5px] font-extrabold text-glow-ink ${GLOW_TAP}`}
                >
                  {t('retry')}
                </button>
              ) : null}
            </div>
          ) : null}

          {phase === 'ready' && product ? (
            <>
              <div className="px-5 pt-4">
                <ProductThumb tone={product.tone} size="lg" />
              </div>

              {/* 브랜드 · 이름 · 별점 */}
              <section className="flex flex-col gap-2 px-5 pb-5 pt-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[13.5px] font-bold text-glow-inkMuted">{product.brand}</span>
                  <span className="rounded-full bg-glow-surface px-2 py-[3px] text-[11px] font-bold tracking-[0.04em] text-glow-inkMuted">
                    {tRanking('demoBadge')}
                  </span>
                </div>
                <h2 className="text-[22px] font-extrabold leading-[30px] tracking-[-0.02em] text-glow-ink">{product.name}</h2>
                <button
                  type="button"
                  onClick={() => setTab('reviews')}
                  className={`flex w-fit items-center gap-1 rounded-[8px] text-[14px] ${GLOW_TAP}`}
                >
                  <IconStarFilled size={16} className="text-glow-primary" aria-hidden="true" />
                  <span className="font-extrabold">
                    {product.summary.count > 0 ? product.summary.average.toFixed(2) : '-'}
                  </span>
                  <span className="font-medium text-glow-inkMuted">
                    ({t('summary.count', { count: product.summary.count })})
                  </span>
                </button>
                <p className="text-[13.5px] font-medium text-glow-inkMuted">{product.feature}</p>
              </section>

              {/* 정보 표 */}
              <dl className="mx-5 mb-5 grid grid-cols-[minmax(72px,auto)_1fr] gap-x-4 gap-y-3 rounded-[20px] border border-glow-outline px-4 py-4 text-[14px]">
                <dt className="font-medium text-glow-inkMuted">{t('info.price')}</dt>
                <dd className="font-bold">
                  {product.volume} / {product.price}
                </dd>
                <dt className="font-medium text-glow-inkMuted">{t('info.ranking')}</dt>
                <dd className="font-bold">
                  {t('info.rankingValue', { category: tRanking(`categories.${product.category}`), rank: product.rank })}
                </dd>
                <dt className="font-medium text-glow-inkMuted">{t('info.stock')}</dt>
                <dd className={clsx('font-bold', product.storeCount > 0 ? 'text-glow-success' : 'text-glow-danger')}>
                  {product.storeCount > 0 ? tRanking('stores', { count: product.storeCount }) : tRanking('soldOut')}
                </dd>
                <dt className="font-medium text-glow-inkMuted">{t('info.caution')}</dt>
                <dd className="font-bold">
                  {product.caution.length > 0 ? t('info.cautionCount', { count: product.caution.length }) : t('info.cautionNone')}
                </dd>
              </dl>

              <span aria-hidden="true" className="block h-2 bg-glow-surface" />

              {/* 리뷰 | 성분 탭. 스크롤해도 위에 붙어 있다. */}
              <div role="tablist" aria-label={t('tabsLabel')} className="sticky top-0 z-10 flex border-b border-glow-outline bg-white">
                {(['reviews', 'ingredients'] as const).map((key) => (
                  <button
                    key={key}
                    type="button"
                    role="tab"
                    id={`tab-${key}`}
                    aria-selected={tab === key}
                    aria-controls={`panel-${key}`}
                    onClick={() => setTab(key)}
                    className={clsx(
                      'relative h-[48px] flex-1 text-[15px] font-bold',
                      tab === key ? 'text-glow-ink' : 'text-glow-inkMuted',
                      GLOW_TAP,
                    )}
                  >
                    {key === 'reviews' ? t('tabs.reviews', { count: product.summary.count }) : t('tabs.ingredients')}
                    {tab === key ? (
                      <span aria-hidden="true" className="absolute inset-x-0 bottom-0 h-[3px] rounded-full bg-glow-primary" />
                    ) : null}
                  </button>
                ))}
              </div>

              {/* 아래쪽 여백은 고정된 작성 버튼에 마지막 내용이 가리지 않게 남겨 둔다. */}
              <div className="px-5 pb-[104px] pt-5">
                {tab === 'reviews' ? (
                  <div role="tabpanel" id="panel-reviews" aria-labelledby="tab-reviews" className="flex flex-col gap-5">
                    <ReviewSummaryCard summary={product.summary} />
                    <ProductReviews productId={product.id} refreshKey={refreshKey} />
                  </div>
                ) : (
                  <IngredientsPanel product={product} />
                )}
              </div>
            </>
          ) : null}
        </div>

        {/* 고정 작성 버튼 (Level 3: 흰 바탕 + 위쪽 얇은 선 + 은은한 그림자) */}
        {phase === 'ready' && product ? (
          <div className="absolute inset-x-0 bottom-0 z-20 border-t border-glow-outline bg-white px-5 pb-5 pt-3 shadow-[0_-4px_20px_rgba(37,37,48,0.06)]">
            <button
              ref={writeButtonRef}
              type="button"
              onClick={() => setWriting(true)}
              className={`flex h-[48px] w-full items-center justify-center gap-1.5 rounded-[14px] bg-glow-primary text-[15px] font-extrabold text-glow-ink active:scale-[0.98] ${GLOW_TAP}`}
            >
              <IconPencil size={18} stroke={2.2} aria-hidden="true" />
              {t('write')}
            </button>
          </div>
        ) : null}

        {/* 후기 작성 시트. 프레임 안에서만 덮는다(데스크톱에서도 440px 안). */}
        <AnimatePresence>
          {writing && product ? (
            <motion.div
              key="sheet"
              className="absolute inset-0 z-30 flex flex-col justify-end"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
            >
              <button
                type="button"
                aria-label={t('sheet.close')}
                tabIndex={-1}
                onClick={closeSheet}
                className="absolute inset-0 bg-glow-ink/40"
              />
              <motion.div
                role="dialog"
                aria-modal="true"
                aria-labelledby="review-sheet-title"
                className="relative flex max-h-[90%] flex-col rounded-t-[20px] bg-white shadow-[0_-4px_20px_rgba(37,37,48,0.06)]"
                initial={{ y: 40 }}
                animate={{ y: 0 }}
                exit={{ y: 40 }}
                transition={{ duration: 0.22, ease: 'easeOut' }}
              >
                <div className="flex shrink-0 items-start gap-2 border-b border-glow-outline px-5 pb-3 pt-4">
                  <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <h2 id="review-sheet-title" className="text-[18px] font-extrabold leading-[24px]">
                      {tForm('title')}
                    </h2>
                    <p className="truncate text-[13px] font-medium text-glow-inkMuted">
                      {product.brand} · {product.name}
                    </p>
                  </div>
                  <button
                    type="button"
                    aria-label={t('sheet.close')}
                    onClick={closeSheet}
                    className={`flex h-[40px] w-[40px] shrink-0 items-center justify-center rounded-[12px] ${GLOW_TAP}`}
                  >
                    <IconX size={22} stroke={2} aria-hidden="true" />
                  </button>
                </div>
                <div className="relative min-h-0 overflow-y-auto px-5 pb-6 pt-5">
                  <ReviewComposer productId={product.id} onSubmitted={onSubmitted} onCancel={closeSheet} />
                </div>
              </motion.div>
            </motion.div>
          ) : null}
        </AnimatePresence>

        <div aria-live="polite" className="sr-only">
          {toast}
        </div>
        <div className="pointer-events-none absolute inset-x-0 bottom-[92px] z-40 flex justify-center px-4">
          <AnimatePresence>
            {toast ? (
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 8 }}
                transition={{ duration: 0.18, ease: 'easeOut' }}
                className="rounded-[14px] bg-glow-ink px-5 py-2.5 text-[13.5px] font-bold text-white shadow-soft"
              >
                {toast}
              </motion.div>
            ) : null}
          </AnimatePresence>
        </div>
      </div>
    </main>
  );
}

/** 성분 탭. 대표 성분과, 가입 화면의 '알레르기·기피 성분' 5종이 들었는지만 보여 준다. */
function IngredientsPanel({ product }: { product: ProductDto }) {
  const t = useTranslations('app.product.ingredients');
  const tSignup = useTranslations('auth.signup');

  return (
    <div role="tabpanel" id="panel-ingredients" aria-labelledby="tab-ingredients" className="flex flex-col gap-6">
      <section className="flex flex-col gap-3">
        <h3 className="text-[17px] font-extrabold">{t('keyTitle')}</h3>
        <ul className="flex flex-wrap gap-1.5">
          {product.keyIngredients.map((name) => (
            <li
              key={name}
              className="flex h-[32px] items-center rounded-full bg-glow-surface px-3 text-[13px] font-bold text-glow-ink"
            >
              {name}
            </li>
          ))}
        </ul>
      </section>

      <section className="flex flex-col gap-3">
        <div className="flex items-baseline justify-between gap-2">
          <h3 className="text-[17px] font-extrabold">{t('cautionTitle')}</h3>
          <span className="text-[13px] font-bold text-glow-inkMuted">
            {product.caution.length > 0 ? t('cautionCount', { count: product.caution.length }) : t('free')}
          </span>
        </div>
        <ul className="flex flex-col rounded-[20px] border border-glow-outline">
          {ALLERGEN_CODES.map((code) => {
            const contains = product.caution.includes(code);
            return (
              <li key={code} className="flex items-center gap-2.5 border-b border-glow-outline px-4 py-3 last:border-b-0">
                {contains ? (
                  <IconAlertTriangle size={18} stroke={2} aria-hidden="true" className="shrink-0 text-glow-danger" />
                ) : (
                  <IconCircleCheck size={18} stroke={2} aria-hidden="true" className="shrink-0 text-glow-success" />
                )}
                <span className="flex-1 text-[14px] font-medium">{tSignup(`allergy.options.${code}`)}</span>
                <span className={clsx('text-[13px] font-bold', contains ? 'text-glow-danger' : 'text-glow-inkMuted')}>
                  {contains ? t('contains') : t('none')}
                </span>
              </li>
            );
          })}
        </ul>
      </section>

      <p className="rounded-[14px] bg-glow-surface px-4 py-3 text-[12px] leading-[1.6] text-glow-inkMuted">{t('note')}</p>
    </div>
  );
}

function ProductSkeleton({ label }: { label: string }) {
  return (
    <div aria-busy="true" aria-label={label} className="flex flex-col gap-4 px-5 pt-4">
      <span className="aspect-[4/3] w-full animate-pulse rounded-[20px] bg-glow-surface" />
      <span className="h-[12px] w-[80px] animate-pulse rounded-full bg-glow-surface" />
      <span className="h-[20px] w-[220px] animate-pulse rounded-full bg-glow-surface" />
      <span className="h-[12px] w-[140px] animate-pulse rounded-full bg-glow-surface" />
    </div>
  );
}
