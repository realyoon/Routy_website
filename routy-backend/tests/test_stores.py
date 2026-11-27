# 매장 가져오기·목록·상세, 제품별 취급 매장, 판매처 링크, 링크 클릭 기록, 엑셀 양식 테스트

import io
import json
import logging
import threading
import time
import sys
import urllib.error
from datetime import datetime, timedelta, timezone
from pathlib import Path

import pytest
from openpyxl import load_workbook
from sqlalchemy import delete, inspect, select

from conftest import BRAND_DOMAIN, CARRIES, STORES, _import, _store, bearer
from app import rate_limit, route_walks, walking
from app.access_log import HideCoordinates
from app.database import SessionLocal, engine
from app.models import LinkClick, Store, StoreProduct, StoreWalk, WalkingDailyUsage
from app.routers import stores as stores_router
from app.store_import import import_stores
from app.stores import SEOUL, international_phone, is_allowed_link, now_seoul

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "scripts"))
import make_store_template  # noqa: E402
from import_products import read_sheet  # noqa: E402

def _ids(response):
    assert response.status_code == 200, response.json()
    return [item["id"] for item in response.json()["items"]]


# 가져오기
def test_import_report(stores):
    assert (stores["stores"], stores["store_products"], stores["links"]) == (3, 3, 2)
    assert stores["errors"] == []
    assert stores["extra_domains"] == [BRAND_DOMAIN]


def test_import_reports_bad_rows(catalog):
    report = _import(
        [
            _store("S0001", "정상", 37.56, 126.98, "10:00-22:00"),
            _store("S0001", "중복 id", 37.56, 126.98, "10:00-22:00"),
            _store("S0002", "http 링크", 37.56, 126.98, "10:00-22:00", map_url="http://map.naver.com/p/1"),
            _store("S0003", "가짜 도메인", 37.56, 126.98, "10:00-22:00",
                   store_page_url="https://oliveyoung.co.kr.evil.com/store"),
            _store("S0004", "영업시간 오류", 37.56, 126.98, "10시-22시"),
            _store("S0005", "좌표 바꿔 씀", 126.98, 37.56, "10:00-22:00"),
            _store("S0006", "없는 상권", 37.56, 126.98, "10:00-22:00", area="busan"),
            {"store_id": "S0007", "name_ko": "필수칸 빠짐"},
        ],
        [
            {"store_id": "S0001", "product_id": "P9999", "verified_at": "2026-10-30", "source": "매장 방문"},
            {"store_id": "S9999", "product_id": "P0001", "verified_at": "2026-10-30", "source": "매장 방문"},
            {"store_id": "S0001", "product_id": "P0001", "verified_at": "10월 30일", "source": "매장 방문"},
        ],
        [
            {"product_id": "P0001", "seller": "coupang", "url": "https://www.oliveyoung.co.kr/a", "verified_at": "2026-10-30"},
            {"product_id": "P0001", "seller": "brand_official", "url": "https://other-brand.com/1", "verified_at": "2026-10-30"},
        ],
        extra_domains=("https://bad", BRAND_DOMAIN),
    )
    assert report["stores"] == 1
    assert report["store_products"] == 0 and report["links"] == 0
    errors = "\n".join(report["errors"])
    for expected in ("매장 5행: S0001 조합이 위에서 이미 나옴", "매장 6행: map_url", "매장 7행: store_page_url",
                     "매장 8행: hours_mon", "매장 9행: 좌표", "매장 10행: area 'busan'", "매장 11행: 빈 필수칸",
                     "매장취급제품 4행: product_id 'P9999'", "매장취급제품 5행: store_id 'S9999'",
                     "매장취급제품 6행: verified_at", "판매처링크 4행: seller 'coupang'", "판매처링크 5행: url",
                     "코드표: 추가 도메인 'https://bad'"):
        assert expected in errors
    assert len(report["errors"]) == 13


def test_import_rejects_future_verified_at(catalog):
    tomorrow = (now_seoul().date() + timedelta(days=1)).isoformat()
    today = now_seoul().date().isoformat()
    report = _import(
        [_store("S0001", "미래", 37.56, 126.98, "10:00-22:00", verified_at=tomorrow),
         _store("S0002", "오늘", 37.56, 126.98, "10:00-22:00", verified_at=today)],
        [{"store_id": "S0002", "product_id": "P0001", "verified_at": tomorrow, "source": "매장 방문"}],
        [{"product_id": "P0001", "seller": "oliveyoung", "url": "https://www.oliveyoung.co.kr/a", "verified_at": tomorrow}],
    )
    assert (report["stores"], report["store_products"], report["links"]) == (1, 0, 0)
    assert len(report["errors"]) == 3
    assert all("미래 날짜" in error for error in report["errors"])


def test_import_twice_overwrites(client, stores):
    _import([_store("S0001", "명동 H&B 리뉴얼", 37.5636, 126.9850, "09:00-21:00")],
            [{"store_id": "S0001", "product_id": "P0001", "verified_at": "2026-11-01", "source": "매장 문의"}])
    body = client.get("/stores/S0001").json()
    assert body["name"] == "명동 H&B 리뉴얼"
    assert body["opening_hours"]["sun"] == "09:00-21:00"
    assert body["links"] == []              # 다시 가져온 줄에 링크가 없으면 지워짐
    assert client.get("/stores").json()["total"] == 3
    carried = client.get("/products/P0001/stores").json()["items"]
    assert {item["id"]: item["carry_source"] for item in carried}["S0001"] == "매장 문의"


def test_closed_store_disappears_but_record_remains(client, stores):
    report = _import([{**STORES[0], "active": "n"}])
    assert report["errors"] == []
    assert _ids(client.get("/stores")) == ["S0002", "S0003"]
    assert _ids(client.get("/products/P0001/stores")) == ["S0003"]
    assert client.get("/stores/S0001").json()["code"] == "STORE_NOT_FOUND"
    response = client.post("/links/click", json={"link_type": "map", "target_id": "S0001"})
    assert response.json()["code"] == "STORE_NOT_FOUND"
    with SessionLocal() as db:
        assert db.get(Store, "S0001").name_ko == "명동 H&B"     # 지우지 않고 남아 있음

    _import([{**STORES[0], "active": "Y"}])                    # 다시 열면 돌아옴
    assert _ids(client.get("/stores")) == ["S0001", "S0002", "S0003"]


def test_stopped_carry_disappears_but_record_remains(client, stores, signup, login):
    signup()
    headers = bearer(login().json()["access_token"])
    client.put("/users/me/notes/P0001", headers=headers, json={"status": "INTERESTED"})
    assert len(client.get("/stores/S0001", headers=headers).json()["my_note_products"]) == 1

    report = _import(carries=[{**CARRIES[0], "active": "N"}])
    assert report["errors"] == []
    assert _ids(client.get("/products/P0001/stores")) == ["S0003"]
    assert _ids(client.get("/stores", params={"product_id": "P0001"})) == ["S0003"]
    body = client.get("/stores/S0001", headers=headers).json()
    assert body["product_count"] == 0
    assert body["my_note_products"] == []
    with SessionLocal() as db:
        assert db.scalar(select(StoreProduct).where(StoreProduct.store_id == "S0001")) is not None


def test_active_must_be_y_or_n(catalog):
    report = _import([_store("S0001", "명동", 37.56, 126.98, "10:00-22:00", active="폐점")],
                     [{**CARRIES[0], "active": "x"}])
    assert report["stores"] == 0 and report["store_products"] == 0
    assert "매장 4행: active는 Y 또는 N" in report["errors"][0]
    assert "매장취급제품 4행" in report["errors"][1] and "active는 Y 또는 N" in report["errors"][1]


# 링크 도메인 검사
@pytest.mark.parametrize("url, allowed", [
    ("https://oliveyoung.co.kr/store", True),
    ("https://www.oliveyoung.co.kr/store/goods?no=1", True),           # 하위 도메인
    ("https://m.oliveyoung.co.kr/m/goods", True),
    ("https://map.naver.com/p/entry/place/1", True),
    ("https://naver.me/abc", True),
    ("https://www.google.com/maps/place/x", True),                     # 경로까지 정한 도메인
    ("https://www.google.com/search?q=x", False),
    ("https://maps.app.goo.gl/abc", True),
    (f"https://shop.{BRAND_DOMAIN}/1", True),                          # 코드표에서 추가한 도메인
    ("http://www.oliveyoung.co.kr/store", False),                      # http
    ("https://oliveyoung.co.kr.evil.com/store", False),                # 비슷하게 생긴 도메인
    ("https://evil-oliveyoung.co.kr/store", False),
    ("https://oliveyoung.co.kr@evil.com/store", False),                # 사용자 정보 속임수
    ("https://oliveyoung.co.kr:8443/store", False),
    ("javascript:alert(1)", False),
    ("https://www.oliveyoung.co.kr/a b", False),
    ("", False),
])
def test_link_domain_rules(url, allowed):
    assert is_allowed_link(url, (BRAND_DOMAIN,)) is allowed


# 매장 목록
def test_list_without_coordinates_and_area_filter(client, stores, set_now):
    assert _ids(client.get("/stores")) == ["S0001", "S0002", "S0003"]
    assert _ids(client.get("/stores", params={"area": "seongsu"})) == ["S0003"]
    assert _ids(client.get("/stores", params={"store_type": "brand"})) == ["S0002"]
    item = client.get("/stores", params={"area": "seongsu"}).json()["items"][0]
    assert item["distance_m"] is None
    assert client.get("/stores").json()["notice"] is None


def test_radius_filter_and_distance_sort(client, stores, set_now):
    near_brand_store = {"lat": 37.5601, "lng": 126.9862}     # S0002 바로 옆
    response = client.get("/stores", params={**near_brand_store, "radius_m": 500})
    assert _ids(response) == ["S0002", "S0001"]
    distances = [item["distance_m"] for item in response.json()["items"]]
    assert distances == sorted(distances) and distances[-1] <= 500

    assert _ids(client.get("/stores", params=near_brand_store)) == ["S0002", "S0001"]          # 기본 1000m
    assert _ids(client.get("/stores", params={**near_brand_store, "radius_m": 3000})) == ["S0002", "S0001"]


@pytest.mark.parametrize("params", [{"lat": 37.56}, {"radius_m": 500}, {"lat": 37.56, "lng": 126.98, "radius_m": 700}])
def test_location_params_must_be_valid(client, stores, params):
    response = client.get("/stores", params=params)
    assert response.status_code == 422
    assert response.json()["code"] == "VALIDATION_ERROR"


# 도보 거리 (실제 길찾기 API 대신 가짜 응답)
NEAR_BRAND_STORE = {"lat": 37.5601, "lng": 126.9862}


def _distances(response):
    return [(item["distance_source"], item["walking_distance_m"], item["walking_minutes"])
            for item in response.json()["items"]]


# NEAR_BRAND_STORE에서 북쪽으로 step × 약 110m (캐시를 피하려고 위치를 바꿀 때)
def _near(step):
    return {"lat": NEAR_BRAND_STORE["lat"] + step * 0.001, "lng": NEAR_BRAND_STORE["lng"]}


def test_walking_distance_added_but_sort_uses_straight_distance(client, stores, fake_walking):
    response = client.get("/stores", params=NEAR_BRAND_STORE)
    assert _ids(response) == ["S0002", "S0001"]                     # 정렬은 직선거리 그대로
    assert _distances(response) == [("walking", 999, 12)] * 2
    assert all(item["distance_m"] < 999 for item in response.json()["items"])
    # 동시에 부르므로 호출 순서는 매번 다르다: 순서 없이 비교
    assert {end for _, end in fake_walking.calls} == {(37.5609, 126.986), (37.5636, 126.9850)}
    start = fake_walking.calls[0][0]
    assert all(call[0] == start for call in fake_walking.calls)
    assert start == walking.rounded_origin((37.5601, 126.9862)) != (37.5601, 126.9862)   # 반올림한 좌표만 보냄
    assert abs(start[0] - 37.5601) * 111_320 <= 25 and abs(start[1] - 126.9862) * 88_300 <= 25


def test_without_api_key_only_straight_distance(client, stores, fake_walking, monkeypatch):
    monkeypatch.setattr(walking, "API_KEY", None)
    assert _distances(client.get("/stores", params=NEAR_BRAND_STORE)) == [("straight", None, None)] * 2
    assert fake_walking.calls == []


def test_no_coordinates_no_distance_and_no_api_call(client, stores, fake_walking):
    assert _distances(client.get("/stores")) == [(None, None, None)] * 3
    assert fake_walking.calls == []


def test_far_store_gets_only_straight_distance(client, stores, fake_walking):
    response = client.get("/stores", params={"lat": 37.55, "lng": 127.03, "radius_m": 3000})
    assert _ids(response) == ["S0003"]
    assert response.json()["items"][0]["distance_m"] > 1500
    assert _distances(response) == [("straight", None, None)]
    assert fake_walking.calls == []


def test_only_top_stores_on_page(client, stores, fake_walking, monkeypatch):
    monkeypatch.setattr(stores_router, "WALKING_MAX_PER_REQUEST", 1)
    assert [row[0] for row in _distances(client.get("/stores", params=NEAR_BRAND_STORE))] == ["walking", "straight"]
    assert len(fake_walking.calls) == 1


def test_api_failure_falls_back_to_straight_and_pauses(client, stores, fake_walking, caplog):
    fake_walking.error = walking.WalkingUnavailable("HTTP 500")
    assert _distances(client.get("/stores", params=NEAR_BRAND_STORE)) == [("straight", None, None)] * 2
    calls = len(fake_walking.calls)

    fake_walking.error = None
    assert _distances(client.get("/stores", params=NEAR_BRAND_STORE)) == [("straight", None, None)] * 2
    assert len(fake_walking.calls) == calls                              # 쉬는 동안은 부르지 않음
    assert "37.56" not in caplog.text and "126.98" not in caplog.text


def test_unexpected_error_does_not_break_list(client, stores, fake_walking):
    fake_walking.error = RuntimeError("37.5601,126.9862")
    response = client.get("/stores", params=NEAR_BRAND_STORE)
    assert _distances(response) == [("straight", None, None)] * 2


def test_429_only_pauses_and_does_not_block_the_whole_day(client, stores, fake_walking, monkeypatch):
    monkeypatch.setattr(walking, "WALKING_PAUSE_SECONDS", 0)
    fake_walking.error = walking.WalkingUnavailable("HTTP 429")
    assert _distances(client.get("/stores", params=NEAR_BRAND_STORE)) == [("straight", None, None)] * 2

    fake_walking.error = None                                   # 쉬는 시간이 끝나면 같은 날에도 다시 부름
    assert _distances(client.get("/stores", params=NEAR_BRAND_STORE)) == [("walking", 999, 12)] * 2


def test_daily_limit_counted_in_db_and_resets_next_seoul_day(client, stores, fake_walking, monkeypatch):
    monkeypatch.setattr(walking, "now_seoul", lambda: datetime(2026, 11, 2, 12, tzinfo=SEOUL))
    monkeypatch.setattr(walking.usage, "daily_limit", 6)        # 루트 2, 목록 4 → 비로그인은 2번까지
    client.get("/stores", params=NEAR_BRAND_STORE)
    assert walking.Usage(900).used_today() == 2                 # 서버를 다시 켜도(새 객체) DB 숫자는 그대로
    assert _distances(client.get("/stores", params=_near(1))) == [("straight", None, None)] * 2
    assert len(fake_walking.calls) == 2

    monkeypatch.setattr(walking, "now_seoul", lambda: datetime(2026, 11, 3, 0, 1, tzinfo=SEOUL))
    assert walking.usage.used_today() == 0
    assert _distances(client.get("/stores", params=_near(1))) == [("walking", 999, 12)] * 2


def test_at_most_three_calls_at_once(fake_walking, monkeypatch):
    lock, state = threading.Lock(), {"now": 0, "max": 0}

    def slow(start, end):
        with lock:
            state["now"] += 1
            state["max"] = max(state["max"], state["now"])
        time.sleep(0.05)
        with lock:
            state["now"] -= 1
        return walking.WalkingRoute(100, 2)

    monkeypatch.setattr(walking, "request_route", slow)
    destinations = [(37.56 + index * 0.001, 126.98) for index in range(10)]
    routes = walking.walking_routes((37.56, 126.98), destinations)
    assert all(route is not None for route in routes)
    assert state["max"] == 3


# 도보 시간: S0002(직선으로 더 가까움) 9분, S0001 6분
def test_walked_stores_sorted_by_walking_minutes(client, stores, fake_walking, monkeypatch):
    minutes = {(37.5609, 126.986): 9, (37.5636, 126.985): 6}
    monkeypatch.setattr(walking, "request_route", lambda start, end: walking.WalkingRoute(minutes[end] * 80, minutes[end]))
    response = client.get("/stores", params=NEAR_BRAND_STORE)
    assert _ids(response) == ["S0001", "S0002"]
    assert [item["walking_minutes"] for item in response.json()["items"]] == [6, 9]

    monkeypatch.setattr(walking, "API_KEY", None)               # 도보 값이 없으면 직선거리 순 그대로
    assert _ids(client.get("/stores", params=_near(2))) == ["S0002", "S0001"]


# 같은 자리에서 다시 부르지 않기 (캐시)
def test_same_place_uses_cache(client, stores, fake_walking, monkeypatch):
    monkeypatch.setattr(rate_limit, "WALKING_IP_RATE_LIMIT", (1, 600))
    assert _distances(client.get("/stores", params=NEAR_BRAND_STORE)) == [("walking", 999, 12)] * 2
    nearby = {"lat": NEAR_BRAND_STORE["lat"] + 0.0001, "lng": NEAR_BRAND_STORE["lng"]}     # 약 11m 옆
    for params in (NEAR_BRAND_STORE, nearby, NEAR_BRAND_STORE):
        assert _distances(client.get("/stores", params=params)) == [("walking", 999, 12)] * 2
    assert len(fake_walking.calls) == 2                 # 캐시는 API 사용량도 IP 제한 횟수도 쓰지 않음
    cell = walking.rounded_origin((NEAR_BRAND_STORE["lat"], NEAR_BRAND_STORE["lng"]))
    assert {key[0] for key in walking.cache._items} == {cell}     # 반올림한 좌표만 메모리에 둠


def test_cache_expires(client, stores, fake_walking, monkeypatch):
    monkeypatch.setattr(walking, "WALKING_CACHE_SECONDS", 0)
    client.get("/stores", params=NEAR_BRAND_STORE)
    client.get("/stores", params=NEAR_BRAND_STORE)
    assert len(fake_walking.calls) == 4


# 도보 계산 제한: 넘어도 에러 없이 직선거리
@pytest.mark.parametrize("limit_name", ["WALKING_IP_RATE_LIMIT", "WALKING_IP_DAILY_RATE_LIMIT"])
def test_walking_limited_per_ip_without_error(client, stores, fake_walking, monkeypatch, use_ip, limit_name):
    monkeypatch.setattr(rate_limit, limit_name, (2, 600))
    use_ip("1.1.1.1")
    for step in (1, 2):
        assert _distances(client.get("/stores", params=_near(step)))[0][0] == "walking"
    response = client.get("/stores", params=_near(3))
    assert response.status_code == 200
    assert _distances(response) == [("straight", None, None)] * 2
    assert len(fake_walking.calls) == 4

    use_ip("2.2.2.2")
    assert _distances(client.get("/stores", params=_near(3)))[0][0] == "walking"


def test_logged_in_user_limited_per_account_not_per_ip(client, stores, fake_walking, monkeypatch, signup, login):
    signup()
    headers = bearer(login().json()["access_token"])
    monkeypatch.setattr(rate_limit, "WALKING_IP_RATE_LIMIT", (1, 600))
    monkeypatch.setattr(rate_limit, "WALKING_USER_DAILY_RATE_LIMIT", (2, 600))
    for step in (1, 2):                                   # IP 제한(1번)과 상관없이 계정당 2번
        assert _distances(client.get("/stores", params=_near(step), headers=headers))[0][0] == "walking"
    assert _distances(client.get("/stores", params=_near(3), headers=headers)) == [("straight", None, None)] * 2


def test_last_30_percent_is_kept_for_logged_in_users(client, stores, fake_walking, monkeypatch, signup, login):
    monkeypatch.setattr(walking.usage, "daily_limit", 15)          # 루트 5, 목록 10 → 비로그인은 7번까지
    for step in range(1, 4):
        client.get("/stores", params=_near(step))                  # 2번씩 6번
    sources = [row[0] for row in _distances(client.get("/stores", params=_near(4)))]
    assert sorted(sources) == ["straight", "walking"]              # 7번째까지만
    assert _distances(client.get("/stores", params=_near(5))) == [("straight", None, None)] * 2
    assert len(fake_walking.calls) == 7

    signup()
    headers = bearer(login().json()["access_token"])
    assert _distances(client.get("/stores", params=_near(5), headers=headers)) == [("walking", 999, 12)] * 2
    assert len(fake_walking.calls) == 9


# 하루 몫 나누기: 루트는 목록 몫을 빌려 쓰고, 목록은 루트 몫을 못 쓴다
def test_route_borrows_list_share_but_list_cannot_use_route_share(monkeypatch):
    monkeypatch.setattr(walking.usage, "daily_limit", 3)       # 루트 1, 목록 2 (비로그인 1)
    assert (walking.usage.route_limit, walking.usage.list_limit) == (1, 2)
    assert [walking.usage.take_list(member=True) for _ in range(3)] == [True, True, False]   # 루트 몫 1은 남아 있음
    assert walking.usage.take_route() is True                   # 자기 몫
    assert walking.usage.take_route() is False                  # 목록 몫도 다 씀


def test_route_borrows_when_own_share_is_used_up(monkeypatch):
    monkeypatch.setattr(walking.usage, "daily_limit", 3)
    assert [walking.usage.take_route() for _ in range(4)] == [True, True, True, False]
    row = walking.usage.today()
    assert (row.route_used, row.list_used) == (1, 2)
    assert walking.usage.take_list(member=True) is False


def test_tmap_daily_quota_blocks_the_day_for_every_server(client, stores, fake_walking, monkeypatch):
    monkeypatch.setattr(walking, "now_seoul", lambda: datetime(2026, 11, 2, 12, tzinfo=SEOUL))
    monkeypatch.setattr(walking, "WALKING_PAUSE_SECONDS", 0)
    fake_walking.error = walking.DailyQuotaExceeded("HTTP 429 하루 사용량 초과")
    client.get("/stores", params=NEAR_BRAND_STORE)

    fake_walking.error = None
    calls = len(fake_walking.calls)
    assert _distances(client.get("/stores", params=NEAR_BRAND_STORE)) == [("straight", None, None)] * 2
    assert walking.Usage(900).today().blocked is True           # DB에 표시돼서 다른 서버도 앎
    assert walking.usage.take_route() is False
    assert len(fake_walking.calls) == calls

    monkeypatch.setattr(walking, "now_seoul", lambda: datetime(2026, 11, 3, 0, 1, tzinfo=SEOUL))
    assert _distances(client.get("/stores", params=NEAR_BRAND_STORE)) == [("walking", 999, 12)] * 2


def test_startup_log_tells_whether_key_is_used(monkeypatch, caplog):
    with caplog.at_level(logging.WARNING, logger="app.walking"):
        walking.log_startup()
        monkeypatch.setattr(walking, "API_KEY", "real-key")
        walking.log_startup()
    assert "길찾기 키 없음" in caplog.text
    assert "길찾기 키 사용 중: 하루 한도 900 (목록 600 / 루트 300)" in caplog.text
    assert "real-key" not in caplog.text


# 쇼핑 루트용 도보 거리
def _confirm(store_ids, end=None):
    with SessionLocal() as db:
        return route_walks.confirm_route(db, (37.5601, 126.9862), [db.get(Store, i) for i in store_ids], end)


def _store_walk_rows():
    with SessionLocal() as db:
        return [(walk.from_store_id, walk.to_store_id) for walk in db.scalars(select(StoreWalk))]


def test_estimated_walk_uses_detour_factor():
    assert route_walks.estimate_walk(1000) == walking.WalkingRoute(1300, 20)   # 1300m ÷ 67m/분
    assert route_walks.estimate_walk(0).minutes == 1


def test_confirm_route_without_key_returns_none_for_every_segment(stores):
    assert _confirm(["S0001", "S0002"], end=(37.56, 126.98)) == [None, None, None]
    assert _store_walk_rows() == []


def test_confirm_route_calls_only_missing_segments(stores, fake_walking):
    assert _confirm(["S0001", "S0002"], end=(37.5650, 126.9800)) == [walking.WalkingRoute(999, 12)] * 3
    assert len(fake_walking.calls) == 3
    starts = {start for start, _ in fake_walking.calls}                  # 동시에 불러서 순서는 정해져 있지 않음
    assert walking.rounded_origin((37.5601, 126.9862)) in starts and (37.5601, 126.9862) not in starts   # 현재 위치는 반올림
    assert _store_walk_rows() == [("S0001", "S0002")]                    # 매장↔매장 구간만 DB에
    assert walking.usage.today().route_used == 3

    walking.cache.reset()                                                 # 서버를 다시 켜도 DB 구간은 남음
    _confirm(["S0002", "S0001"])                                          # 반대 방향도 같은 구간
    assert len(fake_walking.calls) == 4                                   # 현재 위치 → 첫 매장 1건만


def test_store_walk_expires_after_23_hours(stores, fake_walking):
    _confirm(["S0001", "S0002"])
    with SessionLocal() as db:
        walk = db.scalar(select(StoreWalk))
        walk.computed_at = datetime.now(timezone.utc) - timedelta(hours=23, minutes=1)
        db.commit()
    assert route_walks.purge_expired_store_walks() == 1                   # 지난 줄은 지움
    assert _store_walk_rows() == []

    walking.cache.reset()
    _confirm(["S0001", "S0002"])
    assert len(fake_walking.calls) == 4                                   # 다시 부름


def test_store_walk_called_again_when_store_moves(stores, fake_walking):
    _confirm(["S0001", "S0002"])
    _import([{**STORES[1], "latitude": 37.5612}])
    _confirm(["S0001", "S0002"])
    assert len(fake_walking.calls) == 3                                   # 현재 위치 구간은 캐시, 매장 구간만 다시


# 지도용 경로 좌표 (TMAP 응답의 LineString)
def _tmap_response(*features, distance=820, seconds=600):
    first = {"type": "Feature", "geometry": {"type": "Point", "coordinates": [126.985, 37.5636]},
             "properties": {"totalDistance": distance, "totalTime": seconds}}
    return {"type": "FeatureCollection", "features": [first, *features]}


def _line(*points):
    return {"type": "Feature", "geometry": {"type": "LineString", "coordinates": [list(p) for p in points]},
            "properties": {}}


def _dot(lng, lat):
    return {"type": "Feature", "geometry": {"type": "Point", "coordinates": [lng, lat]}, "properties": {}}


def test_parse_route_joins_lines_in_order_as_lat_lng():
    data = _tmap_response(
        _line((126.98500001, 37.56360004), (126.985123456, 37.563749)),
        _dot(126.985123456, 37.563749),
        _line((126.98512, 37.56375), (126.9855, 37.564)),          # 앞 선의 끝과 같은 점 → 한 번만
    )
    route = walking.parse_route(data)
    assert (route.distance_m, route.minutes) == (820, 10)
    assert route.path == ((37.5636, 126.985), (37.56375, 126.98512), (37.564, 126.9855))   # [위도, 경도], 5자리


def test_parse_route_without_line_keeps_distance_and_time():
    route = walking.parse_route(_tmap_response(_dot(126.9855, 37.564), seconds=61))
    assert route == walking.WalkingRoute(820, 2, None)


@pytest.mark.parametrize("geometry", [
    {"type": "LineString", "coordinates": [[126.98, "x"], [126.99, 37.56]]},
    {"type": "LineString", "coordinates": [[126.98]]},
    {"type": "LineString"},
    {"type": "LineString", "coordinates": [[200.0, 37.56], [126.99, 37.56]]},
    {"type": "LineString", "coordinates": [[126.98, 37.56]]},                # 점 1개는 선이 아님
])
def test_broken_line_gives_no_path_but_route_is_fine(geometry):
    route = walking.parse_route(_tmap_response({"type": "Feature", "geometry": geometry, "properties": {}}))
    assert (route.distance_m, route.minutes, route.path) == (820, 10, None)


def test_long_path_is_thinned_keeping_first_and_last():
    points = [(126.98 + n * 0.00001, 37.56 + n * 0.00001) for n in range(1000)]
    path = walking.parse_route(_tmap_response(_line(*points))).path
    assert len(path) == walking.ROUTE_PATH_MAX_POINTS == 300
    assert path[0] == (37.56, 126.98) and path[-1] == (round(37.56 + 999e-5, 5), round(126.98 + 999e-5, 5))
    assert list(path) == sorted(path)                                       # 순서 유지


def test_request_route_reads_path_from_tmap_response(monkeypatch):
    body = json.dumps(_tmap_response(_line((126.985, 37.5636), (126.986, 37.5609)))).encode()

    class Response(io.BytesIO):
        def __enter__(self):
            return self

        def __exit__(self, *args):
            return False

    monkeypatch.setattr(walking.urllib.request, "urlopen", lambda request, timeout: Response(body))
    route = walking.request_route((37.5636, 126.985), (37.5609, 126.986))
    assert route == walking.WalkingRoute(820, 10, ((37.5636, 126.985), (37.5609, 126.986)))


def test_store_list_has_no_path(client, stores, fake_walking):
    fake_walking.with_path = True
    response = client.get("/stores", params=NEAR_BRAND_STORE)
    assert _distances(response) == [("walking", 999, 12)] * 2
    assert all("path" not in item for item in response.json()["items"])
    assert all(value.path is None for _, value, _ in walking.cache._items.values())   # 목록 캐시엔 경로를 두지 않음


def _saved_path():
    with SessionLocal() as db:
        return db.scalar(select(StoreWalk)).path


def test_store_walk_path_reversed_for_opposite_direction(stores, fake_walking):
    fake_walking.with_path = True
    s1, s2 = (37.5636, 126.985), (37.5609, 126.986)
    forward = _confirm(["S0001", "S0002"])[1].path
    assert forward[0] == s1 and forward[-1] == s2
    assert _saved_path() == [list(point) for point in forward]           # id 작은 쪽 → 큰 쪽으로 저장

    calls = len(fake_walking.calls)
    backward = _confirm(["S0002", "S0001"])[1].path
    assert backward == forward[::-1]                                     # 반대로 쓰면 뒤집어서
    assert len(fake_walking.calls) == calls + 1                          # 매장 구간은 캐시 (현재 위치 구간만 새로)


def test_store_walk_without_line_is_cached_as_empty(stores, fake_walking):
    _confirm(["S0001", "S0002"])                                         # 가짜 응답에 선이 없음
    assert _saved_path() == []
    walking.cache.reset()
    assert _confirm(["S0002", "S0001"])[1] == walking.WalkingRoute(999, 12, None)
    assert len(fake_walking.calls) == 3                                  # 선이 없어도 다시 부르지 않음


def test_old_store_walk_row_without_path_is_called_again(stores, fake_walking):
    _confirm(["S0001", "S0002"])
    with SessionLocal() as db:
        db.scalar(select(StoreWalk)).path = None                        # 경로 칸이 생기기 전에 저장한 줄
        db.commit()
    fake_walking.with_path = True
    walking.cache.reset()
    assert _confirm(["S0001", "S0002"])[1].path is not None
    assert len(fake_walking.calls) == 4                                  # 매장 구간도 다시 부름
    assert _saved_path() is not None


def test_new_path_column_added_to_old_database(monkeypatch):
    from app import database
    with engine.begin() as conn:
        conn.exec_driver_sql("DROP TABLE store_walks")
        conn.exec_driver_sql(
            "CREATE TABLE store_walks (id INTEGER PRIMARY KEY, from_store_id VARCHAR, to_store_id VARCHAR, "
            "from_latitude FLOAT, from_longitude FLOAT, to_latitude FLOAT, to_longitude FLOAT, "
            "distance_m INTEGER, minutes INTEGER, computed_at DATETIME)"
        )
    database.add_missing_columns()
    assert "path" in {column["name"] for column in inspect(engine).get_columns("store_walks")}


def test_confirm_route_limits_store_count(stores):
    with pytest.raises(ValueError):
        _confirm([])
    with pytest.raises(ValueError):
        _confirm(["S0001", "S0002", "S0003", "S0001", "S0002", "S0003"])


def test_confirm_route_rejects_same_store_twice(stores, fake_walking):
    with pytest.raises(ValueError):
        _confirm(["S0001", "S0002", "S0001"])
    assert fake_walking.calls == []


def test_confirm_route_survives_another_request_saving_same_segment(stores, fake_walking, monkeypatch):
    # 매장↔매장 구간을 부르는 사이에 다른 요청이 같은 구간을 먼저 저장한 상황
    fake_request = walking.request_route

    def _request_and_race(start, end):
        route = fake_request(start, end)
        if start != walking.rounded_origin((37.5601, 126.9862)):
            with SessionLocal() as other:
                other.add(StoreWalk(
                    from_store_id="S0001", to_store_id="S0002",
                    from_latitude=start[0], from_longitude=start[1], to_latitude=end[0], to_longitude=end[1],
                    distance_m=500, minutes=7,
                ))
                other.commit()
        return route

    monkeypatch.setattr(walking, "request_route", _request_and_race)
    assert _confirm(["S0001", "S0002"]) == [walking.WalkingRoute(999, 12)] * 2   # 에러 없이 구한 결과를 돌려줌
    assert _store_walk_rows() == [("S0001", "S0002")]                          # 줄은 하나만
    with SessionLocal() as db:
        assert db.scalar(select(StoreWalk)).minutes == 12                      # 나중에 구한 값으로 덮어씀


def test_confirm_route_leaves_callers_session_alone(stores, fake_walking):
    with SessionLocal() as db:
        db.get(Store, "S0003").name_ko = "루트 API가 바꾸던 값"
        stores = [db.get(Store, "S0001"), db.get(Store, "S0002")]
        route_walks.confirm_route(db, (37.5601, 126.9862), stores)
        db.rollback()                                   # 호출한 쪽이 자기 변경을 취소해도
    assert _store_walk_rows() == [("S0001", "S0002")]    # 구한 구간은 따로 저장돼 있음
    with SessionLocal() as db:
        assert db.get(Store, "S0003").name_ko == "성수 H&B"   # 호출한 쪽 변경을 대신 commit하지 않음


def test_confirm_route_saves_every_segment_when_one_was_saved_by_another_request(stores, fake_walking, monkeypatch):
    fake_request = walking.request_route

    def _request_and_race(start, end):
        route = fake_request(start, end)
        if start == (37.5609, 126.986):             # S0002 → S0003 구간을 부르는 사이 다른 요청이 S0001↔S0002를 저장
            with SessionLocal() as other:
                other.add(StoreWalk(
                    from_store_id="S0001", to_store_id="S0002", from_latitude=37.5636, from_longitude=126.985,
                    to_latitude=37.5609, to_longitude=126.986, distance_m=500, minutes=7,
                ))
                other.commit()
        return route

    monkeypatch.setattr(walking, "request_route", _request_and_race)
    _confirm(["S0001", "S0002", "S0003"])
    assert sorted(_store_walk_rows()) == [("S0001", "S0002"), ("S0002", "S0003")]   # 다른 구간도 날아가지 않음


def test_usage_recreates_today_row_when_missing():
    assert walking.usage.take_list(member=True) is True
    with SessionLocal() as db:
        db.execute(delete(WalkingDailyUsage))
        db.commit()
    assert walking.usage.take_list(member=True) is True                       # 줄이 없어져도 다시 만들고 셈
    assert walking.usage.today().list_used == 1


class _FakeResponse:
    def __init__(self, body):
        self.body = body

    def __enter__(self):
        return self

    def __exit__(self, *args):
        return False

    def read(self, *args):
        return self.body


def test_request_route_sends_key_in_header_and_parses_tmap_response(monkeypatch):
    sent = {}

    def fake_urlopen(request, timeout):
        sent["request"] = request
        return _FakeResponse(json.dumps(
            {"type": "FeatureCollection", "features": [{"properties": {"totalDistance": 412, "totalTime": 301}}]}
        ).encode())

    monkeypatch.setattr(walking, "API_KEY", "secret-key")
    monkeypatch.setattr(walking.urllib.request, "urlopen", fake_urlopen)
    assert walking.request_route((37.56, 126.98), (37.57, 126.99)) == walking.WalkingRoute(412, 6)

    request = sent["request"]
    assert request.get_header("Appkey") == "secret-key"
    assert "secret-key" not in request.full_url and "37.56" not in request.full_url
    body = json.loads(request.data)
    assert (body["startY"], body["startX"], body["endY"], body["endX"]) == (37.56, 126.98, 37.57, 126.99)


@pytest.mark.parametrize("error, expected", [
    (urllib.error.HTTPError("u", 429, "Too Many", {}, io.BytesIO(b'{"error": "spike"}')), walking.WalkingUnavailable),
    (urllib.error.HTTPError("u", 429, "Too Many", {}, io.BytesIO(b'{"error": {"code": "QUOTA_EXCEEDED"}}')),
     walking.DailyQuotaExceeded),
    (urllib.error.HTTPError("u", 500, "Error", {}, None), walking.WalkingUnavailable),
    (TimeoutError(), walking.WalkingUnavailable),
    (_FakeResponse(b'{"error": "x"}'), walking.WalkingUnavailable),
])
def test_request_route_errors(monkeypatch, error, expected):
    def fake_urlopen(request, timeout):
        if isinstance(error, Exception):
            raise error
        return error

    monkeypatch.setattr(walking, "API_KEY", "secret-key")
    monkeypatch.setattr(walking.urllib.request, "urlopen", fake_urlopen)
    with pytest.raises(expected) as raised:
        walking.request_route((37.56, 126.98), (37.57, 126.99))
    assert type(raised.value) is expected            # 순간 몰림 429는 하루 차단(DailyQuotaExceeded)이 아님


@pytest.mark.parametrize("moment, open_ids", [
    ((2026, 11, 2, 12), ["S0001", "S0002", "S0003"]),   # 월 12:00 일반
    ((2026, 11, 2, 23), ["S0002", "S0003"]),            # 월 23:00 S0001 마감, S0002는 자정 넘김 영업
    ((2026, 11, 3, 1, 30), ["S0002", "S0003"]),         # 화 01:30 월요일 영업이 이어짐
    ((2026, 11, 3, 2), ["S0003"]),                      # 화 02:00 S0002 마감
    ((2026, 11, 1, 12), ["S0003"]),                     # 일 12:00 S0001·S0002 휴무
    ((2026, 11, 2, 1), ["S0003"]),                      # 월 01:00 전날(일)이 휴무라 이어지는 영업 없음
])
def test_open_now(client, stores, set_now, moment, open_ids):
    set_now(*moment)
    assert _ids(client.get("/stores", params={"open_now": True})) == open_ids


def test_open_now_uses_seoul_time_not_server_time(client, stores, monkeypatch):
    # UTC 시각이 들어와도 서울 시간으로 판정한다 (UTC 월 13:00 = 서울 월 22:00 → S0001 마감, S0002 영업)
    from datetime import timezone
    monkeypatch.setattr(stores_router, "now_seoul", lambda: datetime(2026, 11, 2, 13, tzinfo=timezone.utc))
    assert _ids(client.get("/stores", params={"open_now": True})) == ["S0002", "S0003"]


# 지금 적용되는 영업의 마감 시각: 새벽에는 오늘 요일이 아니라 전날부터 이어지는 영업시간 기준
@pytest.mark.parametrize("moment, expected", [
    ((2026, 11, 2, 12), {"S0001": "22:00", "S0002": "02:00", "S0003": "24:00"}),   # 월 12:00
    ((2026, 11, 2, 23), {"S0001": None, "S0002": "02:00", "S0003": "24:00"}),      # 월 23:00
    ((2026, 11, 3, 1, 30), {"S0001": None, "S0002": "02:00", "S0003": "24:00"}),   # 화 01:30 월요일 영업이 이어짐
    ((2026, 11, 3, 2), {"S0001": None, "S0002": None, "S0003": "24:00"}),          # 화 02:00 마감
])
def test_open_until(client, stores, set_now, moment, expected):
    set_now(*moment)
    items = client.get("/stores").json()["items"]
    assert {item["id"]: item["open_until"] for item in items} == expected
    assert all(item["is_open_now"] == (item["open_until"] is not None) for item in items)


def test_early_morning_today_hours_is_still_today(client, stores, set_now):
    set_now(2026, 11, 3, 1, 30)             # 화 01:30
    item = client.get("/stores/S0002").json()
    assert item["today_hours"] == "10:00-02:00"           # 화요일 영업시간 (오늘 요일 그대로)
    assert item["open_until"] == "02:00"                  # 화면에는 "02:00까지"


@pytest.mark.parametrize("phone, expected", [
    ("02-000-0001", "+82-2-000-0001"),
    ("010-1234-5678", "+82-10-1234-5678"),
    ("02 000 0001", "+82-2-000-0001"),
    ("0212345678", "+82-212345678"),
    ("+82-2-000-0001", "+82-2-000-0001"),
    ("1588-0000", None),                    # 전국대표번호는 해외에서 걸 수 없음
    (None, None),
])
def test_international_phone(phone, expected):
    assert international_phone(phone) == expected


@pytest.mark.parametrize("moment, store_stale, carry_stale", [
    ((2026, 11, 2), False, False),
    ((2027, 1, 28), False, True),           # 매장 확인 10/30 → 90일째, 취급 확인 10/29 → 91일째
    ((2027, 1, 29), True, True),
])
def test_stale_information(client, stores, set_now, moment, store_stale, carry_stale):
    set_now(*moment, 12)
    item = client.get("/products/P0001/stores").json()["items"][0]
    assert item["id"] == "S0001"
    assert (item["is_stale"], item["carry_is_stale"]) == (store_stale, carry_stale)
    assert client.get("/stores/S0001").json()["is_stale"] is store_stale
    assert client.get("/stores").json()["items"][0]["carry_is_stale"] is None     # 제품 기준 목록이 아니면 없음
    assert all(link["is_stale"] is store_stale for link in client.get("/products/P0001/links").json())  # 링크 확인 10/30


def test_store_summary_fields(client, stores, set_now):
    item = client.get("/stores", params={"lang": "ja"}).json()["items"][0]
    assert item["name"] == "明洞H&B"
    assert item["address"] == "1 Myeongdong-gil, Seoul"          # 한국어 화면이 아니면 영어 주소
    assert item["today_hours"] == "10:00-22:00" and item["is_open_now"] is True
    assert item["links"] == [
        {"type": "store_page", "url": "https://www.oliveyoung.co.kr/store/main/main.do", "external": True},
        {"type": "map", "url": "https://map.naver.com/p/entry/place/1", "external": True},
    ]
    assert item["tax_refund"] is True and item["languages_supported"] == ["ja", "zh-CN"]
    assert item["phone"] == "02-000-0001" and item["phone_international"] == "+82-2-000-0001"
    assert item["verified_at"] == "2026-10-30" and item["is_stale"] is False
    assert client.get("/stores", params={"lang": "ko"}).json()["items"][0]["address"] == "서울 중구 명동길 1"


# 매장 상세
def test_store_detail(client, stores, set_now):
    set_now(2026, 11, 1, 12)                # 일요일
    body = client.get("/stores/S0001").json()
    assert body["opening_hours"]["sun"] is None and body["opening_hours"]["mon"] == "10:00-22:00"
    assert body["today_hours"] is None and body["is_open_now"] is False
    assert body["product_count"] == 1
    assert body["my_note_products"] is None             # 비로그인


def test_unknown_store(client, stores):
    response = client.get("/stores/S9999")
    assert response.status_code == 404
    assert response.json()["code"] == "STORE_NOT_FOUND"


def test_store_detail_shows_my_note_products_carried_here(client, stores, signup, login):
    signup()
    headers = bearer(login().json()["access_token"])
    client.put("/users/me/notes/P0001", headers=headers, json={"status": "PURCHASED"})
    assert client.get("/stores/S0001", headers=headers).json()["my_note_products"] == []   # 산 제품은 빠짐

    client.put("/users/me/notes/P0001", headers=headers, json={"status": "INTERESTED"})
    client.put("/users/me/notes/P0002", headers=headers, json={})

    body = client.get("/stores/S0001", headers=headers).json()
    assert body["my_note_products"] == [
        {"product_id": "P0001", "product_name": "シカトナー", "brand": "테스트브랜드", "status": "INTERESTED"}
    ]
    assert body["name"] == "明洞H&B"                    # 로그인 사용자 언어(일본어)
    assert client.get("/stores/S0003", headers=headers).json()["my_note_products"][0]["product_id"] == "P0001"


# 제품별 취급 매장
def test_product_stores(client, stores, set_now):
    body = client.get("/products/P0001/stores").json()
    assert body["notice"] == "STOCK_NOT_GUARANTEED"
    assert [item["id"] for item in body["items"]] == ["S0001", "S0003"]
    assert body["items"][0]["carry_verified_at"] == "2026-10-29"
    assert body["items"][0]["carry_source"] == "매장 방문"

    assert _ids(client.get("/products/P0001/stores", params={"area": "seongsu"})) == ["S0003"]
    assert _ids(client.get("/products/P0001/stores", params={"lat": 37.5636, "lng": 126.9850, "radius_m": 500})) == ["S0001"]
    set_now(2026, 11, 1, 12)
    assert _ids(client.get("/products/P0001/stores", params={"open_now": True})) == ["S0003"]

    assert _ids(client.get("/stores", params={"product_id": "P0002"})) == ["S0002"]
    assert client.get("/products/P0004/stores").json()["items"] == []


def test_product_stores_unknown_product(client, stores):
    for path in ("/products/P9999/stores", "/products/P9999/links"):
        response = client.get(path)
        assert response.status_code == 404
        assert response.json()["code"] == "PRODUCT_NOT_FOUND"
    assert client.get("/stores", params={"product_id": "P9999"}).json()["code"] == "PRODUCT_NOT_FOUND"


# 판매처 링크
def test_product_links(client, stores):
    links = client.get("/products/P0001/links").json()
    assert [link["seller"] for link in links] == ["brand_official", "oliveyoung"]
    assert all(link["external"] is True for link in links)
    assert links[1]["verified_at"] == "2026-10-30"
    assert client.get("/products/P0002/links").json() == []


# 링크 클릭 기록
def _clicks():
    with SessionLocal() as db:
        return list(db.scalars(select(LinkClick).order_by(LinkClick.id)))


def test_link_click_is_saved_without_personal_info(client, stores, signup, login):
    response = client.post("/links/click", json={"link_type": "map", "target_id": "S0001", "product_id": "P0001"})
    assert response.status_code == 204

    signup(country="tw", language="zh-CN")
    headers = bearer(login().json()["access_token"])
    link_id = client.get("/products/P0001/links").json()[0]["id"]
    response = client.post("/links/click", headers=headers, json={"link_type": "product_link", "target_id": str(link_id)})
    assert response.status_code == 204

    anonymous, logged_in = _clicks()
    assert (anonymous.link_type, anonymous.target_id, anonymous.product_id) == ("map", "S0001", "P0001")
    assert anonymous.language is None and anonymous.country is None
    assert (logged_in.product_id, logged_in.language, logged_in.country) == ("P0001", "zh-CN", "tw")

    columns = {column["name"] for column in inspect(engine).get_columns("link_clicks")}
    assert columns == {"id", "link_type", "target_id", "product_id", "language", "country", "clicked_at"}


@pytest.mark.parametrize("body, code", [
    ({"link_type": "map", "target_id": "S9999"}, "STORE_NOT_FOUND"),
    ({"link_type": "store_page", "target_id": "S0003"}, "LINK_NOT_FOUND"),         # 링크가 없는 매장
    ({"link_type": "phone", "target_id": "S0002"}, "LINK_NOT_FOUND"),
    ({"link_type": "product_link", "target_id": "999"}, "LINK_NOT_FOUND"),
    ({"link_type": "product_link", "target_id": "99999999999999999999"}, "LINK_NOT_FOUND"),
    ({"link_type": "product_link", "target_id": "abc"}, "LINK_NOT_FOUND"),
    ({"link_type": "map", "target_id": "S0001", "product_id": "P9999"}, "PRODUCT_NOT_FOUND"),
])
def test_link_click_unknown_target(client, stores, body, code):
    response = client.post("/links/click", json=body)
    assert response.status_code == 404
    assert response.json()["code"] == code
    assert _clicks() == []


def test_link_click_rate_limit(client, stores):
    body = {"link_type": "map", "target_id": "S0001"}
    for _ in range(60):
        assert client.post("/links/click", json=body).status_code == 204
    response = client.post("/links/click", json=body)
    assert response.status_code == 429
    assert response.json()["code"] == "RATE_LIMITED"


def test_link_clicks_remain_after_account_deletion(client, stores, signup, login):
    signup()
    headers = bearer(login().json()["access_token"])
    client.post("/links/click", headers=headers, json={"link_type": "phone", "target_id": "S0001"})
    response = client.request("DELETE", "/users/me", headers=headers, json={"password": "Abcd1234!"})
    assert response.status_code == 200
    assert [(click.link_type, click.language) for click in _clicks()] == [("phone", "ja")]


# 위치 좌표는 접속 기록에 남지 않음
def test_access_log_hides_coordinates():
    record = logging.LogRecord(
        "uvicorn.access", logging.INFO, __file__, 0, '%s - "%s %s HTTP/%s" %d',
        ("127.0.0.1:5000", "GET", "/stores?lat=37.5636&lng=126.985&radius_m=500", "1.1", 200), None,
    )
    HideCoordinates().filter(record)
    message = record.getMessage()
    assert "37.5636" not in message and "126.985" not in message
    assert "lat=***&lng=***&radius_m=500" in message


# 엑셀 양식
def test_template_columns_and_example_rows_match_importer(stores, tmp_path):
    path = make_store_template.build_template(tmp_path / "양식.xlsx")
    workbook = load_workbook(path, data_only=True)
    assert workbook.sheetnames == ["사용법", "매장", "매장취급제품", "판매처링크", "코드표"]

    # 3행(작성 예시)을 그대로 가져와도 오류가 없어야 한다
    with SessionLocal() as db:
        report = import_stores(
            db,
            read_sheet(workbook, "매장", 3, "store_id"),
            read_sheet(workbook, "매장취급제품", 3, "store_id"),
            read_sheet(workbook, "판매처링크", 3, "product_id"),
        )
    assert report["errors"] == []
    assert (report["stores"], report["store_products"], report["links"]) == (1, 1, 1)
    assert {"store_type", "area", "seller", "extra_link_domain"} <= set(next(workbook["코드표"].values))


# 표현 원칙: 재고를 보장하는 듯한 표현을 쓰지 않는다
def test_no_stock_guarantee_wording():
    root = Path(__file__).resolve().parent.parent
    files = [root / "README.md", *(root / "app").rglob("*.py"), *(root / "scripts").glob("*.py")]
    for path in files:
        text = path.read_text(encoding="utf-8")
        for phrase in ("재고 있음", "실시간 재고", "재고있음"):
            assert phrase not in text, f"{path.name}에 '{phrase}'"
