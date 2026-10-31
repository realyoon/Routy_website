# 도보 거리·시간 조회. 지금은 TMAP 보행자 경로 API를 쓴다. 다른 API로 바꾸려면 request_route만 바꾸면 된다.
# 키는 서버 .env(WALKING_API_KEY)에만 둔다. 현재 위치는 약 50m 단위로 반올림해서 API에 보내고,
# 반올림한 좌표만 서버 메모리 캐시에 잠깐(20분) 둔다. DB·로그에는 남기지 않는다.
# 키가 없거나, 호출이 실패하거나(429 포함, 잠시 멈춤), 하루 사용량을 넘으면 None을 돌려주고 화면은 직선거리(추정)를 쓴다.
# TMAP 약관: API로 얻은 데이터는 24시간 넘게 쓰지 않는다 (현재 위치 결과 20분, 매장↔매장 구간 23시간).

import json
import logging
import math
import threading
import time
import urllib.error
import urllib.request
from collections import OrderedDict
from collections.abc import Callable
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass

from sqlalchemy import update
from sqlalchemy.exc import IntegrityError

from app import database
from app.config import (
    WALKING_API_KEY,
    WALKING_CACHE_GRID_M,
    WALKING_CACHE_MAX_ITEMS,
    WALKING_CACHE_SECONDS,
    WALKING_DAILY_LIMIT,
    WALKING_MAX_CONCURRENT,
    WALKING_MAX_PER_REQUEST,
    WALKING_PAUSE_SECONDS,
    WALKING_PUBLIC_SHARE,
    WALKING_ROUTE_SHARE,
    WALKING_TIMEOUT_SECONDS,
)
from app.models import WalkingDailyUsage
from app.stores import now_seoul

logger = logging.getLogger(__name__)

API_KEY = WALKING_API_KEY
TMAP_URL = "https://apis.openapi.sk.com/tmap/routes/pedestrian?version=1&format=json"
# TMAP 오류 응답에 이 글자가 있으면 '하루 사용량 초과'로 본다 (실제 키로 응답 형식 확인 필요)
DAILY_QUOTA_MARKERS = ("QUOTA",)


@dataclass(frozen=True)
class WalkingRoute:
    distance_m: int
    minutes: int


class WalkingUnavailable(Exception):
    pass


# TMAP이 직접 '하루 사용량 초과'라고 알려준 경우. 개발 PC 시험 등으로 우리 카운터가 어긋났을 때를 대비한다
class DailyQuotaExceeded(WalkingUnavailable):
    pass


def _is_daily_quota(error: urllib.error.HTTPError) -> bool:
    try:
        text = (error.read() or b"").decode("utf-8", "replace").upper()
    except Exception:
        return False
    return any(marker in text for marker in DAILY_QUOTA_MARKERS)


# 길찾기 API 한 번 호출. 좌표는 (위도, 경도). 다른 API로 바꿀 때는 이 함수만 바꾼다
def request_route(start: tuple[float, float], end: tuple[float, float]) -> WalkingRoute:
    body = json.dumps({
        "startX": start[1], "startY": start[0], "endX": end[1], "endY": end[0],
        "startName": "start", "endName": "end",
        "reqCoordType": "WGS84GEO", "resCoordType": "WGS84GEO",
    }).encode()
    request = urllib.request.Request(
        TMAP_URL, data=body, method="POST",
        headers={"appKey": API_KEY, "Content-Type": "application/json", "Accept": "application/json"},
    )
    try:
        with urllib.request.urlopen(request, timeout=WALKING_TIMEOUT_SECONDS) as response:
            properties = json.load(response)["features"][0]["properties"]
        seconds = int(properties["totalTime"])
        return WalkingRoute(int(properties["totalDistance"]), max(1, math.ceil(seconds / 60)))
    except urllib.error.HTTPError as error:
        # 응답에 하루 사용량 초과라고 적힌 경우만 하루 차단. 그 밖의 429(초당 호출 제한 등)는 잠시 멈춤
        if error.code == 429 and _is_daily_quota(error):
            raise DailyQuotaExceeded("HTTP 429 하루 사용량 초과") from None
        raise WalkingUnavailable(f"HTTP {error.code}") from None
    except (OSError, ValueError, KeyError, IndexError, TypeError) as error:
        raise WalkingUnavailable(type(error).__name__) from None


# 하루 호출 수(서울 날짜 기준)는 DB(walking_daily_usage)에 센다. 서버를 다시 켜도, 서버를 여러 개 띄워도 한 숫자다
# 몫 나누기 (WALKING_DAILY_LIMIT=900이면): 루트 300, 목록 600 (그중 비로그인은 70%인 420까지)
# 루트는 자기 몫을 다 쓰면 목록 몫을 빌려 쓴다. 목록은 루트 몫을 쓰지 못한다
# 실패 후 쉬는 시간(pause)은 서버마다 메모리에 둔다
class Usage:
    def __init__(self, daily_limit: int):
        self.daily_limit = daily_limit
        self._lock = threading.Lock()
        self.reset()

    def reset(self) -> None:
        self._paused_until = 0.0
        self._row_ready_day = None      # 오늘 날짜 줄을 이 서버가 이미 만들었는지 (DB 쓰기 줄이기)

    @property
    def route_limit(self) -> int:
        return math.floor(self.daily_limit * WALKING_ROUTE_SHARE)

    @property
    def list_limit(self) -> int:
        return self.daily_limit - self.route_limit

    def _list_cap(self, member: bool) -> int:
        return self.list_limit if member else math.floor(self.list_limit * WALKING_PUBLIC_SHARE)

    def _paused(self) -> bool:
        with self._lock:
            return time.monotonic() < self._paused_until

    def today(self) -> WalkingDailyUsage:
        day = now_seoul().date()
        with database.SessionLocal() as db:
            return db.get(WalkingDailyUsage, day) or WalkingDailyUsage(day=day, list_used=0, route_used=0, blocked=False)

    def used_today(self) -> int:
        row = self.today()
        return row.list_used + row.route_used

    def list_available(self, member: bool) -> bool:
        row = self.today()
        return not self._paused() and not row.blocked and row.list_used < self._list_cap(member)

    # 칸(column)이 cap보다 작으면 1 올리고 True. 검사와 증가를 한 문장으로 해서 동시에 불러도 넘지 않는다
    # 오늘 줄은 서버마다 하루 한 번만 확인하므로 보통 호출 1번 = DB 쓰기 1번
    def _increment(self, column, cap: int) -> bool:
        if cap <= 0:
            return False
        day = now_seoul().date()
        with database.SessionLocal() as db:
            if self._row_ready_day != day:
                self._ensure_row(db, day)
            for attempt in range(2):
                updated = db.execute(
                    update(WalkingDailyUsage)
                    .where(WalkingDailyUsage.day == day, column < cap, WalkingDailyUsage.blocked.is_(False))
                    .values({column.key: column + 1})
                ).rowcount
                db.commit()
                if updated == 1:
                    return True
                # 0줄이면 한도·차단 때문이거나, 오늘 줄이 없는 경우(DB를 새로 만든 경우 등). 없으면 만들고 한 번 더
                if attempt == 0 and db.get(WalkingDailyUsage, day) is None:
                    self._ensure_row(db, day)
                    continue
                return False
        return False

    def _ensure_row(self, db, day) -> None:
        if db.get(WalkingDailyUsage, day) is None:
            db.add(WalkingDailyUsage(day=day, list_used=0, route_used=0, blocked=False))
            try:
                db.commit()
            except IntegrityError:      # 다른 요청이 방금 오늘 줄을 만들었음
                db.rollback()
        self._row_ready_day = day

    def take_list(self, member: bool) -> bool:
        return not self._paused() and self._increment(WalkingDailyUsage.list_used, self._list_cap(member))

    def take_route(self) -> bool:
        if self._paused():
            return False
        return (self._increment(WalkingDailyUsage.route_used, self.route_limit)
                or self._increment(WalkingDailyUsage.list_used, self.list_limit))

    # TMAP이 하루 사용량 초과라고 알려주면 오늘은 모든 서버가 직선거리로 넘어간다 (DB에 표시)
    def block_today(self) -> None:
        day = now_seoul().date()
        with database.SessionLocal() as db:
            self._ensure_row(db, day)
            db.execute(update(WalkingDailyUsage).where(WalkingDailyUsage.day == day).values(blocked=True))
            db.commit()

    def pause(self) -> None:
        with self._lock:
            self._paused_until = time.monotonic() + WALKING_PAUSE_SECONDS


usage = Usage(WALKING_DAILY_LIMIT)

# 현재 위치 반올림: 위도 1도 ≈ 111.32km, 서울(북위 37.5도)에서 경도 1도 ≈ 88.3km
LAT_STEP = WALKING_CACHE_GRID_M / 111_320
LNG_STEP = WALKING_CACHE_GRID_M / 88_300


def rounded_origin(origin: tuple[float, float]) -> tuple[float, float]:
    return (round(round(origin[0] / LAT_STEP) * LAT_STEP, 6), round(round(origin[1] / LNG_STEP) * LNG_STEP, 6))


# (반올림한 현재 위치, 매장 좌표) → 도보 결과. 서버 메모리에만 WALKING_CACHE_SECONDS 동안 둔다
class RouteCache:
    def __init__(self):
        self._items: OrderedDict[tuple, tuple[float, WalkingRoute]] = OrderedDict()
        self._lock = threading.Lock()

    def reset(self) -> None:
        with self._lock:
            self._items.clear()

    def get(self, key: tuple) -> WalkingRoute | None:
        with self._lock:
            item = self._items.get(key)
            return item[1] if item and item[0] > time.monotonic() else None

    def put(self, key: tuple, route: WalkingRoute) -> None:
        with self._lock:
            now = time.monotonic()
            self._items[key] = (now + WALKING_CACHE_SECONDS, route)
            self._items.move_to_end(key)
            while self._items and (
                len(self._items) > WALKING_CACHE_MAX_ITEMS or next(iter(self._items.values()))[0] <= now
            ):
                self._items.popitem(last=False)


cache = RouteCache()


# 하루 몫에서 1번을 떼어(take) 부른다. 못 떼면 None
def route_or_none(
    start: tuple[float, float], end: tuple[float, float], take: Callable[[], bool]
) -> WalkingRoute | None:
    if not take():
        return None
    try:
        return request_route(start, end)
    except DailyQuotaExceeded:
        usage.block_today()
        logger.warning("길찾기 API가 하루 사용량 초과를 알려옴: 오늘은 직선거리만 줍니다")
    except WalkingUnavailable as error:
        usage.pause()
        logger.warning("길찾기 API 호출 실패 (%s): %s초 동안 직선거리만 줍니다", error, WALKING_PAUSE_SECONDS)
    except Exception as error:   # 예상 못한 오류도 응답을 막지 않는다 (좌표가 담길 수 있는 메시지는 남기지 않음)
        usage.pause()
        logger.warning("길찾기 API 처리 중 오류 (%s)", type(error).__name__)
    return None


# (출발, 도착) 목록을 동시에 WALKING_MAX_CONCURRENT개씩 부른다
def call_many(pairs: list[tuple[tuple, tuple]], take: Callable[[], bool]) -> list[WalkingRoute | None]:
    if not pairs:
        return []
    with ThreadPoolExecutor(max_workers=min(len(pairs), WALKING_MAX_CONCURRENT)) as pool:
        return list(pool.map(lambda pair: route_or_none(pair[0], pair[1], take), pairs))


# 매장 목록: 현재 위치에서 각 매장까지의 도보 경로 (못 구하면 None). 앞에서부터 WALKING_MAX_PER_REQUEST개만 본다
# 캐시에 있으면 API를 부르지 않는다. 캐시에 없는 매장이 있을 때만 allow()로 요청 제한을 1번 센다
# member: 로그인 사용자 요청이면 True (목록 몫 중 남겨 둔 30%까지 쓸 수 있음)
def walking_routes(
    origin: tuple[float, float],
    destinations: list[tuple[float, float]],
    member: bool = False,
    allow: Callable[[], bool] = lambda: True,
) -> list[WalkingRoute | None]:
    results: list[WalkingRoute | None] = [None] * len(destinations)
    if not API_KEY:
        return results
    start = rounded_origin(origin)
    targets = destinations[:WALKING_MAX_PER_REQUEST]
    misses = []
    for index, destination in enumerate(targets):
        results[index] = cache.get((start, destination))
        if results[index] is None:
            misses.append(index)
    if not misses or not usage.list_available(member) or not allow():
        return results

    routes = call_many([(start, targets[index]) for index in misses], lambda: usage.take_list(member))
    for index, route in zip(misses, routes):
        results[index] = route
        if route is not None:
            cache.put((start, targets[index]), route)
    return results


# 서버가 켜질 때 한 줄: 개발 PC에 키를 넣어 둔 채 잊는 실수를 막는다
def log_startup() -> None:
    if API_KEY:
        logger.warning(
            "길찾기 키 사용 중: 하루 한도 %s (목록 %s / 루트 %s). 개발 PC라면 WALKING_DAILY_LIMIT을 작게 두세요",
            usage.daily_limit, usage.list_limit, usage.route_limit,
        )
    else:
        logger.warning("길찾기 키 없음: 매장 거리는 직선거리만 줍니다")
