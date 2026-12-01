# 로그인 없이 루트 미리보기 (POST /routes/preview): 계산은 만들기와 같고, 저장하지 않으며, IP 기준 요청 제한

from sqlalchemy import func, select

from app.config import ROUTE_PREVIEW_RATE_LIMIT
from app.database import SessionLocal
from app.models import Product, Route

ORIGIN = (37.5650, 126.9845)


def _preview(client, products, **params):
    body = {"lat": ORIGIN[0], "lng": ORIGIN[1], "products": [{"product_id": p} for p in products]}
    return client.post("/routes/preview", json=body, params=params)


def test_preview_without_login_same_plan_and_not_saved(client, stores, set_now):
    response = _preview(client, ["P0001", "P0002"], lang="ko")

    assert response.status_code == 200, response.json()
    route = response.json()
    assert route["id"] is None
    assert [stop["store"]["id"] for stop in route["stops"]] == ["S0001", "S0002"]
    assert [[p["product_id"] for p in stop["products"]] for stop in route["stops"]] == [["P0001"], ["P0002"]]
    assert [leg["from"] for leg in route["legs"]] == ["origin", "S0001"]
    assert route["notice"] == "STOCK_NOT_GUARANTEED"
    with SessionLocal() as db:
        assert db.scalar(select(func.count()).select_from(Route)) == 0


def test_preview_unknown_product(client, stores, set_now):
    response = _preview(client, ["NOPE"])
    assert response.status_code == 404
    assert response.json()["code"] == "PRODUCT_NOT_FOUND"


def test_preview_accepts_long_frontend_product_ids(client, stores, set_now):
    long_id = "goodal-heartleaf-calming-moisture-sunscreen"      # 프론트 제품 id는 20자를 넘는다 (최대 64자)
    with SessionLocal() as db:
        db.add(Product(id=long_id, brand="테스트", name_ko="긴 id 제품", category="sunscreen"))
        db.commit()
    response = _preview(client, [long_id])
    # 입력 검사(VALIDATION_ERROR)를 통과해 제품을 찾았고, 취급 매장이 없어서 NO_STORE
    assert response.json()["code"] == "ROUTE_PRODUCTS_UNAVAILABLE", response.json()
    assert response.json()["products"][0]["reason"] == "NO_STORE"


def test_preview_rate_limited_per_ip(client, stores, set_now):
    limit, _ = ROUTE_PREVIEW_RATE_LIMIT
    for _ in range(limit):
        assert _preview(client, ["P0001"]).status_code == 200
    response = _preview(client, ["P0001"])
    assert response.status_code == 429
    assert response.json()["code"] == "RATE_LIMITED"
