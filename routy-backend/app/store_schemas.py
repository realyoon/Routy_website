# 매장·취급 제품·판매처 링크·링크 클릭 API의 요청/응답 형식.

from datetime import date
from enum import Enum

from pydantic import BaseModel, Field


class StoreType(str, Enum):
    HNB = "hnb"                # H&B 스토어
    BRAND = "brand"            # 브랜드 단독 매장
    DUTY_FREE = "duty_free"    # 면세점
    OTHER = "other"


# 상권 코드 (엑셀 '코드표'와 같은 값)
class Area(str, Enum):
    MYEONGDONG = "myeongdong"
    HONGDAE = "hongdae"
    SEONGSU = "seongsu"
    GANGNAM = "gangnam"
    SINSA = "sinsa"
    ITAEWON = "itaewon"
    DONGDAEMUN = "dongdaemun"
    INSADONG = "insadong"
    JAMSIL = "jamsil"
    YEOUIDO = "yeouido"
    OTHER = "other"


# 판매처 코드 (제품별 판매처 상품 페이지)
class Seller(str, Enum):
    OLIVEYOUNG = "oliveyoung"
    BRAND_OFFICIAL = "brand_official"
    OTHER = "other"


class LinkType(str, Enum):
    STORE_PAGE = "store_page"
    MAP = "map"
    PHONE = "phone"
    PRODUCT_LINK = "product_link"


# 거리 출처: walking = 길찾기 API 도보 경로 ("도보 5분"), straight = 직선거리만 ("직선 300m")
class DistanceSource(str, Enum):
    WALKING = "walking"
    STRAIGHT = "straight"


# 현재 위치 기준 반경 (m)
RADIUS_OPTIONS = (500, 1000, 3000)
DEFAULT_RADIUS = 1000

# 취급 매장 목록 위에 띄울 안내 문구 코드 (문구는 프론트가 언어별로 만든다)
STOCK_NOT_GUARANTEED = "STOCK_NOT_GUARANTEED"


# 외부 링크: 프론트는 새 탭으로 열고 "외부 사이트로 이동합니다"를 안내한다
class ExternalLink(BaseModel):
    type: LinkType
    url: str
    external: bool = True


# 매장 목록 한 줄
class StoreSummary(BaseModel):
    id: str
    name: str                          # 요청 언어 이름 (없으면 영어 → 한국어)
    name_ko: str
    store_type: str
    chain: str | None
    area: str
    address: str                       # 한국어 화면이면 한국어 주소, 그 외는 영어 주소(없으면 한국어)
    address_ko: str
    address_en: str | None
    latitude: float
    longitude: float
    distance_m: int | None             # 좌표를 보냈을 때만. 직선거리 (반경 검사·정렬 기준)
    distance_source: DistanceSource | None = None   # 좌표를 보냈을 때만. walking이면 도보 값이 있음
    walking_distance_m: int | None = None
    walking_minutes: int | None = None
    is_open_now: bool                  # 서울 시간 기준
    open_until: str | None             # 지금 적용되는 영업의 마감 시각 "02:00" (전날부터 이어지는 새벽 영업 포함), 닫혀 있으면 null
    today_hours: str | None            # 오늘 요일의 영업시간 "10:00-22:00", 휴무면 null
    phone: str | None                  # 국내 형식 "02-000-0001"
    phone_international: str | None    # 외국 유심 폰용 "+82-2-000-0001" (전국대표번호 15xx 등은 null)
    links: list[ExternalLink]          # 매장 페이지·지도 (있는 것만)
    in_store_stock_check: bool         # 매장 안 다국어 키오스크 등으로 직접 확인 가능
    tax_refund: bool
    languages_supported: list[str]
    source: str
    verified_at: date                  # 매장 정보를 직접 확인한 날짜
    is_stale: bool                     # verified_at이 90일 넘게 지남 → "확인한 지 오래됨"
    carry_verified_at: date | None = None   # 제품별 취급 매장 목록에서만: 이 제품 취급을 확인한 날짜
    carry_source: str | None = None
    carry_is_stale: bool | None = None      # 제품별 취급 매장 목록에서만: carry_verified_at이 90일 넘게 지남


class StoreListResponse(BaseModel):
    notice: str | None                 # 제품 기준으로 찾을 때 STOCK_NOT_GUARANTEED
    items: list[StoreSummary]
    total: int
    page: int
    size: int


# 매장 상세의 '내 노트의 관심 제품 중 이 매장 취급 제품' (쇼핑 루트 미리보기)
class StoreNoteProduct(BaseModel):
    product_id: str
    product_name: str
    brand: str
    status: str


class StoreDetail(StoreSummary):
    opening_hours: dict[str, str | None]    # {"mon": "10:00-22:00", ..., "sun": null}
    product_count: int                      # 취급 제품 수
    my_note_products: list[StoreNoteProduct] | None   # 비로그인이면 null


class ProductLinkResponse(BaseModel):
    id: int
    seller: str
    url: str
    verified_at: date
    is_stale: bool                     # verified_at이 90일 넘게 지남
    external: bool = True


class LinkClickRequest(BaseModel):
    link_type: LinkType
    target_id: str = Field(min_length=1, max_length=20)   # 매장 링크면 store_id, 판매처 링크면 링크 id
    product_id: str | None = Field(None, max_length=64)
