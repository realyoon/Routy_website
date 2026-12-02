# 지도·쇼핑 루트 개발용 테스트 데이터를 DB에 넣는다 (실제 매장 데이터가 생기기 전까지만 쓴다)
# 실행: python scripts/seed_test_map_data.py          (routy-backend 폴더에서)
#       python scripts/seed_test_map_data.py --remove (테스트 매장만 지우기)
#
# - 제품: routy-web/data/ranking-products.json 의 제품을 프론트와 같은 id로 넣는다 (루트 요청의 product_id가 그대로 맞게)
#   이미 있는 id는 이름·브랜드만 맞추고 다른 칸(성분 등)은 건드리지 않는다
# - 매장: 명동역 근처 좌표에 "[테스트]" 매장 6곳. 실제 매장이 아니다 (주소도 "테스트 주소")
#   id는 모두 TEST- 로 시작하고, source 는 TEST_SEED 라서 실제 데이터와 섞여도 골라 지울 수 있다
# - 몇 번 실행해도 결과가 같다 (테스트 매장의 취급 제품은 지우고 다시 넣는다)

import json
import sys
from datetime import date
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from sqlalchemy import delete, select  # noqa: E402

from app.database import Base, SessionLocal, add_missing_columns, engine  # noqa: E402
from app.models import Product, Store, StoreProduct, StoreWalk  # noqa: E402

PRODUCTS_JSON = Path(__file__).resolve().parents[2] / "routy-web" / "data" / "ranking-products.json"
SOURCE = "TEST_SEED"
ALL_DAY = "00:00-24:00"
DAY = "10:00-22:00"

# (id, 이름, 위도, 경도, 영업시간). 명동역(37.5609, 126.9863) 반경 약 600m 안. 시연 시간에 상관없이 루트가 나오게 대부분 24시간
TEST_STORES = [
    ("TEST-MD-A", "[테스트] 명동 매장 A", 37.5636, 126.9850, ALL_DAY),
    ("TEST-MD-B", "[테스트] 명동 매장 B", 37.5625, 126.9827, ALL_DAY),
    ("TEST-MD-C", "[테스트] 명동 매장 C", 37.5648, 126.9871, ALL_DAY),
    ("TEST-MD-D", "[테스트] 명동 매장 D", 37.5612, 126.9845, ALL_DAY),
    ("TEST-MD-E", "[테스트] 명동 매장 E", 37.5657, 126.9832, ALL_DAY),
    ("TEST-MD-F", "[테스트] 명동 매장 F (10~22시)", 37.5620, 126.9880, DAY),
]
WEEK = ("mon", "tue", "wed", "thu", "fri", "sat", "sun")


def load_products() -> list[dict]:
    if not PRODUCTS_JSON.exists():
        raise SystemExit(f"제품 목록이 없습니다: {PRODUCTS_JSON}")
    return json.loads(PRODUCTS_JSON.read_text(encoding="utf-8"))["products"]


# 제품 i번째는 매장 2곳에서 판다 (i % 6, (i + 2) % 6). 매장마다 제품이 고르게 나뉘고, 한 매장에 몰리지 않는다
def carriers(index: int) -> list[str]:
    return [TEST_STORES[index % len(TEST_STORES)][0], TEST_STORES[(index + 2) % len(TEST_STORES)][0]]


def remove_test_stores(db) -> None:
    ids = [store[0] for store in TEST_STORES]
    db.execute(delete(StoreProduct).where(StoreProduct.store_id.in_(ids)))
    db.execute(delete(StoreWalk).where(StoreWalk.from_store_id.in_(ids) | StoreWalk.to_store_id.in_(ids)))
    db.execute(delete(Store).where(Store.id.in_(ids)))


def seed(db) -> tuple[int, int, int]:
    today = date.today()
    products = load_products()

    existing = {product.id: product for product in db.scalars(select(Product).where(Product.id.in_([p["id"] for p in products])))}
    for item in products:
        product = existing.get(item["id"]) or Product(id=item["id"])
        product.brand = item["brand"]["ko"]
        product.name_ko = item["name"]
        # 영문 제품명(초안)은 ranking-products.json 의 nameEn. 없으면 예전처럼 영문 브랜드 + 한국어 이름
        product.name_en = item.get("nameEn") or f'{item["brand"]["en"]} {item["name"]}'
        product.category = item["category"]
        product.volume = item.get("volume")
        product.source = product.source or item.get("source")
        db.add(product)

    for store_id, name, lat, lng, hours in TEST_STORES:
        store = db.get(Store, store_id) or Store(id=store_id)
        store.name_ko = name
        store.name_en = name.replace("[테스트] 명동 매장", "[TEST] Myeongdong Store")
        store.store_type = "hnb"
        store.area = "myeongdong"
        store.address_ko = "테스트 주소 (실제 매장 아님)"
        store.latitude, store.longitude = lat, lng
        store.opening_hours = dict.fromkeys(WEEK, hours)
        store.active = True
        store.source = SOURCE
        store.verified_at = today
        db.add(store)
    db.flush()

    db.execute(delete(StoreProduct).where(StoreProduct.store_id.in_([store[0] for store in TEST_STORES])))
    links = 0
    for index, item in enumerate(products):
        for store_id in carriers(index):
            db.add(StoreProduct(store_id=store_id, product_id=item["id"], source=SOURCE, verified_at=today, active=True))
            links += 1
    return len(products), len(TEST_STORES), links


def main() -> None:
    Base.metadata.create_all(bind=engine)
    if engine.url.get_backend_name() == "sqlite":
        add_missing_columns()
    with SessionLocal() as db:
        if "--remove" in sys.argv:
            remove_test_stores(db)
            db.commit()
            print("테스트 매장과 취급 정보를 지웠습니다 (제품은 남겨 둠)")
            return
        products, stores, links = seed(db)
        db.commit()
    print(f"테스트 데이터: 제품 {products}개, 테스트 매장 {stores}곳, 취급 정보 {links}건")


if __name__ == "__main__":
    main()
