# 쇼핑 루트 API의 요청/응답 형식. 현재 위치(lat·lng)는 계산에만 쓰고 저장하지 않는다.

from datetime import date, datetime
from enum import Enum
from typing import Literal

from pydantic import BaseModel, Field, field_validator

from app.config import ROUTE_MAX_PRODUCTS
from app.store_schemas import StoreSummary


class Priority(str, Enum):
    MUST = "MUST"      # 꼭 사기: 살 수 없으면 루트를 짜지 않는다
    NICE = "NICE"      # 있으면 사기: 살 수 없으면 빼고 짠다 (skipped_products)


class LegSource(str, Enum):
    WALKING = "walking"      # 길찾기 API(TMAP) 도보 경로
    ESTIMATE = "estimate"    # 추정 (직선 × 1.3, 시속 4km)


class RouteProductRequest(BaseModel):
    product_id: str = Field(min_length=1, max_length=64)
    priority: Priority = Priority.MUST


class RouteCreateRequest(BaseModel):
    lat: float = Field(ge=-90, le=90)
    lng: float = Field(ge=-180, le=180)
    products: list[RouteProductRequest] = Field(min_length=1, max_length=ROUTE_MAX_PRODUCTS)
    departure_at: datetime | None = None     # 없으면 지금. 시간대가 없으면 서울 시간으로 본다. 지금부터 72시간 안

    @field_validator("products")
    @classmethod
    def no_duplicates(cls, products: list[RouteProductRequest]):
        ids = [product.product_id for product in products]
        if len(set(ids)) != len(ids):
            raise ValueError("같은 제품이 두 번 들어 있습니다")
        return products


class RouteRefreshRequest(BaseModel):
    lat: float = Field(ge=-90, le=90)
    lng: float = Field(ge=-180, le=180)


class RouteStopProduct(BaseModel):
    product_id: str
    name: str
    brand: str
    priority: Priority
    carry_verified_at: date | None       # 이 매장의 취급을 직접 확인한 날
    carry_is_stale: bool | None          # 확인한 지 90일 넘음


class RouteStop(BaseModel):
    order: int                           # 1부터
    store: StoreSummary                  # 매장 목록과 같은 형식 (is_open_now·open_until은 지금 기준)
    arrive_at: datetime                  # 예상 도착 (서울 시간)
    enter_at: datetime                   # 들어가는 시각: 영업 중이면 도착 시각, 아직 안 열었으면 오픈 시각 (최대 30분 대기)
    wait_minutes: int                    # 오픈까지 기다리는 시간 → "10:00 오픈까지 12분 대기"
    leave_at: datetime                   # 들어간 뒤 20분 머물고 출발
    open_until: str | None               # 들어가는 시각에 적용되는 마감 "22:00", 그때 닫혀 있으면 null
    products: list[RouteStopProduct]


class RouteLeg(BaseModel):
    from_: str = Field(alias="from")     # "origin"(현재 위치) 또는 store_id
    to: str
    walk_m: int
    walk_minutes: int
    source: LegSource
    confirmed_at: datetime | None        # source=walking일 때만
    # 지도용 실제 도보 경로 [[위도, 경도], ...] (from → to 방향). null이면 두 매장 좌표를 점선으로 잇는다
    # null: 추정값, 23시간 지남, TMAP이 선을 안 줌, 현재 위치 → 첫 매장 구간을 다시 열었을 때(저장하지 않음)
    path: list[tuple[float, float]] | None = None

    model_config = {"populate_by_name": True}


class SkippedProduct(BaseModel):
    product_id: str
    name: str
    priority: Priority
    reason: str                          # NO_STORE · TOO_FAR · CLOSED · NOT_OPEN_YET · NOT_IN_ROUTE
    opens_at: datetime | None = None     # NOT_OPEN_YET: 그날 가장 빨리 여는 취급 매장의 오픈 시각


class RouteWarning(BaseModel):
    code: str                            # CLOSES_SOON · NOT_OPEN_YET · STALE_INFO · STORE_CLOSED_PERMANENTLY · NO_LONGER_CARRIED
    store_id: str
    product_id: str | None = None        # 제품 취급 정보에 대한 경고일 때
    open_until: str | None = None        # CLOSES_SOON: 도착 시각에 적용되는 마감 (닫혀 있으면 null)
    opens_at: datetime | None = None     # NOT_OPEN_YET: 30분 넘게 기다려야 하는 오픈 시각


class RouteResponse(BaseModel):
    id: int | None                       # 저장하지 않은 미리보기(POST /routes/preview)면 null
    created_at: datetime
    departure_at: datetime
    recommended_departure_at: datetime   # 첫 매장 앞에서 기다리지 않게 늦춰 나가도 되는 시각 (기다림이 없으면 departure_at과 같음)
    notice: str                          # STOCK_NOT_GUARANTEED (재고를 보장하지 않음)
    total_minutes: int                   # 도보 + 머무는 시간
    total_walk_minutes: int
    total_walk_m: int
    stops: list[RouteStop]
    legs: list[RouteLeg]
    path_provider: Literal["TMAP"] | None = None   # legs[].path가 하나라도 있으면 "TMAP" (지도 출처 표기용)
    skipped_products: list[SkippedProduct]
    warnings: list[RouteWarning]


class RouteListStore(BaseModel):
    id: str
    name: str


class RouteListItem(BaseModel):
    id: int
    created_at: datetime
    departure_at: datetime
    stores: list[RouteListStore]         # 방문 순서
    product_count: int                   # 루트에서 사는 제품 수
    total_minutes: int
