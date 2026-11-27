# 쇼핑 루트 테스트: 매장 조합·순서, 살 수 없는 제품, 영업시간, 실제 경로 확인, 저장 규칙(TMAP 약관), 새로고침, 하루 무료 횟수

import itertools
import json
import time
from datetime import date, datetime, timedelta, timezone

import pytest
from sqlalchemy import inspect, select, update

from conftest import DEFAULT_PASSWORD, WEEK, _import, _store, bearer
from app import rate_limit, walking
from app.config import ROUTE_DWELL_MINUTES
from app.database import SessionLocal, engine
from app.models import Product, Route, RouteDailyUsage, Store, StoreProduct, StoreWalk
from app.routers import routes as routes_router
from app.route_walks import estimate_between
from app.routers.routes import purge_expired_route_walks
from app.routes_planner import Candidate, check_products, choose_candidates, plan_route
from app.stores import SEOUL

# 현재 위치: 명동 H&B(S0001)에서 북쪽으로 약 160m (매장 좌표와 겹치지 않게)
ORIGIN = (37.5650, 126.9845)
ALL_DAY = "10:00-22:00"


# ORIGIN에서 동쪽 east_m, 북쪽 north_m 떨어진 좌표
def _at(east_m=0, north_m=0, origin=ORIGIN):
    return round(origin[0] + north_m / 111_320, 6), round(origin[1] + east_m / 88_300, 6)


def _carry(store_id, product_id, **fields):
    return {"store_id": store_id, "product_id": product_id, "verified_at": "2026-10-30", "source": "매장 방문", **fields}


@pytest.fixture
def token(client, signup, login):
    signup()
    return login().json()["access_token"]


# 제품 P0005~P0012 추가 (테스트 카탈로그는 P0001~P0004뿐)
@pytest.fixture
def more_products(catalog):
    with SessionLocal() as db:
        for number in range(5, 13):
            db.add(Product(id=f"P{number:04d}", brand="테스트브랜드", name_ko=f"제품{number}", category="toner"))
        db.commit()


def _create(client, token, products, origin=ORIGIN, **fields):
    items = [
        {"product_id": product, "priority": "MUST"} if isinstance(product, str)
        else {"product_id": product[0], "priority": product[1]}
        for product in products
    ]
    body = {"lat": origin[0], "lng": origin[1], "products": items, **fields}
    return client.post("/routes", json=body, headers=bearer(token))


def _ok(response, status=201):
    assert response.status_code == status, response.json()
    return response.json()


def _stop_ids(route):
    return [stop["store"]["id"] for stop in route["stops"]]


def _minutes(start: str, end: str) -> float:
    return (datetime.fromisoformat(end) - datetime.fromisoformat(start)).total_seconds() / 60


# 정상 루트
def test_two_store_route_times_and_assignment(client, stores, set_now, token):
    route = _ok(_create(client, token, ["P0001", "P0002"]))

    assert _stop_ids(route) == ["S0001", "S0002"]       # 성수(S0003)는 3km 밖
    assert route["notice"] == "STOCK_NOT_GUARANTEED"
    assert [[p["product_id"] for p in stop["products"]] for stop in route["stops"]] == [["P0001"], ["P0002"]]
    assert route["stops"][0]["products"][0]["carry_verified_at"] == "2026-10-29"
    assert route["departure_at"].startswith("2026-11-02T12:00:00")

    # 도착 = 출발 + 도보 / 출발 = 도착 + 20분 / 다음 도착 = 앞 매장 출발 + 도보
    first = estimate_between(ORIGIN, (37.5636, 126.9850))
    second = estimate_between((37.5636, 126.9850), (37.5609, 126.9860))
    assert [(leg["from"], leg["to"], leg["walk_m"], leg["walk_minutes"], leg["source"], leg["confirmed_at"])
            for leg in route["legs"]] == [
        ("origin", "S0001", first.distance_m, first.minutes, "estimate", None),
        ("S0001", "S0002", second.distance_m, second.minutes, "estimate", None),
    ]
    stop1, stop2 = route["stops"]
    assert _minutes(route["departure_at"], stop1["arrive_at"]) == first.minutes
    assert _minutes(stop1["arrive_at"], stop1["leave_at"]) == ROUTE_DWELL_MINUTES
    assert _minutes(stop1["leave_at"], stop2["arrive_at"]) == second.minutes
    assert route["total_minutes"] == first.minutes + second.minutes + 2 * ROUTE_DWELL_MINUTES
    assert route["total_walk_minutes"] == first.minutes + second.minutes
    assert route["total_walk_m"] == first.distance_m + second.distance_m
    assert (stop1["open_until"], stop2["open_until"]) == ("22:00", "02:00")
    assert route["skipped_products"] == [] and route["warnings"] == []
    assert stop1["store"]["name"] == "明洞H&B"           # 가입 언어(ja) 이름


def test_requires_login(client, stores):
    response = client.post("/routes", json={"lat": 37.56, "lng": 126.98, "products": [{"product_id": "P0001"}]})
    assert response.status_code == 401


# 매장 3곳: 순서는 총 소요 시간이 가장 짧은 것
def test_order_is_shortest_total_time(client, catalog, set_now, token):
    points = {"R1": _at(-600, 300), "R2": _at(500, -400), "R3": _at(100, 700)}
    _import(
        [_store(store_id, store_id, *point, ALL_DAY) for store_id, point in points.items()],
        [_carry("R1", "P0001"), _carry("R2", "P0002"), _carry("R3", "P0003")],
    )
    route = _ok(_create(client, token, ["P0001", "P0002", "P0003"]))

    def total(order):
        legs = [estimate_between(ORIGIN, points[order[0]])]
        legs += [estimate_between(points[a], points[b]) for a, b in zip(order, order[1:])]
        return sum(leg.minutes for leg in legs) + len(order) * ROUTE_DWELL_MINUTES

    best = min(itertools.permutations(points), key=lambda order: (total(order), order))
    assert tuple(_stop_ids(route)) == best
    assert route["total_minutes"] == total(best)


# 한 매장에서 다 살 수 있으면 매장 수가 적은(시간이 짧은) 쪽
def test_prefers_one_store_that_carries_everything(client, catalog, set_now, token):
    _import(
        [_store("R1", "가까움1", *_at(100), ALL_DAY), _store("R2", "가까움2", *_at(-100), ALL_DAY),
         _store("R3", "조금 멂", *_at(0, 400), ALL_DAY)],
        [_carry("R1", "P0001"), _carry("R2", "P0002"), _carry("R3", "P0001"), _carry("R3", "P0002")],
    )
    route = _ok(_create(client, token, ["P0001", "P0002"]))
    assert _stop_ids(route) == ["R3"]
    assert [p["product_id"] for p in route["stops"][0]["products"]] == ["P0001", "P0002"]


# 살 수 없는 꼭 사기 제품: 루트를 짜지 않고, 길찾기 API도 부르지 않는다
@pytest.mark.parametrize("products, now, origin, expected", [
    (["P0001", "P0004"], (2026, 11, 2, 12), ORIGIN, [("P0004", "NO_STORE")]),
    (["P0001", "P0002"], (2026, 11, 2, 12), (37.4979, 127.0276), [("P0001", "TOO_FAR"), ("P0002", "TOO_FAR")]),
    (["P0002"], (2026, 11, 8, 12), ORIGIN, [("P0002", "CLOSED")]),               # 일요일 휴무
    (["P0001"], (2026, 11, 2, 21, 50), ORIGIN, [("P0001", "CLOSED")]),           # 22시 마감 직전
])
def test_unavailable_must_product(client, stores, set_now, token, fake_walking, products, now, origin, expected):
    set_now(*now)
    response = _create(client, token, products, origin=origin)
    assert response.status_code == 422
    body = response.json()
    assert body["code"] == "ROUTE_PRODUCTS_UNAVAILABLE"
    assert [(p["product_id"], p["reason"]) for p in body["products"]] == expected
    assert all(p["name"] for p in body["products"])
    assert fake_walking.calls == []
    with SessionLocal() as db:
        assert db.scalar(select(Route)) is None


def test_unavailable_nice_product_is_skipped(client, stores, set_now, token):
    route = _ok(_create(client, token, ["P0001", ("P0004", "NICE"), ("P0002", "NICE")]))
    assert _stop_ids(route) == ["S0001", "S0002"]
    assert [(p["product_id"], p["priority"], p["reason"]) for p in route["skipped_products"]] == [
        ("P0004", "NICE", "NO_STORE"),
    ]


def test_only_nice_products_all_unavailable(client, stores, set_now, token, fake_walking):
    set_now(2026, 11, 8, 12)                            # 일요일: S0001·S0002 휴무
    response = _create(client, token, [("P0001", "NICE"), ("P0004", "NICE")])
    assert response.status_code == 422
    assert response.json()["code"] == "ROUTE_PRODUCTS_UNAVAILABLE"
    assert [(p["product_id"], p["reason"]) for p in response.json()["products"]] == [
        ("P0001", "CLOSED"), ("P0004", "NO_STORE"),
    ]
    assert fake_walking.calls == []


# 꼭 사기 제품 6개가 서로 다른 매장 6곳에만 있음 → 5곳으로 못 덮음
def _six_stores():
    stores = [_store(f"R{n}", f"매장{n}", *_at(150 * n), ALL_DAY) for n in range(1, 7)]
    carries = [_carry(f"R{n}", f"P{n:04d}") for n in range(1, 7)]
    _import(stores, carries)


def test_must_products_need_more_than_five_stores(client, more_products, set_now, token, fake_walking):
    _six_stores()
    response = _create(client, token, [f"P{n:04d}" for n in range(1, 7)])
    assert response.status_code == 422
    body = response.json()
    assert body["code"] == "ROUTE_TOO_MANY_STORES"
    assert (body["required_stores"], body["max_stores"]) == (6, 5)
    assert len(body["products"]) == 1 and body["products"][0]["name"]
    assert fake_walking.calls == []


def test_nice_product_left_out_by_store_limit(client, more_products, set_now, token):
    _six_stores()
    route = _ok(_create(client, token, [f"P{n:04d}" for n in range(1, 6)] + [("P0006", "NICE")]))
    assert sorted(_stop_ids(route)) == ["R1", "R2", "R3", "R4", "R5"]
    assert [(p["product_id"], p["reason"]) for p in route["skipped_products"]] == [("P0006", "NOT_IN_ROUTE")]


# 있으면 사기 제품을 더 많이 사는 루트가 시간이 길어도 먼저
def test_more_nice_products_beats_shorter_time(client, catalog, set_now, token):
    _import(
        [_store("R1", "가까움", *_at(50), ALL_DAY), _store("R2", "멂", *_at(0, 900), ALL_DAY)],
        [_carry("R1", "P0001"), _carry("R2", "P0001"), _carry("R2", "P0002")],
    )
    route = _ok(_create(client, token, ["P0001", ("P0002", "NICE")]))
    assert _stop_ids(route) == ["R2"]
    assert route["skipped_products"] == []


# 영업시간
def test_store_closing_before_dwell_ends_is_not_used(client, catalog, set_now, token):
    _import(
        [_store("R1", "곧 마감", *_at(50), "10:00-12:15"), _store("R2", "멂", *_at(0, 600), ALL_DAY)],
        [_carry("R1", "P0001"), _carry("R2", "P0001")],
    )
    route = _ok(_create(client, token, ["P0001"]))
    assert _stop_ids(route) == ["R2"]


def test_route_after_midnight(client, stores, set_now, token):
    set_now(2026, 11, 3, 1, 0)                          # 화 01:00 → 월요일 10:00-02:00 영업이 이어짐
    route = _ok(_create(client, token, ["P0002"]))
    assert _stop_ids(route) == ["S0002"]
    assert route["stops"][0]["open_until"] == "02:00"

    set_now(2026, 11, 3, 1, 45)                         # 20분 머물면 02:00을 넘음 → 같은 날 10:00에 다시 엶
    body = _create(client, token, ["P0002"]).json()
    assert body["code"] == "ROUTE_PRODUCTS_UNAVAILABLE"
    assert body["products"][0]["reason"] == "NOT_OPEN_YET"
    assert body["products"][0]["opens_at"] == "2026-11-03T10:00:00+09:00"


def test_open_store_order_follows_opening_hours(client, catalog, set_now, token):
    # 가까운 R1은 12:30에 닫으므로 R1을 나중에 가면 마감 → 시간이 더 걸려도 R1부터
    _import(
        [_store("R1", "곧 마감", *_at(0, 300), "10:00-12:30"), _store("R2", "늦게까지", *_at(0, -300), ALL_DAY)],
        [_carry("R1", "P0001"), _carry("R2", "P0002")],
    )
    set_now(2026, 11, 2, 12, 0)
    route = _ok(_create(client, token, ["P0002", "P0001"]))
    assert _stop_ids(route) == ["R1", "R2"]


def test_no_order_fits_opening_hours(client, catalog, set_now, token, fake_walking):
    # 둘 다 12:25에 닫음: 하나에 20분 머물면 다른 곳은 마감
    _import(
        [_store("R1", "A", *_at(0, 200), "10:00-12:25"), _store("R2", "B", *_at(0, -200), "10:00-12:25")],
        [_carry("R1", "P0001"), _carry("R2", "P0002")],
    )
    response = _create(client, token, ["P0001", "P0002"])
    assert response.status_code == 422
    assert response.json()["code"] == "ROUTE_NO_OPEN_ORDER"
    assert fake_walking.calls == []


# 오픈까지 기다리기 (최대 30분)
def _ten_oclock_store(north_m=300):
    _import([_store("R1", "10시 오픈", *_at(0, north_m), "10:00-22:00")], [_carry("R1", "P0001")])
    return estimate_between(ORIGIN, _at(0, north_m)).minutes


def test_waits_for_store_opening(client, catalog, set_now, token):
    walk = _ten_oclock_store()
    set_now(2026, 11, 2, 9, 30)
    route = _ok(_create(client, token, ["P0001"]))
    stop = route["stops"][0]
    assert stop["wait_minutes"] == 30 - walk
    assert stop["enter_at"].startswith("2026-11-02T10:00:00")
    assert stop["leave_at"].startswith("2026-11-02T10:20:00")
    assert _minutes(route["departure_at"], stop["arrive_at"]) == walk
    assert stop["open_until"] == "22:00"
    assert route["total_minutes"] == 30 + ROUTE_DWELL_MINUTES       # 기다린 시간도 들어감
    assert route["warnings"] == []                                  # 기다린 매장에 CLOSES_SOON이 뜨지 않음


def test_early_opening_store_first(client, catalog, set_now, token):
    _import(
        [_store("A", "9시 오픈", *_at(0, 300), "09:00-22:00"), _store("B", "10시 오픈", *_at(0, -300), "10:00-22:00")],
        [_carry("A", "P0001"), _carry("B", "P0002")],
    )
    set_now(2026, 11, 2, 9, 30)
    route = _ok(_create(client, token, ["P0002", "P0001"]))
    assert _stop_ids(route) == ["A", "B"]
    assert route["stops"][0]["wait_minutes"] == 0


def test_not_open_yet_beyond_wait_limit(client, catalog, set_now, token, fake_walking):
    _ten_oclock_store()
    set_now(2026, 11, 2, 7, 0)
    response = _create(client, token, ["P0001"])
    assert response.status_code == 422
    product = response.json()["products"][0]
    assert (product["reason"], product["opens_at"]) == ("NOT_OPEN_YET", "2026-11-02T10:00:00+09:00")
    assert fake_walking.calls == []


def test_nice_only_not_open_yet(client, catalog, set_now, token, fake_walking):
    _ten_oclock_store()
    set_now(2026, 11, 2, 7, 0)
    response = _create(client, token, [("P0001", "NICE")])
    assert response.status_code == 422
    assert response.json()["code"] == "ROUTE_PRODUCTS_UNAVAILABLE"
    assert [(p["product_id"], p["reason"], p.get("opens_at")) for p in response.json()["products"]] == [
        ("P0001", "NOT_OPEN_YET", "2026-11-02T10:00:00+09:00"),
    ]
    assert fake_walking.calls == []


# 이미 걸러진 있으면 사기 제품(NO_STORE)도 원래 이유 그대로 같이 나온다
def test_nice_only_not_open_yet_mixed_with_other_reasons(client, catalog, set_now, token, fake_walking):
    _ten_oclock_store()
    set_now(2026, 11, 2, 7, 0)
    response = _create(client, token, [("P0001", "NICE"), ("P0004", "NICE")])
    assert response.status_code == 422
    assert response.json()["code"] == "ROUTE_PRODUCTS_UNAVAILABLE"
    assert [(p["product_id"], p["reason"], p.get("opens_at")) for p in response.json()["products"]] == [
        ("P0001", "NOT_OPEN_YET", "2026-11-02T10:00:00+09:00"),
        ("P0004", "NO_STORE", None),
    ]
    assert fake_walking.calls == []


def test_closed_for_the_day_is_closed_not_not_open_yet(client, catalog, set_now, token):
    _ten_oclock_store()
    set_now(2026, 11, 2, 22, 30)                        # 그날 이미 마감 (다음 오픈은 내일)
    product = _create(client, token, ["P0001"]).json()["products"][0]
    assert product["reason"] == "CLOSED" and "opens_at" not in product


@pytest.mark.parametrize("extra_wait, ok", [(0, True), (1, False)])
def test_wait_limit_boundary(client, catalog, set_now, token, extra_wait, ok):
    walk = _ten_oclock_store()
    start = datetime(2026, 11, 2, 10, tzinfo=SEOUL) - timedelta(minutes=walk + 30 + extra_wait)
    set_now(2026, 11, 2, start.hour, start.minute)
    response = _create(client, token, ["P0001"])
    if ok:
        assert _ok(response)["stops"][0]["wait_minutes"] == 30
    else:
        assert response.json()["products"][0]["reason"] == "NOT_OPEN_YET"


def test_nice_product_not_open_yet_is_skipped_with_opens_at(client, catalog, set_now, token):
    _import(
        [_store("A", "9시 오픈", *_at(0, 300), "09:00-22:00"), _store("B", "11시 오픈", *_at(0, -300), "11:00-22:00")],
        [_carry("A", "P0001"), _carry("B", "P0002")],
    )
    set_now(2026, 11, 2, 9, 30)
    route = _ok(_create(client, token, ["P0001", ("P0002", "NICE")]))
    assert [(p["product_id"], p["reason"], p["opens_at"]) for p in route["skipped_products"]] == [
        ("P0002", "NOT_OPEN_YET", "2026-11-02T11:00:00+09:00"),
    ]


# 바로 가면 30분 넘게 기다려야 하는 매장도, 다른 매장을 먼저 들르면 30분 안에 들어갈 수 있으면 루트에 넣는다
def test_later_opening_store_reached_after_another_store(client, catalog, set_now, token):
    a, b = _at(0, 300), _at(0, -300)
    _import(
        [_store("A", "9시 오픈", *a, "09:00-22:00"), _store("B", "10시 오픈", *b, "10:00-22:00")],
        [_carry("A", "P0001"), _carry("B", "P0002")],
    )
    set_now(2026, 11, 2, 9, 0)
    first, second = estimate_between(ORIGIN, a).minutes, estimate_between(a, b).minutes
    assert estimate_between(ORIGIN, b).minutes + 30 < 60          # 바로 가면 30분 넘게 기다려야 함
    route = _ok(_create(client, token, ["P0002", "P0001"]))
    assert _stop_ids(route) == ["A", "B"]
    assert route["stops"][1]["wait_minutes"] == 60 - (first + ROUTE_DWELL_MINUTES + second)
    assert route["stops"][1]["enter_at"].startswith("2026-11-02T10:00:00")


# 여러 제품을 한 번에 파는 매장은 제품별로 4번째 이하로 가까워도 후보가 된다 (머무는 시간 20분을 아낌)
def test_store_carrying_many_products_is_candidate_even_if_not_among_nearest_three(client, catalog, set_now, token):
    singles = [(f"E{n}", _at(100 + 50 * n), "P0001") for n in range(3)] + \
              [(f"W{n}", _at(-100 - 50 * n), "P0002") for n in range(3)]
    _import(
        [_store(store_id, store_id, *point, ALL_DAY) for store_id, point, _ in singles]
        + [_store("BIG", "대형 매장", *_at(0, 400), ALL_DAY)],
        [_carry(store_id, product) for store_id, _, product in singles]
        + [_carry("BIG", "P0001"), _carry("BIG", "P0002")],
    )
    route = _ok(_create(client, token, ["P0001", "P0002"]))
    assert _stop_ids(route) == ["BIG"]


# 실제 도보가 추정보다 빨라 오픈보다 30분 넘게 일찍 도착하면: 경고하고, 시간표는 오픈 시각부터 이어 간다
def test_faster_real_walk_waits_until_opening_in_timetable(client, catalog, set_now, token, fake_walking):
    point = _at(0, 2300)
    walk = estimate_between(ORIGIN, point).minutes                # 추정 약 45분, 가짜 실제 도보는 12분
    assert walk - 12 > 30
    _import([_store("R1", "10시 오픈", *point, "10:00-22:00")], [_carry("R1", "P0001")])
    start = datetime(2026, 11, 2, 10, tzinfo=SEOUL) - timedelta(minutes=walk)
    set_now(2026, 11, 2, start.hour, start.minute)

    route = _ok(_create(client, token, ["P0001"]))
    stop = route["stops"][0]
    assert route["legs"][0]["source"] == "walking" and route["legs"][0]["walk_minutes"] == 12
    assert [(w["code"], w["opens_at"]) for w in route["warnings"]] == [("NOT_OPEN_YET", "2026-11-02T10:00:00+09:00")]
    assert stop["enter_at"].startswith("2026-11-02T10:00:00")
    assert stop["leave_at"].startswith("2026-11-02T10:20:00")
    assert stop["wait_minutes"] == walk - 12


# 첫 매장 앞에서 기다리는 만큼 늦춰 나가도 되는 시각
def test_recommended_departure_skips_waiting_at_first_store(client, catalog, set_now, token):
    walk = _ten_oclock_store()
    set_now(2026, 11, 2, 9, 30)
    route = _ok(_create(client, token, ["P0001"]))
    wait = route["stops"][0]["wait_minutes"]
    assert wait == 30 - walk > 0
    assert _minutes(route["departure_at"], route["recommended_departure_at"]) == wait

    set_now(2026, 11, 2, 12, 0)                                      # 기다림이 없으면 출발 시각과 같다
    route = _ok(_create(client, token, ["P0001"]))
    assert route["recommended_departure_at"] == route["departure_at"]


def test_future_departure(client, stores, set_now, token):
    set_now(2026, 11, 8, 12)                            # 일요일 지금은 휴무, 월요일 11시 출발은 가능
    route = _ok(_create(client, token, ["P0002"], departure_at="2026-11-09T11:00:00+09:00"))
    assert route["departure_at"].startswith("2026-11-09T11:00:00")
    assert route["stops"][0]["arrive_at"] > "2026-11-09T11:00"
    # 시간대 없이 보내면 서울 시간
    route = _ok(_create(client, token, ["P0002"], departure_at="2026-11-09T11:00:00"))
    assert route["departure_at"].startswith("2026-11-09T11:00:00+09:00")


@pytest.mark.parametrize("departure", ["2026-11-05T12:01:00+09:00", "2026-11-02T11:00:00+09:00"])
def test_departure_out_of_range(client, stores, set_now, token, departure):
    response = _create(client, token, ["P0001"], departure_at=departure)
    assert response.status_code == 422
    assert response.json()["code"] == "VALIDATION_ERROR"


@pytest.mark.parametrize("products", [[], [f"P{n:04d}" for n in range(1, 12)], ["P0001", "P0001"]])
def test_product_list_rules(client, stores, token, products):
    response = _create(client, token, products)
    assert response.status_code == 422
    assert response.json()["code"] == "VALIDATION_ERROR"


def test_unknown_product(client, stores, token):
    response = _create(client, token, ["P0001", "P9999"])
    assert response.status_code == 404
    assert (response.json()["code"], response.json()["product_ids"]) == ("PRODUCT_NOT_FOUND", ["P9999"])


# 실제 경로 확인
def test_walking_legs_from_api(client, stores, set_now, token, fake_walking):
    route = _ok(_create(client, token, ["P0001", "P0002"]))
    assert [(leg["source"], leg["walk_m"], leg["walk_minutes"]) for leg in route["legs"]] == [("walking", 999, 12)] * 2
    assert all(leg["confirmed_at"] for leg in route["legs"])
    assert len(fake_walking.calls) == 2
    assert route["total_minutes"] == 12 * 2 + 2 * ROUTE_DWELL_MINUTES


def test_api_failure_falls_back_to_estimate(client, stores, set_now, token, fake_walking):
    fake_walking.error = walking.WalkingUnavailable("timeout")
    route = _ok(_create(client, token, ["P0001", "P0002"]))
    assert [leg["source"] for leg in route["legs"]] == ["estimate", "estimate"]


def test_real_walk_longer_than_estimate_warns(client, catalog, set_now, token, fake_walking):
    _import([_store("R1", "곧 마감", *_at(0, 150), "10:00-12:30")], [_carry("R1", "P0001")])
    fake_walking.route = walking.WalkingRoute(distance_m=1500, minutes=15)   # 추정 3분 → 실제 15분
    route = _ok(_create(client, token, ["P0001"]))
    assert _stop_ids(route) == ["R1"]                   # 순서는 다시 짜지 않음
    assert route["warnings"] == [
        {"code": "CLOSES_SOON", "store_id": "R1", "product_id": None, "open_until": "12:30", "opens_at": None},
    ]


# 저장 규칙 (TMAP 약관)
def test_current_location_is_not_stored(client, stores, set_now, token, fake_walking):
    _ok(_create(client, token, ["P0001", "P0002"]))
    columns = {column["name"] for column in inspect(engine).get_columns("routes")}
    assert not columns & {"lat", "lng", "latitude", "longitude", "origin"}
    rounded = walking.rounded_origin(ORIGIN)
    with engine.connect() as conn:
        saved = json.dumps([list(row) for row in conn.exec_driver_sql("SELECT * FROM routes")], default=str)
    for value in (*ORIGIN, *rounded):
        assert str(value) not in saved and f"{value:.4f}" not in saved


def _age_walks(route_id, hours):
    with SessionLocal() as db:
        route = db.get(Route, route_id)
        old = (datetime.now(timezone.utc) - timedelta(hours=hours)).isoformat()
        route.legs = [{**leg, "confirmed_at": old} for leg in route.legs]
        db.commit()


def _saved_legs(route_id):
    with SessionLocal() as db:
        return db.get(Route, route_id).legs


def test_expired_walking_values_become_estimates(client, stores, set_now, token, fake_walking):
    route = _ok(_create(client, token, ["P0001", "P0002"]))
    _age_walks(route["id"], 22)
    assert [leg["source"] for leg in _ok(client.get(f"/routes/{route['id']}", headers=bearer(token)), 200)["legs"]] \
        == ["walking", "walking"]

    _age_walks(route["id"], 24)
    detail = _ok(client.get(f"/routes/{route['id']}", headers=bearer(token)), 200)
    assert [leg["source"] for leg in detail["legs"]] == ["estimate", "estimate"]
    assert [leg["walk_m"] for leg in detail["legs"]] == [leg["est_m"] for leg in _saved_legs(route["id"])]
    assert all((leg["walk_m"], leg["walk_minutes"], leg["confirmed_at"]) == (None, None, None)
               for leg in _saved_legs(route["id"]))
    assert all(leg["est_m"] for leg in _saved_legs(route["id"]))      # 추정값은 남김


def test_startup_purge_clears_every_users_expired_values(client, stores, set_now, token, fake_walking):
    route = _ok(_create(client, token, ["P0001"]))
    _age_walks(route["id"], 24)
    with SessionLocal() as db:
        assert purge_expired_route_walks(db) == 1
        db.commit()
    assert _saved_legs(route["id"])[0]["walk_m"] is None


# 지도용 경로 (legs[].path, path_provider)
S0001, S0002 = (37.5636, 126.985), (37.5609, 126.986)


def _paths(route):
    return [leg["path"] for leg in route["legs"]]


def test_create_response_has_path_for_every_confirmed_leg(client, stores, set_now, token, fake_walking):
    fake_walking.with_path = True
    route = _ok(_create(client, token, ["P0001", "P0002"]))
    first, second = _paths(route)
    rounded = list(walking.rounded_origin(ORIGIN))
    assert first[0] == [round(rounded[0], 5), round(rounded[1], 5)] and first[-1] == list(S0001)
    assert second[0] == list(S0001) and second[-1] == list(S0002)        # from → to 방향
    assert route["path_provider"] == "TMAP"
    assert len(fake_walking.calls) == 2                                  # 경로 때문에 더 부르지 않음


def test_origin_leg_path_is_never_stored(client, stores, set_now, token, fake_walking):
    fake_walking.with_path = True
    route = _ok(_create(client, token, ["P0001", "P0002"]))
    saved = _saved_legs(route["id"])
    assert saved[0]["walk_path"] is None and saved[0]["walk_m"] == 999   # 거리·시간은 저장, 경로는 안 함
    assert saved[1]["walk_path"] == [list(S0001), [round((S0001[0] + S0002[0]) / 2, 5), S0001[1]], list(S0002)]
    rounded = walking.rounded_origin(ORIGIN)
    with engine.connect() as conn:
        dumped = json.dumps([list(row) for row in conn.exec_driver_sql("SELECT * FROM routes")], default=str)
    for value in (*ORIGIN, *rounded, *(round(v, 5) for v in rounded)):
        assert str(value) not in dumped and f"{value:.4f}" not in dumped


def test_reopened_route_has_no_origin_leg_path(client, stores, set_now, token, fake_walking):
    fake_walking.with_path = True
    route = _ok(_create(client, token, ["P0001", "P0002"]))
    detail = _ok(client.get(f"/routes/{route['id']}", headers=bearer(token)), 200)
    assert [leg["source"] for leg in detail["legs"]] == ["walking", "walking"]
    assert detail["legs"][0]["path"] is None
    assert detail["legs"][1]["path"] == route["legs"][1]["path"]
    assert detail["path_provider"] == "TMAP"


def test_refresh_response_has_origin_leg_path(client, stores, set_now, token, fake_walking):
    fake_walking.with_path = True
    route = _ok(_create(client, token, ["P0001", "P0002"]))
    fake_walking.calls.clear()
    moved = _at(0, 300)
    refreshed = _ok(client.post(f"/routes/{route['id']}/refresh", json={"lat": moved[0], "lng": moved[1]},
                                headers=bearer(token)), 200)
    assert len(fake_walking.calls) == 1
    first, second = _paths(refreshed)
    assert first[0] == [round(v, 5) for v in walking.rounded_origin(moved)] and first[-1] == list(S0001)
    assert second == route["legs"][1]["path"]                            # 매장 구간은 DB 캐시
    assert _saved_legs(route["id"])[0]["walk_path"] is None


def test_expired_path_is_removed(client, stores, set_now, token, fake_walking):
    fake_walking.with_path = True
    route = _ok(_create(client, token, ["P0001", "P0002"]))
    _age_walks(route["id"], 24)
    detail = _ok(client.get(f"/routes/{route['id']}", headers=bearer(token)), 200)
    assert [leg["source"] for leg in detail["legs"]] == ["estimate", "estimate"]
    assert _paths(detail) == [None, None] and detail["path_provider"] is None
    assert all(leg["walk_path"] is None for leg in _saved_legs(route["id"]))


def test_old_saved_route_without_walk_path_still_opens(client, stores, set_now, token, fake_walking):
    route = _ok(_create(client, token, ["P0001", "P0002"]))
    with SessionLocal() as db:
        saved = db.get(Route, route["id"])
        saved.legs = [{key: value for key, value in leg.items() if key != "walk_path"} for leg in saved.legs]
        db.commit()
    detail = _ok(client.get(f"/routes/{route['id']}", headers=bearer(token)), 200)
    assert _paths(detail) == [None, None] and detail["path_provider"] is None


@pytest.mark.parametrize("case", ["no_key", "failure", "daily_limit"])
def test_estimated_legs_have_no_path(client, stores, set_now, token, fake_walking, monkeypatch, case):
    fake_walking.with_path = True
    if case == "no_key":
        monkeypatch.setattr(walking, "API_KEY", None)
    elif case == "failure":
        fake_walking.error = walking.WalkingUnavailable("timeout")
    else:
        monkeypatch.setattr(walking.usage, "take_route", lambda: False)
    route = _ok(_create(client, token, ["P0001", "P0002"]))
    assert [leg["source"] for leg in route["legs"]] == ["estimate", "estimate"]
    assert _paths(route) == [None, None] and route["path_provider"] is None


def test_origin_leg_reused_from_store_list_has_no_path(client, stores, set_now, token, fake_walking):
    fake_walking.with_path = True
    client.get("/stores", params={"lat": ORIGIN[0], "lng": ORIGIN[1]})   # 목록이 현재 위치 → 매장 구간을 캐시
    calls = len(fake_walking.calls)
    route = _ok(_create(client, token, ["P0001", "P0002"]))
    assert len(fake_walking.calls) == calls + 1                          # 매장↔매장만 새로 (첫 구간은 목록 캐시)
    assert route["legs"][0]["source"] == "walking" and route["legs"][0]["path"] is None
    assert route["legs"][1]["path"] is not None


def test_keeps_only_latest_ten_routes(client, stores, set_now, token):
    ids = [_ok(_create(client, token, ["P0001"]))["id"] for _ in range(10)]
    set_now(2026, 11, 3, 12)                            # 하루 무료 10번을 다 써서 다음 날 만든다
    newest = _ok(_create(client, token, ["P0001"]))["id"]
    listed = _ok(client.get("/routes", headers=bearer(token)), 200)
    assert [item["id"] for item in listed] == [newest] + ids[:0:-1]
    assert ids[0] not in [item["id"] for item in listed]
    assert listed[0]["stores"] == [{"id": "S0001", "name": "明洞H&B"}]
    assert listed[0]["product_count"] == 1


def test_other_users_route_is_not_found(client, stores, set_now, signup, login, token):
    route = _ok(_create(client, token, ["P0001"]))
    signup(username="other01", email="user2@gmail.com")
    other = bearer(login(username="other01").json()["access_token"])
    path = f"/routes/{route['id']}"
    assert client.get(path, headers=other).json()["code"] == "ROUTE_NOT_FOUND"
    assert client.post(f"{path}/refresh", json={"lat": 37.56, "lng": 126.98}, headers=other).status_code == 404
    assert client.delete(path, headers=other).status_code == 404
    assert client.get("/routes", headers=other).json() == []
    assert client.get("/routes/999", headers=bearer(token)).status_code == 404


def test_delete_route(client, stores, set_now, token):
    route = _ok(_create(client, token, ["P0001"]))
    assert client.delete(f"/routes/{route['id']}", headers=bearer(token)).status_code == 200
    assert client.get(f"/routes/{route['id']}", headers=bearer(token)).status_code == 404


def test_account_deletion_removes_routes(client, stores, set_now, token):
    _ok(_create(client, token, ["P0001"]))
    response = client.request("DELETE", "/users/me", headers=bearer(token), json={"password": DEFAULT_PASSWORD})
    assert response.status_code == 200
    with SessionLocal() as db:
        assert db.scalar(select(Route)) is None
        assert db.scalar(select(RouteDailyUsage)) is None


# 새로고침
def test_refresh_calls_only_origin_leg_when_store_walks_cached(client, stores, set_now, token, fake_walking):
    route = _ok(_create(client, token, ["P0001", "P0002"]))
    assert len(fake_walking.calls) == 2
    fake_walking.calls.clear()

    set_now(2026, 11, 2, 13)
    moved = _at(0, 300)
    refreshed = _ok(client.post(f"/routes/{route['id']}/refresh", json={"lat": moved[0], "lng": moved[1]},
                                headers=bearer(token)), 200)
    assert len(fake_walking.calls) == 1                 # 현재 위치 → 첫 매장만
    assert fake_walking.calls[0][0] == walking.rounded_origin(moved)
    assert refreshed["departure_at"].startswith("2026-11-02T13:00:00")
    assert _stop_ids(refreshed) == _stop_ids(route)     # 순서·배정은 그대로
    assert refreshed["legs"][0]["walk_m"] == 999
    assert refreshed["stops"][0]["arrive_at"].startswith("2026-11-02T13:12")


def test_refresh_warns_closed_store_and_dropped_product(client, stores, set_now, token):
    route = _ok(_create(client, token, ["P0001", "P0002"]))
    with SessionLocal() as db:
        db.execute(update(Store).where(Store.id == "S0002").values(active=False))
        db.execute(update(StoreProduct).where(StoreProduct.store_id == "S0001").values(active=False))
        db.commit()
    refreshed = _ok(client.post(f"/routes/{route['id']}/refresh", json={"lat": ORIGIN[0], "lng": ORIGIN[1]},
                                headers=bearer(token)), 200)
    codes = {(w["code"], w["store_id"], w["product_id"]) for w in refreshed["warnings"]}
    assert codes == {("NO_LONGER_CARRIED", "S0001", "P0001"), ("STORE_CLOSED_PERMANENTLY", "S0002", None)}


def test_refresh_at_closing_time_warns(client, stores, set_now, token):
    route = _ok(_create(client, token, ["P0001"]))
    set_now(2026, 11, 2, 21, 50)
    refreshed = _ok(client.post(f"/routes/{route['id']}/refresh", json={"lat": ORIGIN[0], "lng": ORIGIN[1]},
                                headers=bearer(token)), 200)
    assert [w["code"] for w in refreshed["warnings"]] == ["CLOSES_SOON"]


def test_stale_info_warning(client, catalog, set_now, token):
    _import([_store("R1", "오래됨", *_at(0, 100), ALL_DAY, verified_at="2026-01-01")],
            [_carry("R1", "P0001", verified_at="2026-01-01")])
    route = _ok(_create(client, token, ["P0001"]))
    assert {(w["code"], w["product_id"]) for w in route["warnings"]} == {("STALE_INFO", None), ("STALE_INFO", "P0001")}
    assert route["stops"][0]["products"][0]["carry_is_stale"] is True


# 하루 무료 횟수
def _usage(day="2026-11-02"):
    with SessionLocal() as db:
        row = db.get(RouteDailyUsage, (1, date.fromisoformat(day)))
        return (row.creates, row.refreshes) if row else (0, 0)


def test_daily_create_limit(client, stores, set_now, token):
    for _ in range(2):                                  # 입력값 오류는 세지 않음
        assert _create(client, token, ["P0001"], departure_at="2026-12-01T12:00:00+09:00").status_code == 422
    assert _create(client, token, ["P9999"]).status_code == 404
    assert _usage() == (0, 0)

    set_now(2026, 11, 2, 21, 50)                        # 마감 직전: 살 수 없는 제품 → 422도 센다
    assert _create(client, token, ["P0001"]).json()["code"] == "ROUTE_PRODUCTS_UNAVAILABLE"
    assert _usage() == (1, 0)
    set_now(2026, 11, 2, 12)
    for _ in range(9):
        _ok(_create(client, token, ["P0001"]))
    response = _create(client, token, ["P0001"])
    assert response.status_code == 429
    assert response.json() == {
        "code": "ROUTE_DAILY_LIMIT_REACHED", "message": response.json()["message"],
        "kind": "create", "limit": 10, "resets_at": "2026-11-03T00:00:00+09:00",
    }

    rate_limit.limiter.reset()                          # 메모리 기록을 지워도(서버 재시작) DB에 남아 있음
    walking.usage.reset()
    assert _create(client, token, ["P0001"]).status_code == 429

    set_now(2026, 11, 3, 0, 5)                          # 서울 날짜가 바뀌면 다시 10번 (자정 넘김 영업 S0002)
    _ok(_create(client, token, ["P0002"]))
    assert _usage("2026-11-02") == (10, 0) and _usage("2026-11-03") == (1, 0)


def test_daily_refresh_limit(client, stores, set_now, token):
    route = _ok(_create(client, token, ["P0001"]))
    path, body = f"/routes/{route['id']}/refresh", {"lat": ORIGIN[0], "lng": ORIGIN[1]}
    for _ in range(20):
        _ok(client.post(path, json=body, headers=bearer(token)), 200)
    response = client.post(path, json=body, headers=bearer(token))
    assert response.status_code == 429
    assert (response.json()["code"], response.json()["kind"], response.json()["limit"]) == \
        ("ROUTE_DAILY_LIMIT_REACHED", "refresh", 20)
    assert _usage() == (1, 20)
    assert client.post("/routes/999/refresh", json=body, headers=bearer(token)).status_code == 404


# 같은 입력 → 같은 결과, 계산 시간
def test_same_input_same_route(client, catalog, set_now, token):
    # 똑같이 떨어진 매장 2곳 (시간·매장 수가 같으면 매장 id 순)
    _import(
        [_store("R2", "B", *_at(200), ALL_DAY), _store("R1", "A", *_at(-200), ALL_DAY)],
        [_carry("R1", "P0001"), _carry("R2", "P0001")],
    )
    routes = [_ok(_create(client, token, ["P0001"])) for _ in range(3)]
    assert {tuple(_stop_ids(route)) for route in routes} == {("R1",)}
    strip = lambda route: {key: value for key, value in route.items() if key not in ("id", "created_at")}  # noqa: E731
    assert strip(routes[0]) == strip(routes[1]) == strip(routes[2])


def _hours(text):
    return dict.fromkeys(WEEK, text)


# 후보 12곳 × 최대 5곳 조합 × 순서: 1초 안
@pytest.mark.parametrize("must_count", [0, 3, 5])
def test_planner_speed_with_twelve_candidates(must_count):
    departure = datetime(2026, 11, 2, 11, tzinfo=SEOUL)
    products = [f"P{n:04d}" for n in range(10)]
    stores = [
        Candidate(f"R{n:02d}", _at(250 * (n % 4) - 400, 250 * (n // 4) - 300), _hours(ALL_DAY),
                  frozenset({products[n % 10], products[(n * 3 + 1) % 10]}))
        for n in range(12)
    ]
    must, nice = products[:must_count], products[must_count:]
    started = time.perf_counter()
    picks, reasons, _ = check_products(must + nice, stores, ORIGIN, departure)
    candidates = choose_candidates(picks, must + nice)
    plan = plan_route(candidates, must, nice, ORIGIN, departure)
    elapsed = time.perf_counter() - started
    assert reasons == {}
    assert len(candidates) == 12 and 1 <= len(plan.stores) <= 5
    assert set(must) <= set(plan.assignments)
    assert elapsed < 1.0, elapsed


# TMAP 값을 받은 시각 (23시간 기간 제한의 기준)
def _store_walk_at(hours_ago):
    with SessionLocal() as db:
        moment = datetime.now(timezone.utc) - timedelta(hours=hours_ago)
        db.execute(update(StoreWalk).values(computed_at=moment))
        db.commit()
        return moment


def test_cached_store_leg_keeps_its_original_time(client, stores, set_now, token, fake_walking):
    _ok(_create(client, token, ["P0001", "P0002"]))                 # 매장↔매장 구간을 캐시에 넣음
    computed = _store_walk_at(10)
    walking.cache.reset()
    fake_walking.calls.clear()
    route = _ok(_create(client, token, ["P0001", "P0002"]))
    assert len(fake_walking.calls) == 1                             # 현재 위치 → 첫 매장만 새로 부름
    store_leg = datetime.fromisoformat(route["legs"][1]["confirmed_at"])
    assert abs((store_leg - computed).total_seconds()) < 1          # 지금이 아니라 캐시에 넣은 시각


# 값을 꺼낸 뒤 다른 요청이 같은 구간을 새로 계산해도, 우리가 받은 옛 값에 새 시각이 붙지 않는다
def test_store_leg_time_not_replaced_by_newer_cache(client, stores, set_now, token, fake_walking, monkeypatch):
    from app import route_walks
    _ok(_create(client, token, ["P0001", "P0002"]))
    computed = _store_walk_at(22)
    walking.cache.reset()
    original = route_walks.confirm_route_timed

    def confirm_then_someone_refreshes(*args, **kwargs):
        result = original(*args, **kwargs)
        _store_walk_at(0)                                           # 다른 요청이 방금 새로 계산함
        return result

    monkeypatch.setattr(routes_router, "confirm_route_timed", confirm_then_someone_refreshes)
    route = _ok(_create(client, token, ["P0001", "P0002"]))
    assert abs((datetime.fromisoformat(route["legs"][1]["confirmed_at"]) - computed).total_seconds()) < 1


def test_origin_leg_from_memory_cache_keeps_its_time(client, stores, set_now, token, fake_walking):
    _ok(_create(client, token, ["P0001"]))
    old = datetime.now(timezone.utc) - timedelta(minutes=15)
    for key, (expires, value, _) in list(walking.cache._items.items()):
        walking.cache._items[key] = (expires, value, old)
    fake_walking.calls.clear()
    route = _ok(_create(client, token, ["P0001"]))
    assert fake_walking.calls == []
    assert datetime.fromisoformat(route["legs"][0]["confirmed_at"]) == old


# 예상 못 한 오류는 하루 횟수를 되돌린다 (정상 거절은 그대로 셈)
def test_server_error_refunds_create_quota(client, stores, set_now, token, monkeypatch):
    def broken(*args, **kwargs):
        raise RuntimeError("버그")

    monkeypatch.setattr(routes_router, "check_products", broken)
    response = _create(client, token, ["P0001"])
    assert (response.status_code, response.json()["code"]) == (500, "INTERNAL_ERROR")
    assert _usage() == (0, 0)


def test_server_error_refunds_refresh_quota(client, stores, set_now, token, monkeypatch):
    route = _ok(_create(client, token, ["P0001"]))

    def broken(*args, **kwargs):
        raise RuntimeError("버그")

    monkeypatch.setattr(routes_router, "_confirmed_legs", broken)
    response = client.post(f"/routes/{route['id']}/refresh", json={"lat": ORIGIN[0], "lng": ORIGIN[1]},
                           headers=bearer(token))
    assert response.status_code == 500
    assert _usage() == (1, 0)


# 빠진 '아직 안 연 있으면 사기' 제품의 이유
# 루트 끝에 붙이면 시간상 들어갈 수 있는데 빠졌다 → 매장 수 제한(NOT_IN_ROUTE)
def test_not_open_yet_nice_left_out_by_store_limit_is_not_in_route(client, more_products, set_now, token):
    _import(
        [_store(f"R{n}", f"매장{n}", *_at(150 * n), "09:00-22:00") for n in range(1, 6)]
        + [_store("X", "10시 오픈", *_at(0, 200), "10:00-22:00")],
        [_carry(f"R{n}", f"P{n:04d}") for n in range(1, 6)] + [_carry("X", "P0006")],
    )
    set_now(2026, 11, 2, 9, 0)
    route = _ok(_create(client, token, [f"P{n:04d}" for n in range(1, 6)] + [("P0006", "NICE")]))
    assert len(route["stops"]) == 5
    assert [(p["product_id"], p["reason"], p["opens_at"]) for p in route["skipped_products"]] == [
        ("P0006", "NOT_IN_ROUTE", None),
    ]
