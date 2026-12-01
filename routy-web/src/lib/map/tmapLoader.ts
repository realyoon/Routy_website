/**
 * TMAP 웹 지도 SDK(Web JS v2, 전역 Tmapv2)를 한 번만 불러온다.
 *
 * 키는 NEXT_PUBLIC_TMAP_MAP_KEY: 브라우저에 그대로 보이는 공개 값이다.
 * 백엔드 길찾기용 키(WALKING_API_KEY)와 같은 키를 쓰면 공개된 키로 길찾기 무료 한도를 빼앗길 수 있으니,
 * SK open API 에서 앱을 하나 더 만들어 지도 표시용 키를 따로 쓴다.
 * 키가 없으면 null 을 돌려주고, 화면은 지도 없이 목록만 보여 준다.
 *
 * 로더(apis.openapi.sk.com/tmap/jsv2)는 실제 SDK 스크립트를 document.write 로 끼워 넣는다.
 * 페이지가 다 열린 뒤에 붙인 스크립트의 document.write 는 동작하지 않으므로,
 * 로더가 실행되는 동안만 document.write 를 가로채서 쓰려던 <script src> 를 직접 붙인다.
 */

export const TMAP_MAP_KEY = process.env.NEXT_PUBLIC_TMAP_MAP_KEY ?? '';

/* 이 화면에서 쓰는 만큼만 적은 TMAP 타입 */
export interface TmapLatLng {
  lat(): number;
  lng(): number;
}
export interface TmapLatLngBounds {
  extend(point: TmapLatLng): void;
}
export interface TmapMap {
  /** margin: 픽셀 여백. 숫자 하나 또는 { left, top, right, bottom } (기본 50) */
  fitBounds(
    bounds: TmapLatLngBounds,
    margin?: number | { left?: number; top?: number; right?: number; bottom?: number },
  ): void;
  setCenter(point: TmapLatLng): void;
  setZoom(zoom: number): void;
  resize(width: number | string, height: number | string): void;
  destroy(): void;
}
export interface TmapOverlay {
  setMap(map: TmapMap | null): void;
}
export interface Tmapv2Namespace {
  LatLng: new (lat: number, lng: number) => TmapLatLng;
  LatLngBounds: new () => TmapLatLngBounds;
  Size: new (width: number, height: number) => unknown;
  Map: new (
    container: string,
    options: { center: TmapLatLng; width: string; height: string; zoom: number; zoomControl?: boolean },
  ) => TmapMap;
  Polyline: new (options: {
    path: TmapLatLng[];
    strokeColor: string;
    strokeWeight: number;
    strokeOpacity?: number;
    strokeStyle?: 'solid' | 'dash' | 'dot';
    map?: TmapMap;
  }) => TmapOverlay;
  Marker: new (options: {
    position: TmapLatLng;
    icon?: string;
    iconSize?: unknown;
    title?: string;
    map?: TmapMap;
  }) => TmapOverlay;
}

declare global {
  interface Window {
    Tmapv2?: Tmapv2Namespace;
  }
}

const LOADER_URL = 'https://apis.openapi.sk.com/tmap/jsv2?version=1&appKey=';
const READY_TIMEOUT_MS = 15_000;

let loading: Promise<Tmapv2Namespace> | null = null;

function appendScript(src: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = src;
    script.async = false; // 쓴 순서대로 실행
    script.onload = () => resolve();
    script.onerror = () => reject(new Error(`script failed: ${src}`));
    document.head.appendChild(script);
  });
}

/** document.write 로 들어온 HTML 에서 <script src="..."> 주소만 뽑는다 */
export function scriptSources(html: string): string[] {
  const sources: string[] = [];
  const pattern = /<script[^>]*\bsrc\s*=\s*["']([^"']+)["'][^>]*>/gi;
  for (let match = pattern.exec(html); match; match = pattern.exec(html)) sources.push(match[1]);
  return sources;
}

function waitForTmapv2(): Promise<Tmapv2Namespace> {
  return new Promise((resolve, reject) => {
    const started = Date.now();
    const check = () => {
      if (window.Tmapv2?.Map) resolve(window.Tmapv2);
      else if (Date.now() - started > READY_TIMEOUT_MS) reject(new Error('Tmapv2 not ready'));
      else setTimeout(check, 50);
    };
    check();
  });
}

export function loadTmap(key: string = TMAP_MAP_KEY): Promise<Tmapv2Namespace> | null {
  if (!key || typeof window === 'undefined') return null;
  if (loading) return loading;

  loading = (async () => {
    if (window.Tmapv2?.Map) return window.Tmapv2;

    const written: string[] = [];
    const originalWrite = document.write;
    document.write = (...chunks: string[]) => {
      written.push(...scriptSources(chunks.join('')));
    };
    try {
      await appendScript(`${LOADER_URL}${encodeURIComponent(key)}`);
    } finally {
      document.write = originalWrite;
    }
    for (const src of written) await appendScript(src);
    return waitForTmapv2();
  })().catch((error) => {
    loading = null; // 다음에 다시 시도할 수 있게
    throw error;
  });
  return loading;
}
