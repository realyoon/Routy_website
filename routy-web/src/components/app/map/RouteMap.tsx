'use client';

import { useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import type { LatLng, RouteDto } from '@/lib/api/routes';
import { KAKAO_MAP_KEY, loadKakaoMaps } from '@/lib/map/kakaoLoader';
import type { KakaoMap, KakaoMaps, KakaoOverlay } from '@/lib/map/kakaoLoader';
import { boundsPoints, routeLines } from '@/lib/map/routeGeometry';

const PINK = 'rgb(255, 112, 184)'; // --glow-primary
const INK = 'rgb(37, 37, 48)'; // --glow-ink

type Phase = 'noKey' | 'loading' | 'ready' | 'failed';

/** 매장 번호 핀 (1, 2, 3 …). 카카오 CustomOverlay 에 DOM 을 그대로 넘긴다 */
function pin(label: string, background: string, color: string): HTMLElement {
  const element = document.createElement('div');
  element.textContent = label;
  element.style.cssText = [
    'display:flex;align-items:center;justify-content:center',
    'min-width:28px;height:28px;padding:0 8px;border-radius:999px',
    `background:${background};color:${color};border:2px solid #fff`,
    'font:800 13px/1 Pretendard,sans-serif;box-shadow:0 2px 6px rgba(0,0,0,.25)',
  ].join(';');
  return element;
}

/**
 * 쇼핑 루트 지도. 출발점, 방문 순서 번호 핀, 구간 선을 그린다.
 * 실제 도보 경로(TMAP)가 있는 구간은 핑크 실선, 없는 구간은 두 지점을 잇는 점선.
 * 카카오맵 키가 없거나 SDK 를 못 불러오면 지도 대신 안내만 보이고, 아래 목록은 그대로 쓸 수 있다.
 */
export default function RouteMap({ route, origin }: { route: RouteDto | null; origin: LatLng }) {
  const t = useTranslations('app.map');
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<{ maps: KakaoMaps; map: KakaoMap } | null>(null);
  const overlaysRef = useRef<KakaoOverlay[]>([]);
  const [phase, setPhase] = useState<Phase>(KAKAO_MAP_KEY ? 'loading' : 'noKey');

  // SDK 불러오고 지도 만들기 (한 번)
  useEffect(() => {
    const pending = loadKakaoMaps();
    if (!pending) return;
    let cancelled = false;
    pending
      .then((maps) => {
        if (cancelled || !containerRef.current) return;
        const map = new maps.Map(containerRef.current, { center: new maps.LatLng(origin[0], origin[1]), level: 4 });
        mapRef.current = { maps, map };
        setPhase('ready');
      })
      .catch(() => !cancelled && setPhase('failed'));
    return () => {
      cancelled = true;
    };
    // 지도는 처음 출발점으로 한 번만 만든다. 이후 이동은 아래 effect 가 범위를 맞춘다
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 루트·출발점이 바뀌면 다시 그리기
  useEffect(() => {
    const current = mapRef.current;
    if (phase !== 'ready' || !current) return;
    const { maps, map } = current;

    overlaysRef.current.forEach((overlay) => overlay.setMap(null));
    const overlays: KakaoOverlay[] = [];
    const at = ([lat, lng]: LatLng) => new maps.LatLng(lat, lng);

    if (route) {
      for (const line of routeLines(route, origin)) {
        overlays.push(
          new maps.Polyline({
            path: line.points.map(at),
            strokeWeight: line.estimated ? 4 : 6,
            strokeColor: line.estimated ? INK : PINK,
            strokeOpacity: line.estimated ? 0.55 : 0.9,
            strokeStyle: line.estimated ? 'shortdash' : 'solid',
          }),
        );
      }
      for (const stop of route.stops) {
        overlays.push(
          new maps.CustomOverlay({
            position: at([stop.store.latitude, stop.store.longitude]),
            content: pin(String(stop.order), PINK, INK),
            yAnchor: 0.5,
            zIndex: 3,
          }),
        );
      }
    }
    overlays.push(
      new maps.CustomOverlay({ position: at(origin), content: pin(t('originPin'), INK, '#fff'), yAnchor: 0.5, zIndex: 4 }),
    );
    overlays.forEach((overlay) => overlay.setMap(map));
    overlaysRef.current = overlays;

    map.relayout();
    const bounds = new maps.LatLngBounds();
    (route ? boundsPoints(route, origin) : [origin]).forEach((point) => bounds.extend(at(point)));
    map.setBounds(bounds, 48, 32, 48, 32);
  }, [phase, route, origin, t]);

  return (
    <div className="relative h-[300px] w-full shrink-0 overflow-hidden border-b-[1.5px] border-glow-outline bg-glow-surface">
      <div ref={containerRef} className="h-full w-full" aria-label={t('mapLabel')} role="img" />
      {phase !== 'ready' && (
        <div className="absolute inset-0 flex items-center justify-center p-6 text-center text-[13.5px] font-medium leading-[1.6] text-glow-inkMuted">
          {t(`mapState.${phase}`)}
        </div>
      )}
      {phase === 'ready' && route?.path_provider === 'TMAP' && (
        <span className="absolute bottom-1.5 right-2 rounded bg-white/85 px-1.5 py-0.5 text-[10.5px] font-semibold text-glow-inkMuted">
          {t('pathCredit')}
        </span>
      )}
    </div>
  );
}
