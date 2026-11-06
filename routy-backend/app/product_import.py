# 제품 데이터 가져오기: 엑셀(제품·성분사전 시트)에서 읽은 줄을 검사해 DB에 넣는다 (같은 id면 덮어씀).
# 엑셀 파일 읽기는 scripts/import_products.py가 하고, 여기서는 dict 목록만 다룬다.

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.ingredients import AVOID_CODES, IngredientIndex, analyze_product
from app.models import Ingredient, Product

CATEGORIES = (
    "toner", "essence_serum", "ampoule", "lotion", "cream", "sunscreen",
    "cleanser", "mask", "base_makeup", "lip", "other",
)
SKIN_TYPES = ("DRY", "OILY", "COMBINATION", "NORMAL")
IMAGE_SOURCES = ("brand_provided", "own_photo", "none")
PRODUCT_REQUIRED = ("product_id", "brand", "name_ko", "category", "full_ingredients", "source", "collected_at")


def _text(value) -> str:
    if value is None:
        return ""
    if isinstance(value, float) and value.is_integer():
        value = int(value)
    if hasattr(value, "strftime"):
        return value.strftime("%Y-%m-%d")
    return str(value).strip()


def _split_bar(value) -> list[str]:
    return [part.strip() for part in _text(value).split("|") if part.strip()]


def _or_none(value) -> str | None:
    return _text(value) or None


def _import_ingredient(db: Session, row: dict, errors: list[str], line: str) -> None:
    ingredient_id, name_ko = _text(row.get("ingredient_id")), _text(row.get("name_ko"))
    if not ingredient_id or not name_ko:
        errors.append(f"{line}: ingredient_id와 name_ko는 필수")
        return
    avoid_code = _text(row.get("avoid_code"))
    if avoid_code and avoid_code not in AVOID_CODES:
        errors.append(f"{line}: avoid_code '{avoid_code}'는 코드표에 없음")
        return
    try:
        irritation = int(_text(row.get("irritation")) or 0)
    except ValueError:
        irritation = -1
    if irritation not in (0, 1, 2):
        errors.append(f"{line}: irritation은 0, 1, 2 중 하나")
        return

    ingredient = db.get(Ingredient, ingredient_id) or Ingredient(id=ingredient_id)
    ingredient.inci_name = _or_none(row.get("inci_name"))
    ingredient.name_ko = name_ko
    ingredient.aliases = _split_bar(row.get("aliases"))
    ingredient.name_ja = _or_none(row.get("name_ja"))
    ingredient.name_zh_cn = _or_none(row.get("name_zh_cn"))
    ingredient.name_zh_tw = _or_none(row.get("name_zh_tw"))
    ingredient.function = _or_none(row.get("function"))
    ingredient.avoid_code = avoid_code or None
    ingredient.irritation = irritation
    ingredient.soothing = _text(row.get("soothing")).upper() == "Y"
    db.add(ingredient)


def _import_product(db: Session, row: dict, errors: list[str], line: str) -> Product | None:
    missing = [name for name in PRODUCT_REQUIRED if not _text(row.get(name))]
    if missing:
        errors.append(f"{line}: 빈 필수칸 {', '.join(missing)}")
        return None
    category = _text(row.get("category"))
    if category not in CATEGORIES:
        errors.append(f"{line}: category '{category}'는 코드표에 없음")
        return None
    skin_types = _split_bar(row.get("skin_types"))
    wrong_skin = [value for value in skin_types if value not in SKIN_TYPES]
    if wrong_skin:
        errors.append(f"{line}: skin_types에 없는 값 {', '.join(wrong_skin)}")
        return None
    image_source = _text(row.get("image_source"))
    if image_source and image_source not in IMAGE_SOURCES:
        errors.append(f"{line}: image_source '{image_source}'는 코드표에 없음")
        return None
    price = _text(row.get("price_krw")).replace(",", "")
    if price and not price.isdigit():
        errors.append(f"{line}: price_krw는 숫자만")
        return None

    product = db.get(Product, _text(row.get("product_id"))) or Product(id=_text(row.get("product_id")))
    product.brand = _text(row.get("brand"))
    product.name_ko = _text(row.get("name_ko"))
    product.name_en = _or_none(row.get("name_en"))
    product.name_ja = _or_none(row.get("name_ja"))
    product.name_zh_cn = _or_none(row.get("name_zh_cn"))
    product.name_zh_tw = _or_none(row.get("name_zh_tw"))
    product.category = category
    product.volume = _or_none(row.get("volume"))
    product.price_krw = int(price) if price else None
    product.skin_types = skin_types
    product.claims = _split_bar(row.get("claims"))
    product.full_ingredients = _text(row.get("full_ingredients"))
    product.image_source = image_source or None
    product.source = _text(row.get("source"))
    product.collected_at = _text(row.get("collected_at"))
    db.add(product)
    return product


def _duplicated(value, seen: set[str], errors: list[str], line: str) -> bool:
    key = _text(value)
    if key and key in seen:
        errors.append(f"{line}: id '{key}'가 위에서 이미 나옴 (건너뜀)")
        return True
    seen.add(key)
    return False


# 성분사전 → 제품 순서로 넣고, 성분사전이 바뀌었을 수 있으니 DB의 모든 제품 성분 분석을 다시 계산한다
def import_catalog(db: Session, ingredient_rows: list[tuple[int, dict]], product_rows: list[tuple[int, dict]]) -> dict:
    errors: list[str] = []
    ingredient_count = product_count = 0

    seen: set[str] = set()
    for line_no, row in ingredient_rows:
        line = f"성분사전 {line_no}행"
        if _duplicated(row.get("ingredient_id"), seen, errors, line):
            continue
        before = len(errors)
        _import_ingredient(db, row, errors, line)
        ingredient_count += len(errors) == before
    db.flush()

    seen = set()
    for line_no, row in product_rows:
        line = f"제품 {line_no}행"
        if _duplicated(row.get("product_id"), seen, errors, line):
            continue
        if _import_product(db, row, errors, line):
            product_count += 1
    db.flush()

    index = IngredientIndex.load(db)
    unknown: dict[str, int] = {}
    for product in db.scalars(select(Product)):
        for name in analyze_product(product, index):
            unknown[name] = unknown.get(name, 0) + 1

    db.commit()
    return {
        "ingredients": ingredient_count,
        "products": product_count,
        "errors": errors,
        "unknown_ingredients": sorted(unknown.items(), key=lambda item: (-item[1], item[0])),
    }
