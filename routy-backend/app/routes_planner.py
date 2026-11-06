# 쇼핑 루트 계산 (순수 함수, API 호출 없음). 추정 도보(직선 × 1.3)로 매장 조합·순서를 고른다
# 입장 = 도착 또는 30분 안의 오픈 시각, 출발 = 입장 + 20분

from collections import defaultdict
from dataclasses import dataclass, field
from datetime import datetime, timedelta
from itertools import combinations

from app.config import (
    ROUTE_CANDIDATES_PER_PRODUCT,
    ROUTE_DWELL_MINUTES,
    ROUTE_MAX_CANDIDATES,
    ROUTE_MAX_RADIUS_M,
    ROUTE_MAX_STORES,
    ROUTE_MAX_WAIT_MINUTES,
)
from app.route_walks import estimate_between
from app.stores import SEOUL, WEEKDAYS, _span, distance_m
from app.walking import WalkingRoute

Point = tuple[float, float]

MUST, NICE = "MUST", "NICE"

# 살 수 없는(빠진) 제품의 이유
NO_STORE = "NO_STORE"            # 취급 매장이 아예 없음
TOO_FAR = "TOO_FAR"              # 취급 매장이 3km 밖에만 있음
CLOSED = "CLOSED"                # 휴무일이거나 그날 이미 마감해서 들어갈 수 있는 취급 매장이 없음
NOT_OPEN_YET = "NOT_OPEN_YET"    # 출발 시각엔 아직 안 열었고(30분 넘게 기다려야 함) 그날 나중에 엶 → opens_at
NOT_IN_ROUTE = "NOT_IN_ROUTE"    # 매장 수 제한(5곳) 때문에 루트에 못 넣음 (있으면 사기 제품만)


@dataclass(frozen=True)
class Candidate:
    id: str
    point: Point
    hours: dict
    products: frozenset[str]     # 요청한 제품 중 이 매장이 취급하는 것


@dataclass
class Plan:
    stores: list[Candidate]
    legs: list[WalkingRoute]                 # 추정 도보: 현재 위치 → 매장1, 매장1 → 매장2, ...
    total_minutes: int                       # 추정 도보 + 머무는 시간
    assignments: dict[str, str]              # 제품 → 살 매장 (루트에서 그 제품을 취급하는 첫 매장)
    not_in_route: list[str] = field(default_factory=list)


class PlanError(Exception):
    def __init__(self, code: str, extra: dict | None = None):
        super().__init__(code)
        self.code = code
        self.extra = extra or {}


# 영업시간: 출발 전날부터 이틀 뒤까지의 영업 구간 [(시작, 끝)]. 자정을 넘기는 영업·24시간 영업은 이어 붙인다
def open_windows(hours: dict, around: datetime) -> list[tuple[datetime, datetime]]:
    base = around.astimezone(SEOUL).replace(hour=0, minute=0, second=0, microsecond=0)
    spans = []
    for offset in range(-1, 3):
        day = base + timedelta(days=offset)
        text = (hours or {}).get(WEEKDAYS[day.weekday()])
        if not text:
            continue
        start, end = _span(text)
        if end <= start:
            end += 24 * 60
        spans.append((day + timedelta(minutes=start), day + timedelta(minutes=end)))
    merged: list[tuple[datetime, datetime]] = []
    for start, end in sorted(spans):
        if merged and start <= merged[-1][1]:
            merged[-1] = (merged[-1][0], max(merged[-1][1], end))
        else:
            merged.append((start, end))
    return merged


# 들어가는 시각: 도착했을 때 영업 중이면 도착 시각, 아직 안 열었으면 30분 안의 오픈 시각. 머무는 20분이 마감 전에 끝나야 한다
# 들어갈 수 없으면 None
def entry_time(
    windows: list[tuple[datetime, datetime]], arrive: datetime,
    dwell: int = ROUTE_DWELL_MINUTES, max_wait: int = ROUTE_MAX_WAIT_MINUTES,
) -> datetime | None:
    for start, end in windows:
        enter = max(arrive, start)
        if enter - arrive <= timedelta(minutes=max_wait) and enter + timedelta(minutes=dwell) <= end:
            return enter
    return None


# 같은 날(서울 날짜) 나중에 여는 시각. 없으면 None (휴무일이거나 그날 이미 마감)
# 새벽 영업이 곧 끝나도 그날 아침에 다시 열면 그 시각을 준다 (예: 01:45 → 10:00)
def opens_later_today(windows: list[tuple[datetime, datetime]], at: datetime) -> datetime | None:
    day = at.astimezone(SEOUL).date()
    starts = [start for start, _ in windows if start > at and start.astimezone(SEOUL).date() == day]
    return min(starts) if starts else None


# 1) 제품별 검사 + 후보 매장
# 후보: 바로 들어갈 수 있는 가까운 3곳 + 그날 나중에 여는 가까운 3곳 (다른 매장을 먼저 들르면 열 수 있어서)
# 바로 들어갈 곳이 없는 제품은 opens_at만 넣고 reasons엔 넣지 않는다
def check_products(
    product_ids: list[str], stores: list[Candidate], origin: Point, departure: datetime
) -> tuple[dict[str, list[Candidate]], dict[str, str], dict[str, datetime]]:
    picks: dict[str, list[Candidate]] = {}
    reasons: dict[str, str] = {}
    opens_at: dict[str, datetime] = {}
    windows = {store.id: open_windows(store.hours, departure) for store in stores}
    for product_id in product_ids:
        carrying = [store for store in stores if product_id in store.products]
        if not carrying:
            reasons[product_id] = NO_STORE
            continue
        near = sorted(
            (distance_m(*origin, *store.point), store.id, store)
            for store in carrying
        )
        near = [store for distance, _, store in near if distance <= ROUTE_MAX_RADIUS_M]
        if not near:
            reasons[product_id] = TOO_FAR
            continue
        now_ok, later, later_opens = [], [], []
        for store in near:
            arrive = departure + timedelta(minutes=estimate_between(origin, store.point).minutes)
            if entry_time(windows[store.id], arrive):
                now_ok.append(store)
            elif (opens := opens_later_today(windows[store.id], arrive)) is not None:
                later.append(store)
                later_opens.append(opens)
        if not now_ok and not later:
            reasons[product_id] = CLOSED
            continue
        if not now_ok:
            opens_at[product_id] = min(later_opens)
        picks[product_id] = now_ok[:ROUTE_CANDIDATES_PER_PRODUCT] + later[:ROUTE_CANDIDATES_PER_PRODUCT]
    return picks, reasons, opens_at


# 요청 제품을 2개 이상 파는 매장 (많이 파는 순 → 가까운 순). 한 곳에서 여러 개를 사면 머무는 시간(20분)이 줄어서
# 제품별로 4번째 이하로 가까워도 후보에 넣는다. 반경 밖이거나 그날 들어갈 수 없는 매장은 뺀다
def multi_product_stores(
    stores: list[Candidate], product_ids: list[str], origin: Point, departure: datetime
) -> list[Candidate]:
    wanted = set(product_ids)
    rows = []
    for store in stores:
        count = len(store.products & wanted)
        distance = distance_m(*origin, *store.point)
        if count < 2 or distance > ROUTE_MAX_RADIUS_M:
            continue
        windows = open_windows(store.hours, departure)
        arrive = departure + timedelta(minutes=estimate_between(origin, store.point).minutes)
        if entry_time(windows, arrive) is None and opens_later_today(windows, arrive) is None:
            continue
        rows.append((-count, distance, store.id, store))
    return [row[3] for row in sorted(rows)]


# 후보 매장 (최대 12곳): 제품마다 1순위 → 여러 제품을 파는 매장 → 제품마다 2순위, 3순위, ... 순으로 자리를 받는다
# 제품마다 1순위를 먼저 넣어서 여러 제품 매장이 자리를 다 차지해도 모든 제품에 후보가 남게 한다. 앞에 둔 제품(꼭 사기)부터
def choose_candidates(
    picks: dict[str, list[Candidate]], product_order: list[str], multi: list[Candidate] = ()
) -> list[Candidate]:
    chosen: dict[str, Candidate] = {}

    def add(store: Candidate) -> None:
        if store.id not in chosen and len(chosen) < ROUTE_MAX_CANDIDATES:
            chosen[store.id] = store

    for product_id in product_order:
        if picks.get(product_id):
            add(picks[product_id][0])
    for store in multi:
        add(store)
    depth = max((len(stores) for stores in picks.values()), default=0)
    for rank in range(1, depth):
        for product_id in product_order:
            stores = picks.get(product_id, [])
            if rank < len(stores):
                add(stores[rank])
    return sorted(chosen.values(), key=lambda store: store.id)


# 루트 끝에서 가도 30분 넘게 일찍 도착하면 가장 빠른 오픈 시각, 아니면 None
# → 빠진 제품의 이유가 NOT_OPEN_YET인지 NOT_IN_ROUTE인지 가른다
def too_early_after_route(plan: "Plan", stores: list[Candidate], departure: datetime) -> datetime | None:
    if not plan.stores or not stores:
        return None
    last = plan.stores[-1]
    leave = departure + timedelta(minutes=plan.total_minutes)
    opens = []
    for store in stores:
        arrive = leave + timedelta(minutes=estimate_between(last.point, store.point).minutes)
        windows = open_windows(store.hours, departure)
        if entry_time(windows, arrive) is not None:
            return None             # 시간상 붙일 수 있는데 빠짐 → 매장 수 제한
        later = opens_later_today(windows, arrive)
        if later is not None:
            opens.append(later)
    return min(opens) if opens else None


# 2) 매장 조합 + 순서 (API 0건)
# 고르는 기준: 있으면 사기 제품 수(많을수록) → 총 소요 시간 → 매장 수 → 매장 id 순
def plan_route(
    candidates: list[Candidate], must: list[str], nice: list[str], origin: Point, departure: datetime
) -> Plan:
    stores = sorted(candidates, key=lambda store: store.id)
    count = len(stores)
    bit = {product_id: 1 << index for index, product_id in enumerate(must + nice)}
    must_mask = sum(bit[product_id] for product_id in must)
    nice_mask = sum(bit[product_id] for product_id in nice)
    cover = [sum(bit[p] for p in store.products if p in bit) for store in stores]

    first = [estimate_between(origin, store.point) for store in stores]
    between = [[estimate_between(a.point, b.point) for b in stores] for a in stores]

    # 출발 후 t분에 도착하면 몇 분에 들어갈 수 있는지 미리 표로 만든다 (-1: 못 들어감). 순서 계산은 정수 비교만 하게
    longest = max([leg.minutes for leg in first] + [leg.minutes for row in between for leg in row])
    horizon = ROUTE_MAX_STORES * (longest + ROUTE_DWELL_MINUTES + ROUTE_MAX_WAIT_MINUTES) + 1
    enter_at = []
    for store in stores:
        windows = open_windows(store.hours, departure)
        row = []
        for t in range(horizon):
            enter = entry_time(windows, departure + timedelta(minutes=t))
            row.append(-1 if enter is None else round((enter - departure).total_seconds() / 60))
        enter_at.append(row)

    # 꼭 사기 제품을 모두 사는 조합을 '있으면 사기 제품 수'별로 모은다
    groups: dict[int, list[tuple[int, ...]]] = defaultdict(list)
    for size in range(1, min(ROUTE_MAX_STORES, count) + 1):
        for combo in combinations(range(count), size):
            covered = 0
            for index in combo:
                covered |= cover[index]
            if covered & must_mask == must_mask:
                groups[bin(covered & nice_mask).count("1")].append(combo)
    if not groups:
        raise PlanError("TOO_MANY_STORES", _shortfall(cover, must_mask, must, bit, count))

    for nice_count in sorted(groups, reverse=True):
        best = None      # (총 소요 시간, 매장 수, 매장 id 순서, 방문 순서)
        for combo in groups[nice_count]:
            best = _best_order(combo, stores, first, between, enter_at, horizon, best)
        if best is not None:
            return _build_plan(stores, best[3], first, between, best[0], must, nice)
    raise PlanError("NO_OPEN_ORDER")


# 조합 하나의 방문 순서를 모두 따져(이미 찾은 것보다 길어지면 그만) 더 좋은 순서가 있으면 바꿔 돌려준다
# 기다린 시간도 총 소요 시간에 들어가므로 기다림이 없는 순서가 저절로 앞선다
def _best_order(combo, stores, first, between, enter_at, horizon, best):
    size = len(combo)

    def visit(path: list[int], last: int | None, minutes: int):
        nonlocal best
        if len(path) == size:
            key = (minutes, size, tuple(stores[i].id for i in path), tuple(path))
            if best is None or key < best:
                best = key
            return
        for index in combo:
            if index in path:
                continue
            arrive = minutes + (first[index] if last is None else between[last][index]).minutes
            if arrive >= horizon or enter_at[index][arrive] < 0:
                continue
            leave = enter_at[index][arrive] + ROUTE_DWELL_MINUTES
            if best is not None and leave > best[0]:
                continue
            path.append(index)
            visit(path, index, leave)
            path.pop()

    visit([], None, 0)
    return best


def _build_plan(stores, order, first, between, total, must, nice) -> Plan:
    route = [stores[index] for index in order]
    legs = [first[order[0]]] + [between[a][b] for a, b in zip(order, order[1:])]
    assignments = {}
    for product_id in must + nice:
        for store in route:
            if product_id in store.products:
                assignments[product_id] = store.id
                break
    not_in_route = [product_id for product_id in nice if product_id not in assignments]
    return Plan(route, legs, total, assignments, not_in_route)


# 5곳으로 꼭 사기 제품을 다 못 살 때: 필요한 최소 매장 수와, 5곳으로 가장 많이 샀을 때도 남는 제품
def _shortfall(cover, must_mask, must, bit, count) -> dict:
    required = None
    for size in range(ROUTE_MAX_STORES + 1, count + 1):
        if any(_union(cover, combo) & must_mask == must_mask for combo in combinations(range(count), size)):
            required = size
            break
    best_covered = 0
    for size in range(1, min(ROUTE_MAX_STORES, count) + 1):
        for combo in combinations(range(count), size):
            covered = _union(cover, combo) & must_mask
            if bin(covered).count("1") > bin(best_covered).count("1"):
                best_covered = covered
    left = [product_id for product_id in must if not best_covered & bit[product_id]]
    return {"required_stores": required, "max_stores": ROUTE_MAX_STORES, "product_ids": left}


def _union(cover, combo) -> int:
    covered = 0
    for index in combo:
        covered |= cover[index]
    return covered
