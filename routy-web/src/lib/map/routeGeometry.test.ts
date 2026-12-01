import { describe, expect, it, vi } from 'vitest';
import type { RouteDto } from '@/lib/api/routes';
import { RouteApiError, previewUrl, routeApi } from '@/lib/api/routes';
import { boundsPoints, clockTime, distanceLabel, routeErrorKey, routeLines } from './routeGeometry';

const store = (id: string, latitude: number, longitude: number) => ({
  id,
  name: id,
  address: '',
  latitude,
  longitude,
  is_open_now: true,
  open_until: '22:00',
});

const route: RouteDto = {
  id: null,
  departure_at: '2026-12-02T12:00:00+09:00',
  total_minutes: 50,
  total_walk_minutes: 10,
  total_walk_m: 700,
  stops: [
    { order: 1, store: store('A', 37.1, 127.1), arrive_at: '', enter_at: '', wait_minutes: 0, leave_at: '', open_until: null, products: [] },
    { order: 2, store: store('B', 37.2, 127.2), arrive_at: '', enter_at: '', wait_minutes: 0, leave_at: '', open_until: null, products: [] },
  ],
  legs: [
    { from: 'origin', to: 'A', walk_m: 300, walk_minutes: 5, source: 'estimate', path: null },
    { from: 'A', to: 'B', walk_m: 400, walk_minutes: 5, source: 'walking', path: [[37.12, 127.12], [37.18, 127.18]] },
  ],
  path_provider: 'TMAP',
  skipped_products: [],
  warnings: [],
};

describe('routeLines', () => {
  it('draws a dashed straight line without a path and a solid line along the path', () => {
    expect(routeLines(route, [37.0, 127.0])).toEqual([
      { points: [[37.0, 127.0], [37.1, 127.1]], estimated: true },
      { points: [[37.1, 127.1], [37.12, 127.12], [37.18, 127.18], [37.2, 127.2]], estimated: false },
    ]);
  });

  it('skips legs that point to an unknown store', () => {
    const broken = { ...route, legs: [{ ...route.legs[0], to: 'ZZZ' }] };
    expect(routeLines(broken, [37, 127])).toEqual([]);
  });

  it('bounds include the origin and every line point', () => {
    expect(boundsPoints(route, [37.0, 127.0])).toHaveLength(1 + 2 + 4);
  });
});

describe('labels', () => {
  it('formats Seoul clock time and distances', () => {
    expect(clockTime('2026-12-02T11:04:00+09:00')).toBe('11:04');
    expect(clockTime('nonsense')).toBe('');
    expect(distanceLabel(850)).toBe('850m');
    expect(distanceLabel(1234)).toBe('1.2km');
  });

  it('maps unknown error codes to unknown', () => {
    expect(routeErrorKey('RATE_LIMITED')).toBe('RATE_LIMITED');
    expect(routeErrorKey('SOMETHING_NEW')).toBe('unknown');
  });
});

describe('routeApi.preview', () => {
  it('posts origin and products without a token and passes the locale', async () => {
    const fetcher = vi.fn().mockResolvedValue(new Response(JSON.stringify(route), { status: 200 }));
    const result = await routeApi.preview(
      { origin: [37.5, 127.0], products: [{ product_id: 'p1', priority: 'MUST' }], locale: 'ko' },
      fetcher,
    );
    expect(result.stops).toHaveLength(2);
    const [url, init] = fetcher.mock.calls[0];
    expect(url).toBe(previewUrl('ko'));
    expect(url).toMatch(/\/routes\/preview\?lang=ko$/);
    expect(new Headers(init.headers).has('Authorization')).toBe(false);
    expect(JSON.parse(init.body)).toEqual({ lat: 37.5, lng: 127.0, products: [{ product_id: 'p1', priority: 'MUST' }] });
  });

  it('throws the backend code with unavailable products', async () => {
    const body = { code: 'ROUTE_PRODUCTS_UNAVAILABLE', products: [{ product_id: 'p1', name: 'P1', reason: 'NO_STORE' }] };
    const fetcher = vi.fn().mockResolvedValue(new Response(JSON.stringify(body), { status: 422 }));
    const error = await routeApi.preview({ origin: [0, 0], products: [] }, fetcher).catch((e) => e);
    expect(error).toBeInstanceOf(RouteApiError);
    expect(error.code).toBe('ROUTE_PRODUCTS_UNAVAILABLE');
    expect(error.products[0].reason).toBe('NO_STORE');
  });

  it('turns a failed fetch into a network error', async () => {
    const fetcher = vi.fn().mockRejectedValue(new TypeError('Failed to fetch'));
    const error = await routeApi.preview({ origin: [0, 0], products: [] }, fetcher).catch((e) => e);
    expect(error.code).toBe('network');
  });
});
