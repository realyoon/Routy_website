# 매장 데이터 가져오기: 엑셀(매장·매장취급제품·판매처링크 시트)에서 읽은 줄을 검사해 DB에 넣는다 (같은 id면 덮어씀).
# 지우는 기능은 없다. 폐점·취급 중단은 active 칸을 N으로 바꿔 다시 가져온다.
# 엑셀 파일 읽기는 scripts/import_stores.py가 하고, 여기서는 dict 목록만 다룬다.

import re
from datetime import date

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.config import SEOUL_LAT_RANGE, SEOUL_LNG_RANGE
from app.models import Product, ProductLink, Store, StoreProduct
from app.product_import import _or_none, _split_bar, _text
from app.schemas import Language
from app.store_schemas import Area, Seller, StoreType
from app.stores import DOMAIN_PATTERN, WEEKDAYS, is_allowed_link, now_seoul, parse_hours

STORE_REQUIRED = ("store_id", "name_ko", "store_type", "area", "address_ko", "latitude", "longitude",
                  "source", "verified_at")
HOURS_COLUMNS = {day: f"hours_{day}" for day in WEEKDAYS}
CLOSED_WORDS = ("휴무", "closed")
LANGUAGES = tuple(language.value for language in Language)
PHONE_PATTERN = re.compile(r"\+?[0-9][0-9\- ]{6,18}[0-9]")


def _date(value) -> date | None:
    try:
        return date.fromisoformat(_text(value)[:10])
    except ValueError:
        return None


# verified_at 검사: 형식이 틀리거나 오늘(서울)보다 뒤면 문제로 적는다 (오타로 계속 "최신"처럼 보이는 것을 막음)
def _verified_at(value, problems: list[str]) -> date | None:
    verified_at = _date(value)
    if _text(value) and verified_at is None:
        problems.append("verified_at은 YYYY-MM-DD")
    elif verified_at is not None and verified_at > now_seoul().date():
        problems.append(f"verified_at {verified_at}이 오늘보다 뒤 (미래 날짜)")
    return verified_at


def _yes_no(value, name: str, problems: list[str]) -> bool:
    text = _text(value).upper()
    if text not in ("", "Y", "N"):
        problems.append(f"{name}는 Y 또는 N")
    return text == "Y"


# active 칸: 비우면 Y(운영 중·취급 중). N이면 목록에서 빠지고 DB 기록은 남는다
def _active(value, problems: list[str]) -> bool:
    text = _text(value).upper()
    if text not in ("", "Y", "N"):
        problems.append("active는 Y 또는 N")
    return text != "N"


def _link(value, name: str, domains: tuple[str, ...], problems: list[str]) -> str | None:
    url = _text(value)
    if url and not is_allowed_link(url, domains):
        problems.append(f"{name} '{url}'는 https가 아니거나 허용되지 않은 도메인")
    return url or None


def _import_store(db: Session, row: dict, domains: tuple[str, ...], errors: list[str], line: str) -> bool:
    problems = []
    missing = [name for name in (*STORE_REQUIRED, *HOURS_COLUMNS.values()) if not _text(row.get(name))]
    if missing:
        problems.append(f"빈 필수칸 {', '.join(missing)}")

    store_type, area = _text(row.get("store_type")), _text(row.get("area"))
    if store_type and store_type not in {item.value for item in StoreType}:
        problems.append(f"store_type '{store_type}'는 코드표에 없음")
    if area and area not in {item.value for item in Area}:
        problems.append(f"area '{area}'는 코드표에 없음")

    latitude = longitude = None
    try:
        latitude, longitude = float(_text(row.get("latitude"))), float(_text(row.get("longitude")))
    except ValueError:
        if "latitude" not in missing and "longitude" not in missing:
            problems.append("latitude·longitude는 숫자")
    if latitude is not None and not (
        SEOUL_LAT_RANGE[0] <= latitude <= SEOUL_LAT_RANGE[1] and SEOUL_LNG_RANGE[0] <= longitude <= SEOUL_LNG_RANGE[1]
    ):
        problems.append(f"좌표 ({latitude}, {longitude})가 서울 범위 밖 (위도·경도를 바꿔 적지 않았는지 확인)")

    opening_hours = {}
    for day, column in HOURS_COLUMNS.items():
        text = _text(row.get(column))
        if not text:
            continue
        if text.lower() in CLOSED_WORDS:
            opening_hours[day] = None
            continue
        try:
            opening_hours[day] = parse_hours(text)
        except ValueError as error:
            problems.append(f"{column}: {error}")

    phone = _text(row.get("phone"))
    if phone and not PHONE_PATTERN.fullmatch(phone):
        problems.append(f"phone '{phone}'는 숫자·하이픈 형식이 아님")
    store_page_url = _link(row.get("store_page_url"), "store_page_url", domains, problems)
    map_url = _link(row.get("map_url"), "map_url", domains, problems)
    in_store_stock_check = _yes_no(row.get("in_store_stock_check"), "in_store_stock_check", problems)
    tax_refund = _yes_no(row.get("tax_refund"), "tax_refund", problems)
    active = _active(row.get("active"), problems)
    languages = _split_bar(row.get("languages_supported"))
    wrong_languages = [value for value in languages if value not in LANGUAGES]
    if wrong_languages:
        problems.append(f"languages_supported에 없는 값 {', '.join(wrong_languages)}")
    verified_at = _verified_at(row.get("verified_at"), problems)

    if problems:
        errors.append(f"{line}: {'; '.join(problems)}")
        return False

    store_id = _text(row.get("store_id"))
    store = db.get(Store, store_id) or Store(id=store_id)
    store.name_ko = _text(row.get("name_ko"))
    store.name_en = _or_none(row.get("name_en"))
    store.name_ja = _or_none(row.get("name_ja"))
    store.name_zh_cn = _or_none(row.get("name_zh_cn"))
    store.name_zh_tw = _or_none(row.get("name_zh_tw"))
    store.store_type = store_type
    store.chain = _or_none(row.get("chain"))
    store.area = area
    store.address_ko = _text(row.get("address_ko"))
    store.address_en = _or_none(row.get("address_en"))
    store.latitude, store.longitude = latitude, longitude
    store.opening_hours = opening_hours
    store.phone = phone or None
    store.store_page_url, store.map_url = store_page_url, map_url
    store.in_store_stock_check = in_store_stock_check
    store.tax_refund = tax_refund
    store.languages_supported = languages
    store.active = active
    store.source = _text(row.get("source"))
    store.verified_at = verified_at
    db.add(store)
    return True


def _import_store_product(db: Session, row: dict, errors: list[str], line: str) -> bool:
    store_id, product_id = _text(row.get("store_id")), _text(row.get("product_id"))
    problems = []
    missing = [name for name in ("store_id", "product_id", "verified_at", "source") if not _text(row.get(name))]
    if missing:
        problems.append(f"빈 필수칸 {', '.join(missing)}")
    if store_id and db.get(Store, store_id) is None:
        problems.append(f"store_id '{store_id}'는 없는 매장")
    if product_id and db.get(Product, product_id) is None:
        problems.append(f"product_id '{product_id}'는 없는 제품")
    verified_at = _verified_at(row.get("verified_at"), problems)
    active = _active(row.get("active"), problems)
    if problems:
        errors.append(f"{line}: {'; '.join(problems)}")
        return False

    carry = db.scalar(
        select(StoreProduct).where(StoreProduct.store_id == store_id, StoreProduct.product_id == product_id)
    ) or StoreProduct(store_id=store_id, product_id=product_id)
    carry.source = _text(row.get("source"))
    carry.verified_at = verified_at
    carry.active = active
    db.add(carry)
    return True


def _import_link(db: Session, row: dict, domains: tuple[str, ...], errors: list[str], line: str) -> bool:
    product_id, seller = _text(row.get("product_id")), _text(row.get("seller"))
    problems = []
    missing = [name for name in ("product_id", "seller", "url", "verified_at") if not _text(row.get(name))]
    if missing:
        problems.append(f"빈 필수칸 {', '.join(missing)}")
    if product_id and db.get(Product, product_id) is None:
        problems.append(f"product_id '{product_id}'는 없는 제품")
    if seller and seller not in {item.value for item in Seller}:
        problems.append(f"seller '{seller}'는 코드표에 없음")
    url = _link(row.get("url"), "url", domains, problems)
    verified_at = _verified_at(row.get("verified_at"), problems)
    if problems:
        errors.append(f"{line}: {'; '.join(problems)}")
        return False

    link = db.scalar(
        select(ProductLink).where(ProductLink.product_id == product_id, ProductLink.seller == seller)
    ) or ProductLink(product_id=product_id, seller=seller)
    link.url = url
    link.verified_at = verified_at
    db.add(link)
    return True


def _duplicated(key: tuple, seen: set[tuple], errors: list[str], line: str) -> bool:
    if all(key) and key in seen:
        errors.append(f"{line}: {' + '.join(key)} 조합이 위에서 이미 나옴 (건너뜀)")
        return True
    seen.add(key)
    return False


# 매장 → 매장취급제품 → 판매처링크 순서로 넣는다. extra_domains: '코드표'에서 추가한 브랜드 공식몰 도메인
def import_stores(
    db: Session,
    store_rows: list[tuple[int, dict]],
    carry_rows: list[tuple[int, dict]],
    link_rows: list[tuple[int, dict]],
    extra_domains: list[str] | tuple[str, ...] = (),
) -> dict:
    errors: list[str] = []
    domains = []
    for domain in extra_domains:
        domain = _text(domain).lower()
        if DOMAIN_PATTERN.fullmatch(domain):
            domains.append(domain)
        elif domain:
            errors.append(f"코드표: 추가 도메인 '{domain}'은 형식이 틀림 (예: brand.co.kr, https:// 없이)")
    domains = tuple(domains)
    counts = {"stores": 0, "store_products": 0, "links": 0}

    seen: set[tuple] = set()
    for line_no, row in store_rows:
        line = f"매장 {line_no}행"
        if not _duplicated((_text(row.get("store_id")),), seen, errors, line):
            counts["stores"] += _import_store(db, row, domains, errors, line)
    db.flush()

    seen = set()
    for line_no, row in carry_rows:
        line = f"매장취급제품 {line_no}행"
        key = (_text(row.get("store_id")), _text(row.get("product_id")))
        if not _duplicated(key, seen, errors, line):
            counts["store_products"] += _import_store_product(db, row, errors, line)
    db.flush()

    seen = set()
    for line_no, row in link_rows:
        line = f"판매처링크 {line_no}행"
        key = (_text(row.get("product_id")), _text(row.get("seller")))
        if not _duplicated(key, seen, errors, line):
            counts["links"] += _import_link(db, row, domains, errors, line)

    db.commit()
    return {**counts, "extra_domains": list(domains), "errors": errors}
