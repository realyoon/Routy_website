import type { LatLng, RouteDto } from '@/lib/api/routes';

/**
 * 루트 응답 → 지도에 그릴 선·점. 지도 라이브러리(카카오맵)와 상관없는 순수 계산이라 테스트한다.
 */

/** 테스트 매장이 모여 있는 곳(명동역). 위치 권한이 없거나 '테스트 위치'를 고르면 여기서 출발한다 */
export const TEST_ORIGIN: LatLng = [37.5609, 126.9863];

export interface MapLine {
  points: LatLng[];
  /** 실제 도보 경로가 없어 두 지점을 곧게 이은 선 (점선으로 그린다) */
  estimated: boolean;
}

/**
 * 구간마다 선 하나. path(실제 도보 경로)가 있으면 그것을, 없으면 출발점 → 도착 매장 직선.
 * 백엔드는 path 의 첫 점·끝 점이 매장 좌표와 조금 다를 수 있어서, 끊겨 보이지 않게 양 끝을 붙인다.
 */
export function routeLines(route: RouteDto, origin: LatLng): MapLine[] {
  const position = new Map<string, LatLng>([['origin', origin]]);
  for (const stop of route.stops) position.set(stop.store.id, [stop.store.latitude, stop.store.longitude]);

  return route.legs.flatMap((leg): MapLine[] => {
    const from = position.get(leg.from);
    const to = position.get(leg.to);
    if (!from || !to) return [];
    if (leg.path && leg.path.length >= 2) {
      return [{ points: [from, ...leg.path, to], estimated: false }];
    }
    return [{ points: [from, to], estimated: true }];
  });
}

/** 지도 범위를 맞출 점들: 출발점 + 매장 + 경로 */
export function boundsPoints(route: RouteDto, origin: LatLng): LatLng[] {
  return [origin, ...routeLines(route, origin).flatMap((line) => line.points)];
}

/** "11:04" (서울 시간). 백엔드 시각은 +09:00 이 붙은 ISO 문자열이다 */
export function clockTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZone: 'Asia/Seoul',
  }).format(date);
}

/** 1,234m → "1.2km", 850 → "850m" */
export function distanceLabel(meters: number): string {
  return meters >= 1000 ? `${(meters / 1000).toFixed(1)}km` : `${meters}m`;
}

/** 화면 문구 키(app.map.errors.*)로 바꾼다. 모르는 코드는 unknown */
const KNOWN_ERRORS = [
  'network',
  'ROUTE_PRODUCTS_UNAVAILABLE',
  'ROUTE_TOO_MANY_STORES',
  'ROUTE_NO_OPEN_ORDER',
  'PRODUCT_NOT_FOUND',
  'RATE_LIMITED',
  'VALIDATION_ERROR',
] as const;
export type RouteErrorKey = (typeof KNOWN_ERRORS)[number] | 'unknown';

export function routeErrorKey(code: string): RouteErrorKey {
  return (KNOWN_ERRORS as readonly string[]).includes(code) ? (code as RouteErrorKey) : 'unknown';
}

/** 한 번에 고를 수 있는 제품 수 (백엔드 ROUTE_MAX_PRODUCTS 와 같게) */
export const MAX_ROUTE_PRODUCTS = 10;
