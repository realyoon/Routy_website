'use client';

import { useTranslations } from 'next-intl';
import type { RouteDto } from '@/lib/api/routes';
import { clockTime, distanceLabel } from '@/lib/map/routeGeometry';

/**
 * 루트 결과 목록: 총 시간·거리 → 방문 순서(도착·출발 시각, 살 제품) → 빠진 제품 → 재고 안내.
 * 지도 없이도 이 목록만으로 루트를 따라갈 수 있게 한다.
 */
export default function RouteResult({ route }: { route: RouteDto }) {
  const t = useTranslations('app.map.result');
  const legTo = new Map(route.legs.map((leg) => [leg.to, leg]));
  const hasEstimate = route.legs.some((leg) => leg.source === 'estimate');

  return (
    <section aria-labelledby="route-result-title" className="flex flex-col gap-3">
      <div className="rounded-[16px] bg-glow-surface px-4 py-3.5">
        <h2 id="route-result-title" className="text-[16px] font-extrabold text-glow-ink">
          {t('summary', { stores: route.stops.length, minutes: route.total_minutes })}
        </h2>
        <p className="mt-1 text-[13px] font-medium text-glow-inkMuted">
          {t('walk', { minutes: route.total_walk_minutes, distance: distanceLabel(route.total_walk_m) })}
          {' · '}
          {t('departure', { time: clockTime(route.departure_at) })}
        </p>
      </div>

      <ol className="flex flex-col gap-2">
        {route.stops.map((stop) => {
          const leg = legTo.get(stop.store.id);
          return (
            <li key={stop.store.id} className="flex gap-3 rounded-[14px] border-[1.5px] border-glow-outline bg-white px-3.5 py-3">
              <span
                aria-hidden="true"
                className="flex h-[28px] w-[28px] shrink-0 items-center justify-center rounded-full bg-glow-primary text-[13px] font-extrabold text-glow-ink"
              >
                {stop.order}
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[14.5px] font-extrabold text-glow-ink">
                  <span className="sr-only">{t('stopNumber', { order: stop.order })} </span>
                  {stop.store.name}
                </p>
                <p className="mt-0.5 text-[12.5px] font-medium text-glow-inkMuted">
                  {leg && t('walkLeg', { minutes: leg.walk_minutes, distance: distanceLabel(leg.walk_m) })}
                  {' · '}
                  {t('times', { arrive: clockTime(stop.arrive_at), leave: clockTime(stop.leave_at) })}
                  {stop.wait_minutes > 0 && ` · ${t('wait', { minutes: stop.wait_minutes, time: clockTime(stop.enter_at) })}`}
                </p>
                <ul className="mt-2 flex flex-col gap-1">
                  {stop.products.map((product) => (
                    <li key={product.product_id} className="text-[13px] text-glow-ink">
                      <span className="font-bold">{product.brand}</span> {product.name}
                      {product.priority === 'NICE' && (
                        <span className="ml-1.5 text-[11.5px] font-bold text-glow-inkMuted">{t('nice')}</span>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            </li>
          );
        })}
      </ol>

      {route.skipped_products.length > 0 && (
        <div className="rounded-[14px] border-[1.5px] border-dashed border-glow-outlineStrong px-3.5 py-3">
          <p className="text-[13px] font-bold text-glow-ink">{t('skippedTitle')}</p>
          <ul className="mt-1 flex flex-col gap-0.5">
            {route.skipped_products.map((product) => (
              <li key={product.product_id} className="text-[12.5px] text-glow-inkMuted">
                {product.name} — {t(`reasons.${reasonKey(product.reason)}`)}
              </li>
            ))}
          </ul>
        </div>
      )}

      <p className="text-[12px] leading-[1.6] text-glow-inkMuted">
        {t('stockNotice')}
        {hasEstimate && ` ${t('estimateNotice')}`}
      </p>
    </section>
  );
}

const REASONS = ['NO_STORE', 'TOO_FAR', 'CLOSED', 'NOT_OPEN_YET', 'NOT_IN_ROUTE'] as const;

export function reasonKey(reason: string): (typeof REASONS)[number] | 'OTHER' {
  return (REASONS as readonly string[]).includes(reason) ? (reason as (typeof REASONS)[number]) : 'OTHER';
}
