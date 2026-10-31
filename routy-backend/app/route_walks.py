# 쇼핑 루트용 도보 거리. (루트 API는 다음 단계에서 이 함수들을 쓴다)
# 1) 매장 조합 고르기: estimate_walk(직선 × 1.3, 시속 4km)로 추정한다. 길찾기 API 0건
# 2) 정해진 순서 확인: confirm_route가 실제 도보 경로를 구한다. 매장 최대 5곳, 구간 최대 6개
#    - 현재 위치·도착지가 들어간 구간: 반올림 좌표로 서버 메모리에 20분 (walking.cache)
#    - 매장↔매장 구간: 사용자와 상관없는 값이라 DB(store_walks)에 23시간 두고 다른 사용자도 같이 쓴다
#    TMAP 약관(얻은 데이터는 24시간 넘게 쓰지 않기) 때문에 23시간이 지난 구간은 쓰지 않고 지운다
# 호출 수는 루트 몫에서 떼고, 다 쓰면 목록 몫을 빌린다 (walking.usage.take_route)

import math
from datetime import datetime, timedelta, timezone

from sqlalchemy import delete, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app import walking
from app.config import ROUTE_MAX_STORES, STORE_WALK_CACHE_HOURS, WALKING_DETOUR_FACTOR, WALKING_SPEED_M_PER_MIN
from app.models import Store, StoreWalk
from app.security import as_utc
from app.stores import distance_m

Point = tuple[float, float]


def estimate_walk(straight_m: int) -> walking.WalkingRoute:
    distance = round(straight_m * WALKING_DETOUR_FACTOR)
    return walking.WalkingRoute(distance, max(1, math.ceil(distance / WALKING_SPEED_M_PER_MIN)))


def estimate_between(start: Point, end: Point) -> walking.WalkingRoute:
    return estimate_walk(distance_m(start[0], start[1], end[0], end[1]))


def _cutoff() -> datetime:
    return datetime.now(timezone.utc) - timedelta(hours=STORE_WALK_CACHE_HOURS)


def purge_expired_store_walks(db: Session) -> int:
    result = db.execute(delete(StoreWalk).where(StoreWalk.computed_at < _cutoff()))
    db.commit()
    return result.rowcount


def _cached_store_walk(walk: StoreWalk | None, first: Store, second: Store) -> walking.WalkingRoute | None:
    if walk is None or as_utc(walk.computed_at) < _cutoff():
        return None
    if (walk.from_latitude, walk.from_longitude, walk.to_latitude, walk.to_longitude) != (
        first.latitude, first.longitude, second.latitude, second.longitude
    ):
        return None                     # 매장이 옮겼으면 다시 부른다
    return walking.WalkingRoute(walk.distance_m, walk.minutes)


def _save_store_walk(db: Session, walk: StoreWalk | None, first: Store, second: Store, route: walking.WalkingRoute):
    walk = walk or StoreWalk(from_store_id=first.id, to_store_id=second.id)
    walk.from_latitude, walk.from_longitude = first.latitude, first.longitude
    walk.to_latitude, walk.to_longitude = second.latitude, second.longitude
    walk.distance_m, walk.minutes = route.distance_m, route.minutes
    walk.computed_at = datetime.now(timezone.utc)
    db.add(walk)


# 정해진 순서의 실제 도보 경로. 구간: 현재 위치 → 매장1 → ... → 매장N (→ 도착지)
# 못 구한 구간(키 없음·실패·사용량)은 None → 화면은 estimate_between으로 "약 ○분"을 보여준다
def confirm_route(
    db: Session, origin: Point, stores: list[Store], end: Point | None = None
) -> list[walking.WalkingRoute | None]:
    if not 1 <= len(stores) <= ROUTE_MAX_STORES:
        raise ValueError(f"매장은 1~{ROUTE_MAX_STORES}곳")
    if len({store.id for store in stores}) != len(stores):
        raise ValueError("같은 매장이 두 번 들어 있음")
    purge_expired_store_walks(db)

    # 구간마다 (출발 좌표, 도착 좌표, 캐시 키). 사용자 위치가 들어간 구간은 반올림 좌표로 메모리 캐시
    segments: list[tuple[Point, Point, tuple]] = []
    start = walking.rounded_origin(origin)
    first_point = (stores[0].latitude, stores[0].longitude)
    segments.append((start, first_point, ("memory", start, first_point)))
    for first, second in zip(stores, stores[1:]):
        low, high = sorted((first, second), key=lambda store: store.id)
        segments.append(((low.latitude, low.longitude), (high.latitude, high.longitude), ("store", low, high)))
    if end is not None:
        last_point, finish = (stores[-1].latitude, stores[-1].longitude), walking.rounded_origin(end)
        segments.append((last_point, finish, ("memory", last_point, finish)))

    results: list[walking.WalkingRoute | None] = [None] * len(segments)
    if not walking.API_KEY:
        return results

    walks: dict[tuple[str, str], StoreWalk] = {}
    misses = []
    for index, (_, _, key) in enumerate(segments):
        if key[0] == "memory":
            results[index] = walking.cache.get(key[1:])
        else:
            low, high = key[1], key[2]
            walk = db.scalar(select(StoreWalk).where(StoreWalk.from_store_id == low.id, StoreWalk.to_store_id == high.id))
            walks[(low.id, high.id)] = walk
            results[index] = _cached_store_walk(walk, low, high)
        if results[index] is None:
            misses.append(index)

    # 같은 구간(캐시 키)은 한 번만 부른다
    unique: dict[tuple, int] = {}
    for index in misses:
        unique.setdefault(segments[index][2], index)
    routes = walking.call_many([segments[index][:2] for index in unique.values()], walking.usage.take_route)
    found = dict(zip(unique, routes))

    for index in misses:
        results[index] = found[segments[index][2]]
    for key, route in found.items():
        if route is None:
            continue
        if key[0] == "memory":
            walking.cache.put(key[1:], route)
        else:
            _save_store_walk(db, walks[(key[1].id, key[2].id)], key[1], key[2], route)

    # 다른 요청이 같은 매장↔매장 구간을 방금 먼저 저장했으면 저장만 건너뛴다 (결과는 이미 구했으니 그대로 돌려줌)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
    return results
