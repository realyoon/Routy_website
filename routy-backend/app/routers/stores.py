# 매장 API (조회는 로그인 없이도 가능): 매장 목록·상세, 제품별 취급 매장, 판매처 상품 페이지 링크, 외부 링크 클릭 기록
# 재고 수량·상태는 다루지 않는다. "취급 매장"과 "판매처에서 재고 확인" 링크만 준다.
# 사용자가 보낸 현재 위치 좌표는 거리 계산(직선·도보)에만 쓰고 저장하지 않는다.

from dataclasses import dataclass
from datetime import datetime

from fastapi import APIRouter, Depends, Query, Request, Response
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app import walking
from app.catalog import get_product_or_404, localized_name, product_name, request_lang
from app.config import WALKING_MAX_PER_REQUEST, WALKING_MAX_STRAIGHT_M
from app.database import get_db
from app.errors import AppError, ErrorCode
from app.models import LinkClick, Note, NoteStatus, Product, ProductLink, Store, StoreProduct, User
from app.rate_limit import LINK_CLICK_LIMITS, allow_walking
from app.schemas import Language
from app.security import get_optional_user
from app.store_schemas import (
    STOCK_NOT_GUARANTEED,
    DEFAULT_RADIUS,
    RADIUS_OPTIONS,
    Area,
    DistanceSource,
    LinkClickRequest,
    LinkType,
    ProductLinkResponse,
    StoreDetail,
    StoreListResponse,
    StoreType,
)
from app.stores import distance_m, international_phone, is_open, is_stale, now_seoul, open_until, today_hours

router = APIRouter(tags=["stores"])


# 매장 목록 공통 조건: 상권·종류·영업 중·현재 위치(반경)·언어·페이지
@dataclass
class StoreFilters:
    area: Area | None
    store_type: StoreType | None
    open_now: bool
    lat: float | None
    lng: float | None
    radius_m: int | None
    lang: Language | None
    page: int
    size: int


def store_filters(
    area: Area | None = None,
    store_type: StoreType | None = None,
    open_now: bool = Query(False, description="지금(서울 시간) 영업 중인 매장만"),
    lat: float | None = Query(None, ge=-90, le=90, description="현재 위치 위도 (저장하지 않음)"),
    lng: float | None = Query(None, ge=-180, le=180, description="현재 위치 경도 (저장하지 않음)"),
    radius_m: int | None = Query(None, description="반경 500/1000/3000m (lat·lng와 함께, 기본 1000)"),
    lang: Language | None = None,
    page: int = Query(1, ge=1),
    size: int = Query(20, ge=1, le=50),
) -> StoreFilters:
    if (lat is None) != (lng is None):
        raise AppError(ErrorCode.VALIDATION_ERROR, "lat과 lng는 함께 보내야 합니다")
    if radius_m is not None and lat is None:
        raise AppError(ErrorCode.VALIDATION_ERROR, "radius_m은 lat·lng와 함께 보내야 합니다")
    if radius_m is not None and radius_m not in RADIUS_OPTIONS:
        raise AppError(ErrorCode.VALIDATION_ERROR, "radius_m은 500, 1000, 3000 중 하나입니다")
    if lat is not None and radius_m is None:
        radius_m = DEFAULT_RADIUS
    return StoreFilters(area, store_type, open_now, lat, lng, radius_m, lang, page, size)


def _store_summary(store: Store, lang: str, now: datetime, distance: int | None = None) -> dict:
    links = [
        {"type": link_type, "url": url, "external": True}
        for link_type, url in ((LinkType.STORE_PAGE, store.store_page_url), (LinkType.MAP, store.map_url))
        if url
    ]
    hours = store.opening_hours or {}
    return {
        "id": store.id,
        "name": localized_name(store, lang),
        "name_ko": store.name_ko,
        "store_type": store.store_type,
        "chain": store.chain,
        "area": store.area,
        "address": store.address_ko if lang == "ko" else (store.address_en or store.address_ko),
        "address_ko": store.address_ko,
        "address_en": store.address_en,
        "latitude": store.latitude,
        "longitude": store.longitude,
        "distance_m": distance,
        "is_open_now": is_open(hours, now),
        "open_until": open_until(hours, now),
        "today_hours": today_hours(hours, now),
        "phone": store.phone,
        "phone_international": international_phone(store.phone),
        "links": links,
        "in_store_stock_check": store.in_store_stock_check,
        "tax_refund": store.tax_refund,
        "languages_supported": store.languages_supported or [],
        "source": store.source,
        "verified_at": store.verified_at,
        "is_stale": is_stale(store.verified_at, now),
    }


# 조건에 맞는 매장을 찾는다. 좌표가 있으면 반경 안만 가까운 순(직선거리), 없으면 매장 번호 순
# 도보 값을 구한 매장끼리는 도보 시간 순으로 다시 놓는다 (이 페이지 안에서만)
# 좌표가 있으면 이 페이지 매장에 도보 거리·시간을 붙이고, 못 구하면 distance_source=straight
# product_id를 주면 그 제품 취급 매장만, 각 매장에 취급 확인일(carry_verified_at)을 붙인다
def _search_stores(
    request: Request, db: Session, user: User | None, filters: StoreFilters, product_id: str | None = None
) -> dict:
    query = select(Store).where(Store.active.is_(True))
    if filters.area is not None:
        query = query.where(Store.area == filters.area.value)
    if filters.store_type is not None:
        query = query.where(Store.store_type == filters.store_type.value)

    carries: dict[str, StoreProduct] = {}
    if product_id is not None:
        get_product_or_404(db, product_id)
        carries = {
            carry.store_id: carry
            for carry in db.scalars(
                select(StoreProduct).where(StoreProduct.product_id == product_id, StoreProduct.active.is_(True))
            )
        }
        query = query.where(Store.id.in_(list(carries)))

    now = now_seoul()
    rows = []
    for store in db.scalars(query):
        distance = None
        if filters.lat is not None:
            distance = distance_m(filters.lat, filters.lng, store.latitude, store.longitude)
            if distance > filters.radius_m:
                continue
        if filters.open_now and not is_open(store.opening_hours or {}, now):
            continue
        rows.append((store, distance))

    rows.sort(key=lambda row: (row[1] if row[1] is not None else 0, row[0].id))
    lang = request_lang(filters.lang, user)
    start = (filters.page - 1) * filters.size
    items = []
    page_rows = rows[start:start + filters.size]
    routes = _walking_routes(request, user, filters, page_rows)
    page_rows = _sort_walked_by_minutes(page_rows, routes)
    for store, distance in page_rows:
        route = routes.get(store.id)
        item = _store_summary(store, lang, now, distance)
        if distance is not None:
            item["distance_source"] = DistanceSource.WALKING if route else DistanceSource.STRAIGHT
        if route is not None:
            item["walking_distance_m"], item["walking_minutes"] = route.distance_m, route.minutes
        if store.id in carries:
            item["carry_verified_at"] = carries[store.id].verified_at
            item["carry_source"] = carries[store.id].source
            item["carry_is_stale"] = is_stale(carries[store.id].verified_at, now)
        items.append(item)
    return {
        "notice": STOCK_NOT_GUARANTEED if product_id is not None else None,
        "items": items,
        "total": len(rows),
        "page": filters.page,
        "size": filters.size,
    }


# 이 페이지 앞쪽 WALKING_MAX_PER_REQUEST곳 중 걸어갈 만한(직선 WALKING_MAX_STRAIGHT_M 이내) 매장에 도보 경로를 구한다
# 못 구한 매장(실패·사용량·요청 제한·먼 매장)은 distance_source=straight. 요청 제한을 넘어도 에러를 내지 않는다
def _walking_routes(
    request: Request, user: User | None, filters: StoreFilters, page_rows: list[tuple[Store, int | None]]
) -> dict[str, walking.WalkingRoute]:
    if filters.lat is None:
        return {}
    near = [store for store, distance in page_rows[:WALKING_MAX_PER_REQUEST] if distance <= WALKING_MAX_STRAIGHT_M]
    routes = walking.walking_routes(
        (filters.lat, filters.lng),
        [(store.latitude, store.longitude) for store in near],
        member=user is not None,
        allow=lambda: allow_walking(request, user.id if user else None),
    )
    return {store.id: route for store, route in zip(near, routes) if route is not None}


# 도보 값을 구한 매장끼리만 도보 시간 순으로 다시 놓는다. 그 매장들이 있던 자리 안에서만 바꾸고 나머지는 그대로
def _sort_walked_by_minutes(
    page_rows: list[tuple[Store, int | None]], routes: dict[str, walking.WalkingRoute]
) -> list[tuple[Store, int | None]]:
    slots = [index for index, (store, _) in enumerate(page_rows) if store.id in routes]
    walked = sorted(
        (page_rows[index] for index in slots),
        key=lambda row: (routes[row[0].id].minutes, routes[row[0].id].distance_m, row[1]),
    )
    rows = list(page_rows)
    for index, row in zip(slots, walked):
        rows[index] = row
    return rows


# 폐점(active=False) 매장도 없는 매장으로 본다
def _store_or_404(db: Session, store_id: str) -> Store:
    store = db.get(Store, store_id)
    if store is None or not store.active:
        raise AppError(ErrorCode.STORE_NOT_FOUND)
    return store


# 매장 목록: 상권·종류·취급 제품·영업 중·현재 위치로 찾기 (위치 권한이 없으면 area로)
@router.get("/stores", response_model=StoreListResponse)
def list_stores(
    request: Request,
    product_id: str | None = Query(None, max_length=20, description="이 제품을 취급하는 매장만"),
    filters: StoreFilters = Depends(store_filters),
    user: User | None = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    return _search_stores(request, db, user, filters, product_id)


# 매장 상세: 요일별 영업시간, 취급 제품 수, (로그인 시) 내 노트의 '관심'(아직 안 산) 제품 중 이 매장 취급 제품
@router.get("/stores/{store_id}", response_model=StoreDetail)
def get_store(
    store_id: str,
    lang: Language | None = None,
    user: User | None = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    store = _store_or_404(db, store_id)
    lang_code = request_lang(lang, user)
    product_count = db.scalar(
        select(func.count(StoreProduct.id)).where(StoreProduct.store_id == store.id, StoreProduct.active.is_(True))
    )

    my_note_products = None
    if user is not None:
        rows = db.execute(
            select(Note, Product)
            .join(Product, Product.id == Note.product_id)
            .join(StoreProduct, StoreProduct.product_id == Note.product_id)
            .where(
                Note.user_id == user.id,
                Note.status == NoteStatus.INTERESTED.value,
                StoreProduct.store_id == store.id,
                StoreProduct.active.is_(True),
            )
            .order_by(Note.updated_at.desc(), Note.id.desc())
        ).all()
        my_note_products = [
            {
                "product_id": product.id,
                "product_name": product_name(product, lang_code),
                "brand": product.brand,
                "status": note.status,
            }
            for note, product in rows
        ]

    return {
        **_store_summary(store, lang_code, now_seoul()),
        "opening_hours": store.opening_hours or {},
        "product_count": product_count,
        "my_note_products": my_note_products,
    }


# 이 제품을 취급하는 매장 목록 (매장 목록과 같은 위치·영업 필터). 맨 위에 STOCK_NOT_GUARANTEED 안내
@router.get("/products/{product_id}/stores", response_model=StoreListResponse)
def list_product_stores(
    request: Request,
    product_id: str,
    filters: StoreFilters = Depends(store_filters),
    user: User | None = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    return _search_stores(request, db, user, filters, product_id)


# 판매처 상품 페이지 링크 (사용자가 판매처에서 재고를 확인하는 곳)
@router.get("/products/{product_id}/links", response_model=list[ProductLinkResponse])
def list_product_links(product_id: str, db: Session = Depends(get_db)):
    get_product_or_404(db, product_id)
    links = db.scalars(select(ProductLink).where(ProductLink.product_id == product_id).order_by(ProductLink.seller))
    now = now_seoul()
    return [
        {
            "id": link.id, "seller": link.seller, "url": link.url, "verified_at": link.verified_at,
            "is_stale": is_stale(link.verified_at, now), "external": True,
        }
        for link in links
    ]


# 외부 링크 클릭 기록 (집계용). user_id·IP는 저장하지 않고, 로그인했으면 언어·국가/지역만 남긴다
@router.post("/links/click", status_code=204, dependencies=LINK_CLICK_LIMITS)
def record_link_click(
    body: LinkClickRequest,
    user: User | None = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    product_id = body.product_id
    if body.link_type == LinkType.PRODUCT_LINK:
        is_link_id = body.target_id.isdigit() and len(body.target_id) <= 18   # SQLite 정수 범위 안
        link = db.get(ProductLink, int(body.target_id)) if is_link_id else None
        if link is None:
            raise AppError(ErrorCode.LINK_NOT_FOUND)
        product_id = link.product_id
    else:
        store = _store_or_404(db, body.target_id)
        url = {
            LinkType.STORE_PAGE: store.store_page_url,
            LinkType.MAP: store.map_url,
            LinkType.PHONE: store.phone,
        }[body.link_type]
        if not url:
            raise AppError(ErrorCode.LINK_NOT_FOUND)
        if product_id is not None:
            get_product_or_404(db, product_id)

    db.add(LinkClick(
        link_type=body.link_type.value,
        target_id=body.target_id,
        product_id=product_id,
        language=user.language if user else None,
        country=user.country if user else None,
    ))
    db.commit()
    return Response(status_code=204)
