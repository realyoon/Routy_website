# 쇼핑 루트용 도보 거리: 조합을 고를 땐 추정(직선 × 1.3), 정해진 순서만 TMAP으로 확인
# 캐시: 현재 위치 구간은 메모리 20분, 매장↔매장은 DB 23시간 (TMAP 24시간 규칙). 지도용 경로(path)도 같이 둔다
# 주의: 요청 세션에 쓰고 commit하지 않은 채 confirm_route를 부르면 SQLite 잠금에 걸린다 (쓰기 전에 부르기)

import math
from datetime import datetime, timedelta, timezone

from sqlalchemy import delete, select
from sqlalchemy.dialects import postgresql, sqlite
from sqlalchemy.orm import Session

from app import database, walking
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


# 23시간이 지난 구간을 지운다 (서버가 켜질 때와 루트를 확인할 때)
def purge_expired_store_walks() -> int:
    with database.SessionLocal() as db:
        deleted = db.execute(delete(StoreWalk).where(StoreWalk.computed_at < _cutoff())).rowcount
        db.commit()
        return deleted


# 쓸 수 있는 캐시면 (도보 결과, 계산 시각)
def _cached_store_walk(
    walk: StoreWalk | None, first: Store, second: Store
) -> tuple[walking.WalkingRoute, datetime] | None:
    if walk is None or as_utc(walk.computed_at) < _cutoff():
        return None
    if (walk.from_latitude, walk.from_longitude, walk.to_latitude, walk.to_longitude) != (
        first.latitude, first.longitude, second.latitude, second.longitude
    ):
        return None                     # 매장이 옮겼으면 다시 부른다
    if walk.path is None:
        return None                     # 경로 칸이 생기기 전에 저장한 줄 → 다시 부른다 (23시간 안에 사라짐)
    path = tuple((lat, lng) for lat, lng in walk.path) or None
    return walking.WalkingRoute(walk.distance_m, walk.minutes, path), as_utc(walk.computed_at)


# 구간 방향을 뒤집는다 (경로 좌표만 거꾸로. 거리·시간은 같다고 본다)
def _reversed(item: tuple[walking.WalkingRoute, datetime] | None) -> tuple[walking.WalkingRoute, datetime] | None:
    if item is None or item[0].path is None:
        return item
    route, fetched_at = item
    return walking.WalkingRoute(route.distance_m, route.minutes, route.path[::-1]), fetched_at


# 다른 요청이 같은 구간을 먼저 저장했어도 에러 없이 덮어쓴다
# (예외·rollback이 없어서 다른 구간 저장이 날아가지 않음). SQLite·PostgreSQL 문법이 같다
def _save_store_walk(db: Session, first: Store, second: Store, route: walking.WalkingRoute) -> None:
    values = {
        "from_latitude": first.latitude, "from_longitude": first.longitude,
        "to_latitude": second.latitude, "to_longitude": second.longitude,
        "distance_m": route.distance_m, "minutes": route.minutes,
        "path": [list(point) for point in route.path or ()],     # 선이 없으면 [] (NULL과 구분: 다시 부르지 않음)
        "computed_at": datetime.now(timezone.utc),
    }
    dialect = postgresql if db.get_bind().dialect.name == "postgresql" else sqlite
    db.execute(
        dialect.insert(StoreWalk)
        .values(from_store_id=first.id, to_store_id=second.id, **values)
        .on_conflict_do_update(index_elements=["from_store_id", "to_store_id"], set_=values)
    )


# 정해진 순서의 실제 도보 경로. 구간: 현재 위치 → 매장1 → ... → 매장N (→ 도착지)
# 못 구한 구간(키 없음·실패·사용량)은 None → 화면은 estimate_between으로 "약 ○분"을 보여준다
def confirm_route(
    db: Session, origin: Point, stores: list[Store], end: Point | None = None
) -> list[walking.WalkingRoute | None]:
    return [item[0] if item else None for item in confirm_route_timed(db, origin, stores, end)]


# confirm_route와 같고, 구간마다 (도보 결과, 그 값을 받은 시각)을 준다. 23시간 제한의 기준 시각
def confirm_route_timed(
    db: Session, origin: Point, stores: list[Store], end: Point | None = None
) -> list[tuple[walking.WalkingRoute, datetime] | None]:
    if not 1 <= len(stores) <= ROUTE_MAX_STORES:
        raise ValueError(f"매장은 1~{ROUTE_MAX_STORES}곳")
    if len({store.id for store in stores}) != len(stores):
        raise ValueError("같은 매장이 두 번 들어 있음")
    purge_expired_store_walks()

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

    results: list[tuple[walking.WalkingRoute, datetime] | None] = [None] * len(segments)
    if not walking.API_KEY:
        return results

    misses = []
    for index, (_, _, key) in enumerate(segments):
        if key[0] == "memory":
            results[index] = walking.cache.get_timed(key[1:])
        else:
            low, high = key[1], key[2]
            walk = db.scalar(select(StoreWalk).where(StoreWalk.from_store_id == low.id, StoreWalk.to_store_id == high.id))
            results[index] = _cached_store_walk(walk, low, high)
        if results[index] is None:
            misses.append(index)

    # 같은 매장은 두 번 들어올 수 없어서 같은 구간도 겹치지 않는다
    routes = walking.call_many([segments[index][:2] for index in misses], walking.usage.take_route)
    fetched_at = datetime.now(timezone.utc)
    with database.SessionLocal() as save_db:
        for index, route in zip(misses, routes):
            if route is None:
                continue
            results[index] = (route, fetched_at)
            key = segments[index][2]
            if key[0] == "memory":
                walking.cache.put(key[1:], route)
            else:
                _save_store_walk(save_db, key[1], key[2], route)
        save_db.commit()

    # 매장↔매장은 id가 작은 쪽 → 큰 쪽으로 부르고 저장한다. 실제로 큰 쪽에서 출발하면 경로를 뒤집는다
    for offset, (first, second) in enumerate(zip(stores, stores[1:]), start=1):
        if first.id > second.id:
            results[offset] = _reversed(results[offset])
    return results
