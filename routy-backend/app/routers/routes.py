# 쇼핑 루트 API (로그인 필요): 고른 제품(최대 10개)을 살 매장 조합(최대 5곳)과 도보 방문 순서를 계산하고 저장한다.
# 매장 조합·순서는 추정 도보로 고르고(API 0건), 정해진 순서만 실제 도보 경로(confirm_route)로 확인한다.

from dataclasses import dataclass
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends
from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from app.catalog import product_name, request_lang
from app.config import (
    ROUTE_DWELL_MINUTES,
    ROUTE_MAX_DEPARTURE_HOURS,
    ROUTE_MAX_SAVED,
    ROUTE_MAX_STORES,
    STORE_WALK_CACHE_HOURS,
)
from app.database import get_db
from app.errors import AppError, ErrorCode
from app.models import Product, Route, Store, StoreProduct, User
from app.rate_limit import ROUTE_PREVIEW_LIMITS
from app.route_quota import QuotaKind, spend_route_quota
from app.route_schemas import (
    LegSource,
    Priority,
    RouteCreateRequest,
    RouteListItem,
    RouteRefreshRequest,
    RouteResponse,
)
from app.route_walks import confirm_route_timed, estimate_between
from app.routers.stores import _store_summary
from app.routes_planner import (
    NICE,
    NOT_IN_ROUTE,
    NOT_OPEN_YET,
    Candidate,
    PlanError,
    check_products,
    choose_candidates,
    entry_time,
    multi_product_stores,
    open_windows,
    opens_later_today,
    plan_route,
    too_early_after_route,
)
from app.schemas import DbId, Language, MessageResponse
from app.security import as_utc, get_current_user
from app.store_schemas import STOCK_NOT_GUARANTEED
from app.stores import SEOUL, is_stale, now_seoul, open_until

router = APIRouter(prefix="/routes", tags=["routes"])

DEPARTURE_PAST_GRACE = timedelta(minutes=10)     # 기기 시계 차이: 10분 전까지는 '지금'으로 받아 준다
PLAN_ERRORS = {"TOO_MANY_STORES": ErrorCode.ROUTE_TOO_MANY_STORES, "NO_OPEN_ORDER": ErrorCode.ROUTE_NO_OPEN_ORDER}


# TMAP 값 기간 제한: confirmed_at부터 23시간이 지난 walk_m·walk_minutes·walk_path·confirmed_at은 쓰지 않고 지운다
def _walk_cutoff() -> datetime:
    return datetime.now(timezone.utc) - timedelta(hours=STORE_WALK_CACHE_HOURS)


def _walk_alive(leg: dict, cutoff: datetime) -> bool:
    return leg.get("walk_m") is not None and leg.get("confirmed_at") is not None and (
        datetime.fromisoformat(leg["confirmed_at"]) >= cutoff
    )


# 서버가 켜질 때(user_id 없음)와 루트 조회·생성 때(그 사용자 것만). 바꾼 루트 수를 돌려주고 commit은 부른 쪽이 한다
def purge_expired_route_walks(db: Session, user_id: int | None = None) -> int:
    query = select(Route)
    if user_id is not None:
        query = query.where(Route.user_id == user_id)
    cutoff, changed = _walk_cutoff(), 0
    for route in db.scalars(query):
        expired = [leg for leg in route.legs if leg.get("confirmed_at") is not None and not _walk_alive(leg, cutoff)]
        if expired:
            route.legs = [
                {**leg, "walk_m": None, "walk_minutes": None, "walk_path": None, "confirmed_at": None}
                if leg in expired else leg
                for leg in route.legs
            ]
            changed += 1
    return changed


def _purge_and_commit(db: Session, user: User) -> None:
    if purge_expired_route_walks(db, user.id):
        db.commit()


# 입력 검사
# 출발 시각은 분 단위로 자른다 (도착·출발 시각이 "11:04"처럼 딱 떨어지게)
def _minute(value: datetime) -> datetime:
    return value.replace(second=0, microsecond=0)


def _departure(value: datetime | None, now: datetime) -> datetime:
    if value is None:
        return _minute(now)
    if value.tzinfo is None:
        value = value.replace(tzinfo=SEOUL)
    value = value.astimezone(SEOUL)
    if value < now - DEPARTURE_PAST_GRACE or value > now + timedelta(hours=ROUTE_MAX_DEPARTURE_HOURS):
        raise AppError(ErrorCode.VALIDATION_ERROR, f"departure_at은 지금부터 {ROUTE_MAX_DEPARTURE_HOURS}시간 안이어야 합니다")
    return _minute(max(value, now))


def _products_or_404(db: Session, product_ids: list[str]) -> dict[str, Product]:
    products = {product.id: product for product in db.scalars(select(Product).where(Product.id.in_(product_ids)))}
    missing = [product_id for product_id in product_ids if product_id not in products]
    if missing:
        raise AppError(ErrorCode.PRODUCT_NOT_FOUND, extra={"product_ids": missing})
    return products


def _route_or_404(db: Session, user: User, route_id: int) -> Route:
    route = db.get(Route, route_id)
    if route is None or route.user_id != user.id:      # 남의 루트도 없는 루트로 본다
        raise AppError(ErrorCode.ROUTE_NOT_FOUND)
    return route


# 요청 제품을 1개 이상 취급하는 운영 중 매장 (취급 중단은 뺀다)
def _carrying_stores(db: Session, product_ids: list[str]) -> tuple[dict[str, Store], list[Candidate]]:
    rows = db.execute(
        select(Store, StoreProduct.product_id)
        .join(StoreProduct, StoreProduct.store_id == Store.id)
        .where(StoreProduct.product_id.in_(product_ids), StoreProduct.active.is_(True), Store.active.is_(True))
    ).all()
    stores: dict[str, Store] = {}
    carried: dict[str, set[str]] = {}
    for store, product_id in rows:
        stores[store.id] = store
        carried.setdefault(store.id, set()).add(product_id)
    candidates = [
        Candidate(store.id, (store.latitude, store.longitude), store.opening_hours or {}, frozenset(carried[store.id]))
        for store in stores.values()
    ]
    return stores, candidates


# NOT_OPEN_YET이면 opens_at(그날 가장 빨리 여는 취급 매장의 오픈 시각)을 붙인다 → "10:00 이후로 출발 시각을 바꿔 보세요"
def _opens_at(opens_at: dict[str, datetime], product_id: str) -> dict:
    return {"opens_at": opens_at[product_id].isoformat()} if product_id in opens_at else {}


def _unavailable(
    products: dict[str, Product], reasons: dict[str, str], opens_at: dict[str, datetime], product_ids: list[str], lang: str
) -> list[dict]:
    # 이유가 없는 제품은 지금 로직에선 나올 수 없지만, 나중에 바뀌어도 500이 되지 않게 NOT_OPEN_YET으로 둔다
    return [
        {"product_id": product_id, "name": product_name(products[product_id], lang),
         "reason": reasons.get(product_id, NOT_OPEN_YET),
         **_opens_at(opens_at, product_id)}
        for product_id in product_ids
    ]


# 매장 수 제한 등으로 루트에 못 넣은 있으면 사기 제품의 이유
# 아직 안 연 제품(pending)은 루트 마지막 매장 다음에 가도 30분 넘게 일찍 도착하면 NOT_OPEN_YET, 아니면 NOT_IN_ROUTE
def _left_out(product_id: str, plan, picks: dict, departure: datetime, pending: set[str]) -> dict:
    item = {"product_id": product_id, "priority": NICE, "reason": NOT_IN_ROUTE}
    if product_id in pending:
        opens = too_early_after_route(plan, picks.get(product_id, []), departure)
        if opens is not None:
            item.update(reason=NOT_OPEN_YET, opens_at=opens.isoformat())
    return item


def _path_json(path) -> list[list[float]] | None:
    return [list(point) for point in path] if path else None


# 실제 경로 확인 → (저장할 구간 목록, 현재 위치 → 첫 매장 경로)
# confirmed_at은 그 값을 받은 시각 (캐시에서 꺼냈으면 캐시에 넣은 시각, 새로 불렀으면 지금). 23시간 기간 제한을 여기부터 센다
# 첫 구간 경로는 첫 점이 사실상 사용자 위치라 저장하지 않고(walk_path는 항상 None) 이번 응답에만 넣는다
def _confirmed_legs(
    db: Session, origin: tuple[float, float], stores: list[Store]
) -> tuple[list[dict], list[list[float]] | None]:
    if not 1 <= len(stores) <= ROUTE_MAX_STORES or len({store.id for store in stores}) != len(stores):
        raise AppError(ErrorCode.ROUTE_NO_OPEN_ORDER)     # 계산 결과로는 나올 수 없지만 500이 되지 않게
    routes = confirm_route_timed(db, origin, stores)
    points = [origin] + [(store.latitude, store.longitude) for store in stores]
    legs, origin_path = [], None
    for index, (store, route) in enumerate(zip(stores, routes)):
        estimate = estimate_between(points[index], points[index + 1])
        leg = {
            "from": "origin" if index == 0 else stores[index - 1].id, "to": store.id,
            "est_m": estimate.distance_m, "est_minutes": estimate.minutes,
            "walk_m": None, "walk_minutes": None, "walk_path": None, "confirmed_at": None,
        }
        if route is not None:
            walk, fetched_at = route
            leg.update(walk_m=walk.distance_m, walk_minutes=walk.minutes, confirmed_at=fetched_at.isoformat())
            if index == 0:
                origin_path = _path_json(walk.path)
            else:
                leg["walk_path"] = _path_json(walk.path)
        legs.append(leg)
    return legs, origin_path


# 응답 만들기 (POST·GET 상세·refresh 공통)
# 도착 = 앞 매장 출발 + 도보 / 입장 = 도착 또는 30분 안의 오픈 시각 / 출발 = 입장 + 20분. 23시간 지난 TMAP 값은 추정값으로 보여준다
# origin_path: 방금 확인한 현재 위치 → 첫 매장 경로 (만들기·새로고침 응답에서만. 저장하지 않으므로 다시 열면 null)
def _route_response(db: Session, route: Route, lang: str, origin_path: list[list[float]] | None = None) -> dict:
    now = now_seoul()
    cutoff = _walk_cutoff()
    store_ids = route.stop_store_ids
    product_ids = [item["product_id"] for item in route.product_plan + route.skipped]
    stores = {store.id: store for store in db.scalars(select(Store).where(Store.id.in_(store_ids)))}
    products = {product.id: product for product in db.scalars(select(Product).where(Product.id.in_(product_ids)))}
    carries = {
        (carry.store_id, carry.product_id): carry
        for carry in db.scalars(
            select(StoreProduct).where(StoreProduct.store_id.in_(store_ids), StoreProduct.product_id.in_(product_ids))
        )
    }

    departure = as_utc(route.departure_at).astimezone(SEOUL)
    moment, stops, legs, warnings = departure, [], [], []
    total_walk_m = total_walk_minutes = 0
    for order, (store_id, leg) in enumerate(zip(store_ids, route.legs), start=1):
        alive = _walk_alive(leg, cutoff)
        walk_m = leg["walk_m"] if alive else leg["est_m"]
        walk_minutes = leg["walk_minutes"] if alive else leg["est_minutes"]
        path = (origin_path if order == 1 else leg.get("walk_path")) if alive else None
        legs.append({
            "from": leg["from"], "to": leg["to"], "walk_m": walk_m, "walk_minutes": walk_minutes,
            "source": LegSource.WALKING if alive else LegSource.ESTIMATE,
            "confirmed_at": leg["confirmed_at"] if alive else None,
            "path": path or None,
        })
        total_walk_m += walk_m
        total_walk_minutes += walk_minutes

        store = stores[store_id]
        hours = store.opening_hours or {}
        windows = open_windows(hours, departure)
        arrive = moment + timedelta(minutes=walk_minutes)
        enter = entry_time(windows, arrive)
        if enter is None:       # 실제 도보가 추정과 달라 영업시간에 걸림 (순서는 다시 짜지 않음)
            opens = opens_later_today(windows, arrive)
            if opens is not None:   # 30분 넘게 일찍 도착: 경고하고, 시간표는 실제 오픈 시각부터 이어 간다
                warnings.append({"code": "NOT_OPEN_YET", "store_id": store_id, "opens_at": opens})
                enter = opens
            else:
                warnings.append({"code": "CLOSES_SOON", "store_id": store_id, "open_until": open_until(hours, arrive)})
                enter = arrive
        leave = enter + timedelta(minutes=ROUTE_DWELL_MINUTES)
        moment = leave
        closing = open_until(hours, enter)
        if not store.active:
            warnings.append({"code": "STORE_CLOSED_PERMANENTLY", "store_id": store_id})
        if is_stale(store.verified_at, now):
            warnings.append({"code": "STALE_INFO", "store_id": store_id})

        stop_products = []
        for item in route.product_plan:
            if item["store_id"] != store_id:
                continue
            product, carry = products[item["product_id"]], carries.get((store_id, item["product_id"]))
            if carry is None or not carry.active:
                warnings.append({"code": "NO_LONGER_CARRIED", "store_id": store_id, "product_id": product.id})
            elif is_stale(carry.verified_at, now):
                warnings.append({"code": "STALE_INFO", "store_id": store_id, "product_id": product.id})
            stop_products.append({
                "product_id": product.id, "name": product_name(product, lang), "brand": product.brand,
                "priority": item["priority"],
                "carry_verified_at": carry.verified_at if carry else None,
                "carry_is_stale": is_stale(carry.verified_at, now) if carry else None,
            })
        stops.append({
            "order": order, "store": _store_summary(store, lang, now),
            "arrive_at": arrive, "enter_at": enter, "wait_minutes": round((enter - arrive).total_seconds() / 60),
            "leave_at": leave, "open_until": closing, "products": stop_products,
        })

    return {
        "id": route.id,
        "created_at": as_utc(route.created_at),
        "departure_at": departure,
        # 첫 매장 앞에서 기다리지 않게 늦춰서 나가도 되는 시각 (기다림이 없으면 departure_at과 같음)
        "recommended_departure_at": departure + timedelta(minutes=stops[0]["wait_minutes"] if stops else 0),
        "notice": STOCK_NOT_GUARANTEED,
        "total_minutes": round((moment - departure).total_seconds() / 60),
        "total_walk_minutes": total_walk_minutes,
        "total_walk_m": total_walk_m,
        "stops": stops,
        "legs": legs,
        "path_provider": "TMAP" if any(leg["path"] for leg in legs) else None,
        "skipped_products": [
            {**item, "name": product_name(products[item["product_id"]], lang)} for item in route.skipped
        ],
        "warnings": warnings,
    }


# 루트 만들기: 입력 검사 → 하루 횟수 → 살 수 없는 제품 검사 → 조합·순서 → 실제 경로 확인 → 저장
@router.post("", response_model=RouteResponse, status_code=201)
def create_route(
    body: RouteCreateRequest,
    lang: Language | None = None,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    # 1) 입력 검사 (여기서 실패하면 하루 횟수에 넣지 않는다)
    now = now_seoul()
    departure = _departure(body.departure_at, now)
    lang_code = request_lang(lang, user)
    product_ids = [item.product_id for item in body.products]
    products = _products_or_404(db, product_ids)
    with spend_route_quota(db, user, QuotaKind.CREATE):
        return _plan_and_save(db, user, body, departure, products, lang_code)


# 로그인 없이 루트 미리보기: 계산·실제 경로 확인은 만들기와 같고, 저장하지 않는다
# 하루 횟수는 계정이 없어 IP 기준 요청 제한(ROUTE_PREVIEW_LIMITS)으로 대신한다. 응답의 id는 null
@router.post("/preview", response_model=RouteResponse, dependencies=ROUTE_PREVIEW_LIMITS)
def preview_route(
    body: RouteCreateRequest,
    lang: Language | None = None,
    db: Session = Depends(get_db),
):
    now = now_seoul()
    departure = _departure(body.departure_at, now)
    lang_code = request_lang(lang, None)
    products = _products_or_404(db, [item.product_id for item in body.products])
    planned = _plan(db, body, departure, products, lang_code)
    route = Route(
        id=None,
        user_id=None,
        departure_at=departure.astimezone(timezone.utc),
        stop_store_ids=planned.stop_store_ids,
        product_plan=planned.product_plan,
        skipped=planned.skipped,
        legs=planned.legs,
        created_at=datetime.now(timezone.utc),
    )
    return _route_response(db, route, lang_code, planned.origin_path)


@dataclass
class _Planned:
    stop_store_ids: list[str]
    product_plan: list[dict]
    skipped: list[dict]
    legs: list[dict]
    origin_path: list[list[float]] | None


# 계산(2~5) → 실제 경로 확인(6) → 저장(7). 하루 횟수를 쓴 뒤에 부른다
def _plan_and_save(
    db: Session, user: User, body: RouteCreateRequest, departure: datetime, products: dict[str, Product], lang_code: str
) -> dict:
    planned = _plan(db, body, departure, products, lang_code)

    # 7) 저장 + 오래된 TMAP 값 지우기 + 최근 10개만 남기기. 현재 위치 좌표는 저장하지 않는다
    purge_expired_route_walks(db, user.id)
    route = Route(
        user_id=user.id,
        departure_at=departure.astimezone(timezone.utc),
        stop_store_ids=planned.stop_store_ids,
        product_plan=planned.product_plan,
        skipped=planned.skipped,
        legs=planned.legs,
    )
    db.add(route)
    db.flush()
    keep = db.scalars(
        select(Route.id).where(Route.user_id == user.id)
        .order_by(Route.created_at.desc(), Route.id.desc()).limit(ROUTE_MAX_SAVED)
    ).all()
    db.execute(delete(Route).where(Route.user_id == user.id, Route.id.not_in(keep)))
    db.commit()
    db.refresh(route)
    return _route_response(db, route, lang_code, planned.origin_path)


# 계산(2~5) → 실제 경로 확인(6). 저장은 부른 쪽이 한다 (만들기는 저장, 미리보기는 저장하지 않음)
def _plan(
    db: Session, body: RouteCreateRequest, departure: datetime, products: dict[str, Product], lang_code: str
) -> _Planned:
    product_ids = [item.product_id for item in body.products]
    must = [item.product_id for item in body.products if item.priority == Priority.MUST]
    nice = [item.product_id for item in body.products if item.priority == Priority.NICE]
    priority = {item.product_id: item.priority.value for item in body.products}

    # 2·3) 후보 매장 + 살 수 없는 제품 검사 (API 0건)
    origin = (body.lat, body.lng)
    store_rows, stores = _carrying_stores(db, product_ids)
    picks, reasons, opens_at = check_products(must + nice, stores, origin, departure)
    must_missing = [product_id for product_id in must if product_id in reasons]
    if must_missing:
        raise AppError(ErrorCode.ROUTE_PRODUCTS_UNAVAILABLE,
                       extra={"products": _unavailable(products, reasons, opens_at, must_missing, lang_code)})
    nice_ok = [product_id for product_id in nice if product_id not in reasons]
    if not must and not nice_ok:
        raise AppError(ErrorCode.ROUTE_PRODUCTS_UNAVAILABLE,
                       extra={"products": _unavailable(products, reasons, opens_at, nice, lang_code)})
    # 바로 가면 30분 넘게 기다려야 하는 제품: 다른 매장을 먼저 들르면 될 수도 있어서 일단 계산에 넣는다
    pending = {product_id for product_id in opens_at if product_id not in reasons}

    # 4·5) 매장 조합 + 순서 + 제품 배정 (API 0건)
    candidates = choose_candidates(
        picks, must + nice_ok, multi_product_stores(stores, must + nice_ok, origin, departure)
    )
    try:
        plan = plan_route(candidates, must, nice_ok, origin, departure)
    except PlanError as error:
        pending_must = [product_id for product_id in must if product_id in pending]
        if error.code == "NO_OPEN_ORDER" and (pending_must or not must):
            # 영업시간 안에 도는 순서가 없음 → 바로는 못 사는 제품을 NOT_OPEN_YET(+opens_at)으로 안내
            # 대상: 아직 안 연 꼭 사기 제품, 없으면 있으면 사기 제품 전부
            targets = pending_must or nice
            labels = {**reasons, **dict.fromkeys(pending, NOT_OPEN_YET)}
            raise AppError(ErrorCode.ROUTE_PRODUCTS_UNAVAILABLE,
                           extra={"products": _unavailable(products, labels, opens_at, targets, lang_code)}) from None
        extra = dict(error.extra)
        if "product_ids" in extra:
            extra["products"] = [
                {"product_id": product_id, "name": product_name(products[product_id], lang_code)}
                for product_id in extra.pop("product_ids")
            ]
        raise AppError(PLAN_ERRORS[error.code], extra=extra) from None

    skipped = [
        {"product_id": product_id, "priority": NICE, "reason": reasons[product_id], **_opens_at(opens_at, product_id)}
        for product_id in nice if product_id in reasons
    ] + [
        _left_out(product_id, plan, picks, departure, pending) for product_id in plan.not_in_route
    ]

    # 6) 실제 경로 확인 (요청 세션에 쓰기 전에 부른다: SQLite 잠금)
    route_stores = [store_rows[candidate.id] for candidate in plan.stores]
    legs, origin_path = _confirmed_legs(db, origin, route_stores)
    return _Planned(
        stop_store_ids=[store.id for store in route_stores],
        product_plan=[
            {"product_id": product_id, "priority": priority[product_id], "store_id": store_id}
            for product_id, store_id in plan.assignments.items()
        ],
        skipped=skipped,
        legs=legs,
        origin_path=origin_path,
    )


# 내 루트 목록 (최신순, 최대 10개)
@router.get("", response_model=list[RouteListItem])
def list_routes(
    lang: Language | None = None,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    _purge_and_commit(db, user)
    lang_code = request_lang(lang, user)
    routes = db.scalars(
        select(Route).where(Route.user_id == user.id).order_by(Route.created_at.desc(), Route.id.desc())
    ).all()
    items = []
    for route in routes:
        detail = _route_response(db, route, lang_code)
        items.append({
            "id": route.id,
            "created_at": detail["created_at"],
            "departure_at": detail["departure_at"],
            "stores": [{"id": stop["store"]["id"], "name": stop["store"]["name"]} for stop in detail["stops"]],
            "product_count": len(route.product_plan),
            "total_minutes": detail["total_minutes"],
        })
    return items


# 내 루트 상세
@router.get("/{route_id}", response_model=RouteResponse)
def get_route(
    route_id: DbId,
    lang: Language | None = None,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    route = _route_or_404(db, user, route_id)
    _purge_and_commit(db, user)
    return _route_response(db, route, request_lang(lang, user))


# 출발 전 새로고침: 지금 시각·현재 위치로 다시 확인한다. 순서·제품 배정은 바꾸지 않는다
# 매장↔매장 구간은 DB 캐시가 살아 있으면 API 0건 → 보통 "현재 위치 → 첫 매장" 1건만 부른다
@router.post("/{route_id}/refresh", response_model=RouteResponse)
def refresh_route(
    route_id: DbId,
    body: RouteRefreshRequest,
    lang: Language | None = None,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    _route_or_404(db, user, route_id)
    with spend_route_quota(db, user, QuotaKind.REFRESH):
        route = _route_or_404(db, user, route_id)
        stores = {store.id: store for store in db.scalars(select(Store).where(Store.id.in_(route.stop_store_ids)))}
        legs, origin_path = _confirmed_legs(
            db, (body.lat, body.lng), [stores[store_id] for store_id in route.stop_store_ids]
        )

        purge_expired_route_walks(db, user.id)
        route.departure_at = _minute(now_seoul()).astimezone(timezone.utc)
        route.legs = legs
        db.commit()
        db.refresh(route)
        return _route_response(db, route, request_lang(lang, user), origin_path)


@router.delete("/{route_id}", response_model=MessageResponse)
def delete_route(
    route_id: DbId,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    route = _route_or_404(db, user, route_id)
    db.delete(route)
    db.commit()
    return {"message": "루트를 삭제했습니다"}

