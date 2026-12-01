/**
 * 쇼핑 루트 API (FastAPI 백엔드 routy-backend 의 /routes/preview).
 *
 * 로그인·후기·순위는 아직 이 Next.js 앱의 /api/* 가 처리하고, 지도용 루트 계산만 백엔드를 부른다.
 * 백엔드 주소는 NEXT_PUBLIC_API_BASE (비우면 http://localhost:8000). 로그인 없이 부르는 미리보기라 토큰을 보내지 않는다.
 * 응답 형식은 routy-backend/app/route_schemas.py 의 RouteResponse 와 같다.
 */

export const API_BASE = (process.env.NEXT_PUBLIC_API_BASE || 'http://localhost:8000').replace(/\/+$/, '');

export type Priority = 'MUST' | 'NICE';
export type LatLng = [number, number];

export interface RouteRequestProduct {
  product_id: string;
  priority: Priority;
}

export interface RouteStoreDto {
  id: string;
  name: string;
  address: string;
  latitude: number;
  longitude: number;
  is_open_now: boolean;
  open_until: string | null;
}

export interface RouteStopProductDto {
  product_id: string;
  name: string;
  brand: string;
  priority: Priority;
}

export interface RouteStopDto {
  order: number;
  store: RouteStoreDto;
  arrive_at: string;
  enter_at: string;
  wait_minutes: number;
  leave_at: string;
  open_until: string | null;
  products: RouteStopProductDto[];
}

export interface RouteLegDto {
  /** "origin"(출발 위치) 또는 store_id */
  from: string;
  to: string;
  walk_m: number;
  walk_minutes: number;
  /** walking: TMAP 실제 도보 / estimate: 직선 × 1.3 추정 */
  source: 'walking' | 'estimate';
  /** 지도에 그릴 실제 도보 경로 [[위도, 경도], ...]. null 이면 두 지점을 점선으로 잇는다 */
  path: LatLng[] | null;
}

export interface SkippedProductDto {
  product_id: string;
  name: string;
  priority: Priority;
  reason: string;
}

export interface RouteWarningDto {
  code: string;
  store_id: string;
  product_id?: string | null;
}

export interface RouteDto {
  id: number | null;
  departure_at: string;
  total_minutes: number;
  total_walk_minutes: number;
  total_walk_m: number;
  stops: RouteStopDto[];
  legs: RouteLegDto[];
  path_provider: 'TMAP' | null;
  skipped_products: SkippedProductDto[];
  warnings: RouteWarningDto[];
}

/** 살 수 없는 제품 (ROUTE_PRODUCTS_UNAVAILABLE 의 products) */
export interface UnavailableProduct {
  product_id: string;
  name: string;
  reason: string;
}

/** 백엔드 오류 { code, message, ... }. 네트워크 오류는 code 'network' */
export class RouteApiError extends Error {
  constructor(
    readonly code: string,
    readonly status: number,
    readonly products: UnavailableProduct[] = [],
  ) {
    super(code);
    this.name = 'RouteApiError';
  }
}

export interface PreviewParams {
  origin: LatLng;
  products: RouteRequestProduct[];
  /** 매장·제품 이름 언어. 백엔드가 모르는 값이면 보내지 않는다 */
  locale?: string;
}

const BACKEND_LANGS: Record<string, string> = { ko: 'ko', en: 'en', ja: 'ja', 'zh-CN': 'zh-CN' };

export function previewUrl(locale?: string): string {
  const lang = locale ? BACKEND_LANGS[locale] : undefined;
  return `${API_BASE}/routes/preview${lang ? `?lang=${encodeURIComponent(lang)}` : ''}`;
}

export const routeApi = {
  async preview({ origin, products, locale }: PreviewParams, fetcher: typeof fetch = fetch): Promise<RouteDto> {
    let response: Response;
    try {
      response = await fetcher(previewUrl(locale), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ lat: origin[0], lng: origin[1], products }),
      });
    } catch {
      throw new RouteApiError('network', 0);
    }
    const data = await response.json().catch(() => null);
    if (!response.ok) {
      const code = typeof data?.code === 'string' ? data.code : 'UNKNOWN';
      const unavailable = Array.isArray(data?.products) ? (data.products as UnavailableProduct[]) : [];
      throw new RouteApiError(code, response.status, unavailable);
    }
    return data as RouteDto;
  },
};
