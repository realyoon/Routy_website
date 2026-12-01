# 테스트 공통 준비: 테스트용 임시 DB·설정, 가짜 메일함(outbox), 가입·로그인 도우미
# 실행: 프로젝트 폴더에서 pytest

import os
import re
import shutil
import tempfile
from datetime import datetime
from pathlib import Path
from types import SimpleNamespace

import pytest

_test_dir = tempfile.mkdtemp(prefix="routy-test-")
os.environ["SECRET_KEY"] = "test-secret-key-for-pytest-only-0123456789abcdef"
os.environ["DATABASE_URL"] = f"sqlite:///{Path(_test_dir, 'test.db').as_posix()}"
os.environ["GMAIL_ADDRESS"] = "sender@gmail.com"
os.environ["GMAIL_PASSWORD"] = "not-used-in-tests"
os.environ["BCRYPT_ROUNDS"] = "4"
# 개발 PC의 .env(WALKING_DAILY_LIMIT=30, 시험용 키 등)와 상관없이 같은 값으로 테스트한다 (.env는 이미 있는 값을 덮어쓰지 않음)
os.environ["WALKING_API_KEY"] = ""
os.environ["WALKING_DAILY_LIMIT"] = "900"
# 후기 사진은 개발 PC의 uploads 폴더가 아니라 테스트용 임시 폴더에 저장한다
os.environ["UPLOAD_DIR"] = str(Path(_test_dir, "uploads"))

from fastapi.testclient import TestClient

from app import rate_limit, route_quota, walking
from app.database import Base, SessionLocal, engine
from app.main import app
from app.product_import import import_catalog
from app.routers import auth as auth_router
from app.routers import routes as routes_router
from app.routers import stores as stores_router
from app.store_import import import_stores
from app.stores import SEOUL
from app.routers import password_reset as password_reset_router
from app.routers import users as users_router

DEFAULT_PASSWORD = "Abcd1234!"
ALL_REQUIRED_AGREEMENTS = {
    "terms": True,
    "privacy": True,
    "age_over_14": True,
    "sensitive_info": True,
    "marketing": False,
}


@pytest.fixture(autouse=True)
def fresh_state():
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    rate_limit.limiter.reset()
    walking.API_KEY = None          # 테스트는 실제 길찾기 API를 부르지 않는다 (직선거리만)
    walking.usage.reset()
    walking.cache.reset()
    shutil.rmtree(Path(_test_dir, "uploads"), ignore_errors=True)   # 후기 사진 파일도 테스트마다 비운다
    yield


@pytest.fixture
def use_ip(monkeypatch):
    def _use_ip(ip: str):
        monkeypatch.setattr(rate_limit, "client_ip", lambda request: ip)

    return _use_ip


@pytest.fixture
def outbox(monkeypatch):
    sent = []

    def fake_send_email(recipient_email, subject, body):
        sent.append({"to": recipient_email, "subject": subject, "body": body})
        return True

    monkeypatch.setattr(auth_router, "send_email", fake_send_email)
    monkeypatch.setattr(password_reset_router, "send_email", fake_send_email)
    monkeypatch.setattr(users_router, "send_email", fake_send_email)
    return sent


@pytest.fixture
def client(outbox):
    with TestClient(app) as test_client:
        yield test_client


def code_in(mail: dict) -> str:
    return re.search(r"\d{6}", mail["body"]).group()


def wrong_code_for(code: str) -> str:
    return "000000" if code != "000000" else "111111"


@pytest.fixture
def signup(client, outbox):
    def _signup(username="routy01", email="user1@gmail.com", password=DEFAULT_PASSWORD, **fields):
        response = client.post("/send-verification-email", json={"email": email})
        assert response.status_code == 200, response.json()

        response = client.post("/verify-email", json={"email": email, "code": code_in(outbox[-1])})
        assert response.status_code == 200, response.json()

        body = {
            "username": username,
            "email": email,
            "password": password,
            "country": "jp",
            "language": "ja",
            "age_group": "20s",
            "agreements": ALL_REQUIRED_AGREEMENTS,
            **fields,
        }
        response = client.post("/signup", json=body)
        assert response.status_code == 200, response.json()
        return response.json()["user"]

    return _signup


@pytest.fixture
def login(client):
    def _login(username="routy01", password=DEFAULT_PASSWORD, remember_me=False):
        return client.post(
            "/login",
            json={"username": username, "password": password, "remember_me": remember_me},
        )

    return _login


def bearer(token: str) -> dict:
    return {"Authorization": f"Bearer {token}"}


# 제품 테스트 데이터 (제품·매장 테스트가 같이 씀)
INGREDIENTS = [
    {"ingredient_id": "I0001", "inci_name": "Water", "name_ko": "정제수", "aliases": "물", "irritation": 0, "soothing": "N"},
    {"ingredient_id": "I0002", "inci_name": "Fragrance", "name_ko": "향료", "aliases": "Parfum",
     "avoid_code": "fragrance", "irritation": 2, "soothing": "N", "name_ja": "香料"},
    {"ingredient_id": "I0003", "inci_name": "Alcohol", "name_ko": "에탄올", "aliases": "알코올|변성알코올",
     "avoid_code": "ethanol", "irritation": 1, "soothing": "N"},
    {"ingredient_id": "I0004", "inci_name": "Phenoxyethanol", "name_ko": "페녹시에탄올", "irritation": 0, "soothing": "N"},
    {"ingredient_id": "I0005", "inci_name": "Centella Asiatica Extract", "name_ko": "병풀추출물", "aliases": "시카",
     "irritation": 0, "soothing": "Y", "function": "진정"},
    {"ingredient_id": "I0006", "inci_name": "Glycerin", "name_ko": "글리세린", "irritation": 0, "soothing": "N"},
]


def _product(product_id, name, ingredients, **fields):
    return {
        "product_id": product_id, "brand": "테스트브랜드", "name_ko": name, "category": "toner",
        "full_ingredients": ingredients, "source": "제품 포장", "collected_at": "2026-10-31", **fields,
    }


PRODUCTS = [
    _product("P0001", "시카 토너", "정제수, 글리세린, 병풀추출물, 페녹시에탄올",
             name_en="Cica Toner", name_ja="シカトナー", price_krw=18000, skin_types="DRY|NORMAL"),
    _product("P0002", "향기 토너", "정제수, 향료, 글리세린", name_en="Scent Toner", price_krw=15000),
    _product("P0003", "상쾌 토너", "정제수, 변성알코올, 글리세린", price_krw=12000, skin_types="OILY"),
    _product("P0004", "수분 크림", "정제수, 글리세린, 1,2-헥산다이올", category="cream", price_krw=30000),
]


@pytest.fixture
def catalog(client):
    with SessionLocal() as db:
        report = import_catalog(
            db,
            list(enumerate(INGREDIENTS, 3)),
            list(enumerate(PRODUCTS, 4)),
        )
    return report


# 매장 테스트 데이터 (매장·쇼핑 루트 테스트가 같이 씀)
BRAND_DOMAIN = "cicabrand.co.kr"
WEEK = ("mon", "tue", "wed", "thu", "fri", "sat", "sun")


def _store(store_id, name, lat, lng, hours, **fields):
    hours = hours if isinstance(hours, dict) else dict.fromkeys(WEEK, hours)
    return {
        "store_id": store_id, "name_ko": name, "store_type": "hnb", "area": "myeongdong",
        "address_ko": "서울 중구 명동길 1", "latitude": lat, "longitude": lng,
        **{f"hours_{day}": value for day, value in hours.items()},
        "source": "매장 방문", "verified_at": "2026-10-30", **fields,
    }


STORES = [
    # 명동 H&B: 월~토 10-22시, 일요일 휴무, 링크·전화·외국인 지원 있음
    _store("S0001", "명동 H&B", 37.5636, 126.9850, {**dict.fromkeys(WEEK[:6], "10:00-22:00"), "sun": "휴무"},
           name_ja="明洞H&B", address_en="1 Myeongdong-gil, Seoul", phone="02-000-0001",
           store_page_url="https://www.oliveyoung.co.kr/store/main/main.do",
           map_url="https://map.naver.com/p/entry/place/1", tax_refund="Y", languages_supported="ja|zh-CN"),
    # 명동 브랜드 매장 (S0001에서 약 300m): 월~토 10시-다음날 2시, 일요일 휴무
    _store("S0002", "명동 브랜드", 37.5609, 126.9860, {**dict.fromkeys(WEEK[:6], "10:00-02:00"), "sun": "휴무"},
           store_type="brand", chain="시카브랜드", map_url="https://maps.app.goo.gl/abc"),
    # 성수 H&B (약 6.6km): 24시간, 링크 없음
    _store("S0003", "성수 H&B", 37.5445, 127.0560, "00:00-24:00", area="seongsu"),
]
CARRIES = [
    {"store_id": "S0001", "product_id": "P0001", "verified_at": "2026-10-29", "source": "매장 방문"},
    {"store_id": "S0003", "product_id": "P0001", "verified_at": "2026-10-28", "source": "매장 문의"},
    {"store_id": "S0002", "product_id": "P0002", "verified_at": "2026-10-27", "source": "브랜드 공식몰 매장 안내"},
]
LINKS = [
    {"product_id": "P0001", "seller": "oliveyoung", "verified_at": "2026-10-30",
     "url": "https://www.oliveyoung.co.kr/store/goods/getGoodsDetail.do?goodsNo=A1"},
    {"product_id": "P0001", "seller": "brand_official", "verified_at": "2026-10-30",
     "url": f"https://shop.{BRAND_DOMAIN}/products/1"},
]


def _import(stores=(), carries=(), links=(), extra_domains=(BRAND_DOMAIN,)):
    with SessionLocal() as db:
        return import_stores(
            db, list(enumerate(stores, 4)), list(enumerate(carries, 4)), list(enumerate(links, 4)), extra_domains
        )


@pytest.fixture
def stores(catalog):
    return _import(STORES, CARRIES, LINKS)


# 서울 시각 고정: set_now(2026, 11, 2, 12) → 2026-11-02(월) 12:00
@pytest.fixture
def set_now(monkeypatch):
    def _set(*args):
        moment = datetime(*args, tzinfo=SEOUL)
        for module in (stores_router, routes_router, route_quota):
            monkeypatch.setattr(module, "now_seoul", lambda: moment)

    _set(2026, 11, 2, 12)
    return _set


# 길찾기 API 대신 가짜 응답 (calls: 호출 기록, error: 낼 예외, route: 돌려줄 값)
# with_path=True면 경로 [출발, 중간, 도착]을 붙인다 (방향 확인용)
def fake_path(start, end):
    middle = ((start[0] + end[0]) / 2, start[1])
    return tuple((round(lat, 5), round(lng, 5)) for lat, lng in (start, middle, end))


@pytest.fixture
def fake_walking(monkeypatch):
    fake = SimpleNamespace(calls=[], error=None, with_path=False,
                           route=walking.WalkingRoute(distance_m=999, minutes=12))

    def _fake(start, end):
        fake.calls.append((start, end))
        if fake.error:
            raise fake.error
        if fake.with_path:
            return walking.WalkingRoute(fake.route.distance_m, fake.route.minutes, fake_path(start, end))
        return fake.route

    monkeypatch.setattr(walking, "API_KEY", "test-key")
    monkeypatch.setattr(walking, "request_route", _fake)
    return fake
