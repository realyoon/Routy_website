/**
 * 카카오맵 JavaScript SDK 를 한 번만 불러온다.
 *
 * 키는 NEXT_PUBLIC_KAKAO_MAP_KEY (카카오 개발자 → 내 애플리케이션 → 앱 키 → JavaScript 키).
 * 공개되는 값이고, 카카오 콘솔의 'JavaScript SDK 도메인'에 등록한 사이트에서만 동작한다.
 * 키가 없으면 null 을 돌려주고, 화면은 지도 없이 목록만 보여 준다.
 */

export const KAKAO_MAP_KEY = process.env.NEXT_PUBLIC_KAKAO_MAP_KEY ?? '';

/* 이 화면에서 쓰는 만큼만 적은 카카오맵 타입 */
export interface KakaoLatLng {
  getLat(): number;
  getLng(): number;
}
export interface KakaoLatLngBounds {
  extend(point: KakaoLatLng): void;
}
export interface KakaoMap {
  setBounds(bounds: KakaoLatLngBounds, paddingTop?: number, paddingRight?: number, paddingBottom?: number, paddingLeft?: number): void;
  relayout(): void;
}
export interface KakaoOverlay {
  setMap(map: KakaoMap | null): void;
}
export interface KakaoMaps {
  load(callback: () => void): void;
  LatLng: new (lat: number, lng: number) => KakaoLatLng;
  LatLngBounds: new () => KakaoLatLngBounds;
  Map: new (container: HTMLElement, options: { center: KakaoLatLng; level: number }) => KakaoMap;
  Polyline: new (options: {
    path: KakaoLatLng[];
    strokeWeight: number;
    strokeColor: string;
    strokeOpacity: number;
    strokeStyle: 'solid' | 'shortdash' | 'dash';
  }) => KakaoOverlay;
  CustomOverlay: new (options: { position: KakaoLatLng; content: HTMLElement | string; yAnchor?: number; zIndex?: number }) => KakaoOverlay;
}

declare global {
  interface Window {
    kakao?: { maps: KakaoMaps };
  }
}

let loading: Promise<KakaoMaps> | null = null;

export function loadKakaoMaps(key: string = KAKAO_MAP_KEY): Promise<KakaoMaps> | null {
  if (!key || typeof window === 'undefined') return null;
  if (loading) return loading;

  loading = new Promise<KakaoMaps>((resolve, reject) => {
    const ready = () => window.kakao!.maps.load(() => resolve(window.kakao!.maps));
    if (window.kakao?.maps) {
      ready();
      return;
    }
    const script = document.createElement('script');
    script.src = `https://dapi.kakao.com/v2/maps/sdk.js?appkey=${encodeURIComponent(key)}&autoload=false`;
    script.async = true;
    script.onload = () => (window.kakao?.maps ? ready() : reject(new Error('kakao sdk missing')));
    script.onerror = () => {
      loading = null; // 다음에 다시 시도할 수 있게
      reject(new Error('kakao sdk failed'));
    };
    document.head.appendChild(script);
  });
  return loading;
}
