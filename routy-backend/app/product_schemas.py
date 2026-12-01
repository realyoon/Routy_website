# 제품·노트·후기 API의 요청/응답 형식.

from datetime import datetime
from enum import Enum
from typing import Annotated

from pydantic import BaseModel, Field, StringConstraints, model_validator

from app.models import NoteStatus


class Category(str, Enum):
    TONER = "toner"
    ESSENCE_SERUM = "essence_serum"
    AMPOULE = "ampoule"
    LOTION = "lotion"
    CREAM = "cream"
    SUNSCREEN = "sunscreen"
    CLEANSER = "cleanser"
    MASK = "mask"
    BASE_MAKEUP = "base_makeup"
    LIP = "lip"
    OTHER = "other"


class ProductSort(str, Enum):
    RECOMMENDED = "recommended"   # 민감도 반영(자극 점수 낮은 순) → 후기 많은 순 → 평점 순
    RATING = "rating"
    REVIEWS = "reviews"
    PRICE_ASC = "price_asc"
    PRICE_DESC = "price_desc"
    NEWEST = "newest"


class ReviewSort(str, Enum):
    NEWEST = "newest"
    RATING_HIGH = "rating_high"
    RATING_LOW = "rating_low"


ReviewContent = Annotated[str, StringConstraints(strip_whitespace=True, min_length=20, max_length=1000)]
PhotoIds = Annotated[list[Annotated[str, StringConstraints(pattern=r"^[0-9a-f]{32}$")]], Field(max_length=5)]
Memo = Annotated[str, StringConstraints(strip_whitespace=True, max_length=500)]
Rating = Annotated[int, Field(ge=1, le=5)]


# 평점 요약
class RatingSummary(BaseModel):
    average: float | None
    count: int
    distribution: dict[str, int]   # {"1": 0, ..., "5": 3}


# 제품 목록 한 줄
class ProductSummary(BaseModel):
    id: str
    brand: str
    name: str                      # 요청 언어의 이름 (없으면 영어 → 한국어)
    name_ko: str
    category: str
    volume: str | None
    price_krw: int | None
    skin_types: list[str]
    claims: list[str]
    rating_average: float | None
    review_count: int
    store_count: int               # 이 제품을 취급하는 매장 수 (재고가 아니라 취급 정보)
    ingredients_verified: bool     # 전성분 확인 여부 (미확인이면 성분 필터에서 제외됨)
    contains_avoided: list[str]    # 이 제품에 든 '피하고 싶은 성분' (제외하지 않을 때 경고용)


class ProductListResponse(BaseModel):
    items: list[ProductSummary]
    total: int
    page: int
    size: int


# 제품 상세의 성분 한 줄
class IngredientItem(BaseModel):
    name: str                      # 전성분 원문 표기
    display_name: str              # 요청 언어 이름 (사전에 없으면 원문)
    function: str | None
    avoid_code: str | None
    irritation: int | None         # 사전에 없으면 null
    soothing: bool
    in_dictionary: bool
    avoided: bool                  # 내가 피하고 싶은 성분이면 true


class ProductDetail(ProductSummary):
    name_en: str | None
    name_ja: str | None
    name_zh_cn: str | None
    name_zh_tw: str | None
    full_ingredients: str | None
    ingredients: list[IngredientItem]
    rating: RatingSummary
    source: str | None
    collected_at: str | None
    my_note_status: str | None     # 로그인했을 때 내 노트 상태
    my_review_id: int | None


# 노트
class NoteUpsertRequest(BaseModel):
    status: NoteStatus | None = None   # 안 보내면 기존 상태 유지 (새로 저장할 때는 INTERESTED)
    memo: Memo | None = None           # 안 보내면 기존 메모 유지


class NoteResponse(BaseModel):
    product_id: str
    product_name: str
    brand: str
    category: str
    price_krw: int | None
    status: str
    memo: str
    has_review: bool
    created_at: datetime
    updated_at: datetime


# 후기
class ReviewCreateRequest(BaseModel):
    rating: Rating
    content: ReviewContent
    photo_ids: PhotoIds = []           # 먼저 POST /review-photos로 올린 사진 id (보낸 순서대로 보임)


class ReviewUpdateRequest(BaseModel):
    rating: Rating | None = None
    content: ReviewContent | None = None
    photo_ids: PhotoIds | None = None  # 보내면 이 목록으로 바꿈 (빠진 사진은 삭제), 안 보내면 그대로

    @model_validator(mode="after")
    def not_null(self):
        for name in ("rating", "content", "photo_ids"):
            if name in self.model_fields_set and getattr(self, name) is None:
                raise ValueError(f"{name}은(는) 비울 수 없습니다")
        return self


class ReviewPhotoResponse(BaseModel):
    id: str
    url: str                       # 서버 주소 뒤에 붙여서 쓴다 (예: /review-photos/abc...)
    width: int
    height: int


class ReviewResponse(BaseModel):
    id: int
    product_id: str
    author: str                    # 아이디 앞쪽 절반(최대 4자) + *** (예: rou***)
    rating: int
    content: str
    language: str
    country: str
    age_group: str
    skin_type: str | None
    verified: bool                 # 작성자가 노트에서 '구매함·사용 중·다 씀'으로 표시했으면 true (본인 표시, 구매 인증 아님)
    photos: list[ReviewPhotoResponse]
    is_mine: bool
    created_at: datetime
    updated_at: datetime


class ReviewListResponse(BaseModel):
    items: list[ReviewResponse]
    total: int
    page: int
    size: int
    summary: RatingSummary         # 필터를 적용한 후기들의 평점 요약
