'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import type { LatLng, RouteDto } from '@/lib/api/routes';
import { pinIcon } from '@/lib/map/pinIcon';
import { TMAP_MAP_KEY, loadTmap } from '@/lib/map/tmapLoader';
import type { TmapMap, TmapOverlay, Tmapv2Namespace } from '@/lib/map/tmapLoader';
import { boundsPoints, routeLines } from '@/lib/map/routeGeometry';

const PINK = '#FF70B8'; // --glow-primary
const INK = '#252530'; // --glow-ink
const MAP_HEIGHT = 300;
const PIN_SIZE = 30;
const DEFAULT_ZOOM = 16;

type Phase = 'noKey' | 'loading' | 'ready' | 'failed';

/**
 * 쇼핑 루트 지도 (TMAP). 출발점, 방문 순서 번호 핀, 구간 선을 그린다.
 * 실제 도보 경로(TMAP)가 있는 구간은 핑크 실선, 없는 구간은 두 지점을 잇는 점선.
 * 지도 키가 없거나 SDK 를 못 불러오면 지도 대신 안내만 보이고, 아래 목록은 그대로 쓸 수 있다.
 */
export default function RouteMap({ route, origin }: { route: RouteDto | null; origin: LatLng }) {
  const t = useTranslations('app.map');
  // TMAP 지도는 요소 id 로 만든다. useId 의 ':' 는 id 선택자에 걸리므로 뺀다
  const containerId = `routy-tmap-${useId().replace(/:/g, '')}`;
  const mapRef = useRef<{ tmap: Tmapv2Namespace; map: TmapMap } | null>(null);
  const overlaysRef = useRef<TmapOverlay[]>([]);
  const [phase, setPhase] = useState<Phase>(TMAP_MAP_KEY ? 'loading' : 'noKey');

  // SDK 불러오고 지도 만들기 (한 번)
  useEffect(() => {
    const pending = loadTmap();
    if (!pending) return;
    let cancelled = false;
    pending
      .then((tmap) => {
        if (cancelled || !document.getElementById(containerId)) return;
        const map = new tmap.Map(containerId, {
          center: new tmap.LatLng(origin[0], origin[1]),
          width: '100%',
          height: `${MAP_HEIGHT}px`,
          zoom: DEFAULT_ZOOM,
          zoomControl: true,
        });
        mapRef.current = { tmap, map };
        setPhase('ready');
      })
      .catch(() => !cancelled && setPhase('failed'));
    return () => {
      cancelled = true;
      mapRef.current?.map.destroy();
      mapRef.current = null;
    };
    // 지도는 처음 출발점으로 한 번만 만든다. 이후 이동은 아래 effect 가 범위를 맞춘다
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 루트·출발점이 바뀌면 다시 그리기
  useEffect(() => {
    const current = mapRef.current;
    if (phase !== 'ready' || !current) return;
    const { tmap, map } = current;

    overlaysRef.current.forEach((overlay) => overlay.setMap(null));
    const overlays: TmapOverlay[] = [];
    const at = ([lat, lng]: LatLng) => new tmap.LatLng(lat, lng);
    const marker = (position: LatLng, label: string, background: string, color: string, title: string) =>
      new tmap.Marker({
        position: at(position),
        icon: pinIcon(label, background, color, PIN_SIZE),
        iconSize: new tmap.Size(PIN_SIZE, PIN_SIZE),
        title,
        map,
      });

    if (route) {
      for (const line of routeLines(route, origin)) {
        overlays.push(
          new tmap.Polyline({
            path: line.points.map(at),
            strokeColor: line.estimated ? INK : PINK,
            strokeWeight: line.estimated ? 4 : 6,
            strokeOpacity: line.estimated ? 0.55 : 0.9,
            strokeStyle: line.estimated ? 'dash' : 'solid',
            map,
          }),
        );
      }
      for (const stop of route.stops) {
        overlays.push(
          marker([stop.store.latitude, stop.store.longitude], String(stop.order), PINK, INK, stop.store.name),
        );
      }
    }
    overlays.push(marker(origin, t('originPin'), INK, '#FFFFFF', t('originPin')));
    overlaysRef.current = overlays;

    // 루트가 없으면 출발점 하나라 범위를 맞추면 너무 확대된다 → 동네가 보이는 배율로 가운데 둔다
    if (!route) {
      map.setCenter(at(origin));
      map.setZoom(DEFAULT_ZOOM);
      return;
    }
    const bounds = new tmap.LatLngBounds();
    boundsPoints(route, origin).forEach((point) => bounds.extend(at(point)));
    // 핀 그림은 좌표 위쪽으로 그려지므로 위 여백을 더 준다
    // 오른쪽은 확대·축소 버튼 자리. 배율이 정수 단계라 꽉 차게 맞춰지기 쉬워 여백을 넉넉히 둔다
    map.fitBounds(bounds, { left: 56, right: 72, top: 64 + PIN_SIZE, bottom: 56 });
  }, [phase, route, origin, t]);

  return (
    <div
      className="relative w-full shrink-0 overflow-hidden border-b-[1.5px] border-glow-outline bg-glow-surface"
      style={{ height: MAP_HEIGHT }}
    >
      <div id={containerId} className="h-full w-full" aria-label={t('mapLabel')} role="img" />
      {phase !== 'ready' && (
        <div className="absolute inset-0 flex items-center justify-center p-6 text-center text-[13.5px] font-medium leading-[1.6] text-glow-inkMuted">
          {t(`mapState.${phase}`)}
        </div>
      )}
    </div>
  );
}
