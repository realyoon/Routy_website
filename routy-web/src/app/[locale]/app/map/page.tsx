'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import clsx from 'clsx';
import { useLocale, useTranslations } from 'next-intl';
import RouteMap from '@/components/app/map/RouteMap';
import RouteProductPicker from '@/components/app/map/RouteProductPicker';
import type { Picked } from '@/components/app/map/RouteProductPicker';
import RouteResult, { reasonKey } from '@/components/app/map/RouteResult';
import ReviewsTopBar from '@/components/app/ReviewsTopBar';
import PillChip from '@/components/app/ui/PillChip';
import { GLOW_TAP } from '@/components/app/ui/appStyles';
import { productApi } from '@/lib/api';
import type { ProductDto } from '@/lib/api';
import { RouteApiError, routeApi } from '@/lib/api/routes';
import type { LatLng, RouteDto, UnavailableProduct } from '@/lib/api/routes';
import { TEST_ORIGIN, routeErrorKey } from '@/lib/map/routeGeometry';
import type { RouteErrorKey } from '@/lib/map/routeGeometry';

type OriginMode = 'test' | 'mine';
type ListPhase = 'loading' | 'ready' | 'failed';
interface Failure {
  key: RouteErrorKey;
  products: UnavailableProduct[];
}

/**
 * 쇼핑 루트 지도. 살 제품을 고르면 백엔드(/routes/preview)가 매장 조합·방문 순서·도보 경로를 계산하고
 * 지도와 목록으로 보여 준다. 로그인 없이 쓰고 저장하지 않는다.
 *
 * 지금 매장 데이터는 명동역 근처의 "[테스트]" 매장뿐이라 출발 위치 기본값도 명동역이다.
 * '내 위치'는 브라우저 위치 권한을 쓰며, 3km 안에 테스트 매장이 없으면 살 수 있는 매장이 없다고 나온다.
 */
export default function RouteMapPage() {
  const t = useTranslations('app.map');
  const locale = useLocale();

  const [products, setProducts] = useState<ProductDto[]>([]);
  const [listPhase, setListPhase] = useState<ListPhase>('loading');
  const [picked, setPicked] = useState<Picked>(new Map());
  const [originMode, setOriginMode] = useState<OriginMode>('test');
  const [myOrigin, setMyOrigin] = useState<LatLng | null>(null);
  const [locating, setLocating] = useState(false);
  const [locateFailed, setLocateFailed] = useState(false);
  const [route, setRoute] = useState<RouteDto | null>(null);
  const [routeOrigin, setRouteOrigin] = useState<LatLng>(TEST_ORIGIN);
  const [searching, setSearching] = useState(false);
  const [failure, setFailure] = useState<Failure | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  const origin = useMemo<LatLng>(
    () => (originMode === 'mine' && myOrigin ? myOrigin : TEST_ORIGIN),
    [originMode, myOrigin],
  );

  const loadProducts = async () => {
    setListPhase('loading');
    try {
      setProducts((await productApi.list(undefined, locale)).items);
      setListPhase('ready');
    } catch {
      setListPhase('failed');
    }
  };

  useEffect(() => {
    void loadProducts();
  }, []);

  const useMyLocation = () => {
    setOriginMode('mine');
    if (myOrigin || locating) return;
    if (!('geolocation' in navigator)) {
      setLocateFailed(true);
      setOriginMode('test');
      return;
    }
    setLocating(true);
    setLocateFailed(false);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setMyOrigin([coords.latitude, coords.longitude]);
        setLocating(false);
      },
      () => {
        setLocating(false);
        setLocateFailed(true);
        setOriginMode('test');
      },
      { enableHighAccuracy: false, timeout: 10_000, maximumAge: 60_000 },
    );
  };

  // 제품명은 제품 목록(/api/products)과 같게 맞춘다: 한국어 화면은 한국어, 그 밖(영어·중국어·일본어)은 영문.
  // 백엔드는 언어별 이름을 따로 주므로 목록의 이름으로 바꿔 끼운다.
  const englishOf = new Map(products.map((p) => [p.id, { name: p.name, brand: p.brand }]));
  const englishName = (id: string, fallback: string) => englishOf.get(id)?.name ?? fallback;
  const withEnglishNames = (result: RouteDto): RouteDto => ({
    ...result,
    stops: result.stops.map((stop) => ({
      ...stop,
      products: stop.products.map((p) => ({
        ...p,
        name: englishName(p.product_id, p.name),
        brand: englishOf.get(p.product_id)?.brand ?? p.brand,
      })),
    })),
    skipped_products: result.skipped_products.map((p) => ({ ...p, name: englishName(p.product_id, p.name) })),
  });

  const search = async () => {
    if (picked.size === 0 || searching) return;
    setSearching(true);
    setFailure(null);
    try {
      const result = await routeApi.preview({
        origin,
        products: [...picked].map(([product_id, priority]) => ({ product_id, priority })),
        locale,
      });
      setRoute(withEnglishNames(result));
      setRouteOrigin(origin);
      // 새 루트가 그려진 지도부터 보이게 목록 영역만 맨 위로 올린다.
      // scrollIntoView 는 바깥 페이지까지 스크롤해서 상단 바가 화면 밖으로 밀려나므로 쓰지 않는다
      requestAnimationFrame(() => scrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' }));
    } catch (error) {
      setRoute(null);
      setFailure(
        error instanceof RouteApiError
          ? { key: routeErrorKey(error.code), products: error.products.map((p) => ({ ...p, name: englishName(p.product_id, p.name) })) }
          : { key: 'unknown', products: [] },
      );
    } finally {
      setSearching(false);
    }
  };

  return (
    <main className="h-[100dvh] overflow-hidden bg-white min-[441px]:bg-frame-canvas">
      <div className="mx-auto flex h-full w-full max-w-[440px] flex-col overflow-hidden bg-white font-glow text-glow-ink min-[441px]:border-x min-[441px]:border-glow-outline">
        <ReviewsTopBar title={t('title')} backHref="/app" backLabel={t('back')} />

        <div ref={scrollRef} className="min-h-0 flex-1 overflow-y-auto">
          <RouteMap route={route} origin={route ? routeOrigin : origin} />

          <div className="flex flex-col gap-5 px-5 pb-28 pt-4">
            <p className="rounded-[12px] bg-glow-accent/60 px-3 py-2 text-[12.5px] font-semibold leading-[1.5] text-glow-ink">
              {t('testDataNotice')}
            </p>

            <section aria-labelledby="route-origin-title" className="flex flex-col gap-2">
              <h2 id="route-origin-title" className="text-[16px] font-extrabold">
                {t('origin.title')}
              </h2>
              <div className="flex flex-wrap gap-1.5">
                <PillChip palette="glow" tone={originMode === 'test' ? 'solid' : 'plain'} onClick={() => setOriginMode('test')}>
                  {t('origin.test')}
                </PillChip>
                <PillChip palette="glow" tone={originMode === 'mine' ? 'solid' : 'plain'} onClick={useMyLocation}>
                  {locating ? t('origin.locating') : t('origin.mine')}
                </PillChip>
              </div>
              {locateFailed && <p className="text-[12.5px] font-medium text-glow-danger">{t('origin.failed')}</p>}
            </section>

            <div>
              {failure && (
                <div role="alert" className="rounded-[14px] border-[1.5px] border-glow-danger/40 bg-white px-3.5 py-3">
                  <p className="text-[13.5px] font-bold text-glow-danger">{t(`errors.${failure.key}`)}</p>
                  {failure.products.length > 0 && (
                    <ul className="mt-1 flex flex-col gap-0.5">
                      {failure.products.map((product) => (
                        <li key={product.product_id} className="text-[12.5px] text-glow-inkMuted">
                          {product.name} — {t(`result.reasons.${reasonKey(product.reason)}`)}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
              {route && <RouteResult route={route} />}
            </div>

            {listPhase === 'loading' && <p className="text-[13.5px] text-glow-inkMuted">{t('picker.loading')}</p>}
            {listPhase === 'failed' && (
              <div className="flex items-center gap-2">
                <p className="text-[13.5px] text-glow-inkMuted">{t('picker.loadFailed')}</p>
                <button type="button" onClick={() => void loadProducts()} className={`text-[13.5px] font-bold underline ${GLOW_TAP}`}>
                  {t('picker.retry')}
                </button>
              </div>
            )}
            {listPhase === 'ready' && <RouteProductPicker products={products} picked={picked} onChange={setPicked} />}
          </div>
        </div>

        {/* 아래 고정 버튼 */}
        <div className="shrink-0 border-t-[1.5px] border-glow-outline bg-white p-4">
          <button
            type="button"
            onClick={() => void search()}
            disabled={picked.size === 0 || searching || (originMode === 'mine' && !myOrigin)}
            className={clsx(
              'h-[50px] w-full rounded-[14px] bg-glow-primary text-[15.5px] font-extrabold text-glow-ink disabled:opacity-40',
              GLOW_TAP,
            )}
          >
            {searching ? t('searching') : picked.size === 0 ? t('pickFirst') : t('search', { count: picked.size })}
          </button>
        </div>
      </div>
    </main>
  );
}
