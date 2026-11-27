# DB 테이블 정의: 회원·인증, 제품·성분, 노트·후기, 매장·취급·링크, 쇼핑 루트

from datetime import date, datetime, timezone
from enum import Enum

from sqlalchemy import JSON, Date, DateTime, ForeignKey, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from app.database import Base


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


# 인증 코드의 용도 (회원가입 / 비밀번호 재설정 / 이메일 변경)
class VerificationPurpose(str, Enum):
    SIGNUP = "signup"
    PASSWORD_RESET = "password_reset"
    EMAIL_CHANGE = "email_change"


# 회원 테이블
class User(Base):
    __tablename__ = "users"
    __table_args__ = {"sqlite_autoincrement": True}

    # 계정 정보
    id: Mapped[int] = mapped_column(primary_key=True)
    username: Mapped[str] = mapped_column(String(20), unique=True, index=True)
    email: Mapped[str] = mapped_column(String(254), unique=True, index=True)
    password_hash: Mapped[str] = mapped_column(String(60))
    country: Mapped[str] = mapped_column(String(10), default="other")
    language: Mapped[str] = mapped_column(String(10))
    age_group: Mapped[str] = mapped_column(String(10))
    # 피부 정보 (선택 입력): 피부 타입, 민감도(추천 순위 조정), 피하고 싶은 성분(추천에서 제외)
    skin_type: Mapped[str | None] = mapped_column(String(20))
    sensitivity: Mapped[str] = mapped_column(String(10), default="NONE")
    avoided_ingredients: Mapped[list[str]] = mapped_column(JSON, default=list)
    # 보안: 토큰 무효화 버전, 로그인 실패 횟수와 잠금 시각
    is_email_verified: Mapped[bool] = mapped_column(default=False)
    token_version: Mapped[int] = mapped_column(default=0)
    failed_login_attempts: Mapped[int] = mapped_column(default=0)
    locked_until: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    # 약관·개인정보 동의 기록 (동의한 시각, 선택 동의는 안 했으면 비어 있음)
    terms_version: Mapped[str] = mapped_column(String(20))
    terms_agreed_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    privacy_version: Mapped[str] = mapped_column(String(20))
    privacy_agreed_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    age_confirmed_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    sensitive_info_agreed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    marketing_agreed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now)

    # 동의 여부 등을 True/False로 바로 꺼내 쓰기 위한 편의 속성
    @property
    def sensitive_info_agreed(self) -> bool:
        return self.sensitive_info_agreed_at is not None

    @property
    def marketing_agreed(self) -> bool:
        return self.marketing_agreed_at is not None

    @property
    def has_sensitive_info(self) -> bool:
        return bool(self.avoided_ingredients) or self.sensitivity != "NONE"


# 이메일 인증 코드 테이블 (이메일+용도 조합당 1건만 유지)
class EmailVerification(Base):
    __tablename__ = "email_verifications"
    __table_args__ = (UniqueConstraint("email", "purpose", name="uq_email_purpose"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    email: Mapped[str] = mapped_column(String(254), index=True)
    purpose: Mapped[str] = mapped_column(String(20))
    code: Mapped[str] = mapped_column(String(6))
    is_verified: Mapped[bool] = mapped_column(default=False)
    attempts: Mapped[int] = mapped_column(default=0)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    sent_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now)


# 제품 (엑셀 '제품' 시트 1줄 = 1개). id는 엑셀의 product_id (예: P0001)
class Product(Base):
    __tablename__ = "products"

    id: Mapped[str] = mapped_column(String(20), primary_key=True)
    brand: Mapped[str] = mapped_column(String(100))
    name_ko: Mapped[str] = mapped_column(String(200))
    name_en: Mapped[str | None] = mapped_column(String(200))
    name_ja: Mapped[str | None] = mapped_column(String(200))
    name_zh_cn: Mapped[str | None] = mapped_column(String(200))
    name_zh_tw: Mapped[str | None] = mapped_column(String(200))
    category: Mapped[str] = mapped_column(String(30), index=True)
    volume: Mapped[str | None] = mapped_column(String(30))
    price_krw: Mapped[int | None] = mapped_column()
    skin_types: Mapped[list[str]] = mapped_column(JSON, default=list)
    claims: Mapped[list[str]] = mapped_column(JSON, default=list)
    full_ingredients: Mapped[str | None] = mapped_column(Text)
    # 성분 분석 결과 (가져오기 때 성분사전으로 계산해 둠)
    ingredient_keys: Mapped[list[str]] = mapped_column(JSON, default=list)
    avoid_codes: Mapped[list[str]] = mapped_column(JSON, default=list)
    irritation_score: Mapped[int] = mapped_column(default=0)
    soothing_count: Mapped[int] = mapped_column(default=0)
    # 출처 기록
    image_source: Mapped[str | None] = mapped_column(String(30))
    source: Mapped[str | None] = mapped_column(String(500))
    collected_at: Mapped[str | None] = mapped_column(String(20))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, onupdate=utc_now)

    @property
    def ingredients_verified(self) -> bool:
        return bool(self.full_ingredients and self.full_ingredients.strip())


# 성분사전 (엑셀 '성분사전' 시트). 피하고 싶은 성분 연결과 자극·진정 점수
class Ingredient(Base):
    __tablename__ = "ingredients"

    id: Mapped[str] = mapped_column(String(20), primary_key=True)
    inci_name: Mapped[str | None] = mapped_column(String(200))
    name_ko: Mapped[str] = mapped_column(String(100), index=True)
    aliases: Mapped[list[str]] = mapped_column(JSON, default=list)
    name_ja: Mapped[str | None] = mapped_column(String(100))
    name_zh_cn: Mapped[str | None] = mapped_column(String(100))
    name_zh_tw: Mapped[str | None] = mapped_column(String(100))
    function: Mapped[str | None] = mapped_column(String(100))
    avoid_code: Mapped[str | None] = mapped_column(String(30))
    irritation: Mapped[int] = mapped_column(default=0)
    soothing: Mapped[bool] = mapped_column(default=False)


# 노트 상태: 관심 → 구매함 → 사용 중 → 사용 종료
class NoteStatus(str, Enum):
    INTERESTED = "INTERESTED"
    PURCHASED = "PURCHASED"
    USING = "USING"
    FINISHED = "FINISHED"


# 후기를 쓸 수 있는 상태 (구매함 이상)
PURCHASED_STATUSES = {NoteStatus.PURCHASED.value, NoteStatus.USING.value, NoteStatus.FINISHED.value}


# 노트: 사용자가 저장한 제품 (사용자+제품당 1개)
class Note(Base):
    __tablename__ = "notes"
    __table_args__ = (UniqueConstraint("user_id", "product_id", name="uq_note_user_product"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    product_id: Mapped[str] = mapped_column(ForeignKey("products.id"), index=True)
    status: Mapped[str] = mapped_column(String(20), default=NoteStatus.INTERESTED.value)
    memo: Mapped[str] = mapped_column(String(500), default="")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, onupdate=utc_now)


# 후기 (사용자+제품당 1개). 작성 당시의 언어·국가/지역·피부타입·나이대를 같이 저장해 필터에 쓴다
class Review(Base):
    __tablename__ = "reviews"
    __table_args__ = (UniqueConstraint("user_id", "product_id", name="uq_review_user_product"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    product_id: Mapped[str] = mapped_column(ForeignKey("products.id"), index=True)
    rating: Mapped[int] = mapped_column()
    content: Mapped[str] = mapped_column(Text)
    author_name: Mapped[str] = mapped_column(String(30))
    language: Mapped[str] = mapped_column(String(10))
    country: Mapped[str] = mapped_column(String(10))
    age_group: Mapped[str] = mapped_column(String(10))
    skin_type: Mapped[str | None] = mapped_column(String(20))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, onupdate=utc_now)



# 후기 사진. 먼저 올리고(review_id 없음) 후기를 쓸 때 붙인다. 파일은 UPLOAD_DIR/review-photos/{id}.{ext}
# 저장할 때 다시 그려서 위치 정보(EXIF)를 지운다. 후기·계정을 지우면 같이 지운다
class ReviewPhoto(Base):
    __tablename__ = "review_photos"

    id: Mapped[str] = mapped_column(String(32), primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    review_id: Mapped[int | None] = mapped_column(ForeignKey("reviews.id"), index=True)
    position: Mapped[int] = mapped_column(default=0)
    content_type: Mapped[str] = mapped_column(String(20))
    file_name: Mapped[str] = mapped_column(String(64))
    size_bytes: Mapped[int] = mapped_column()
    width: Mapped[int] = mapped_column()
    height: Mapped[int] = mapped_column()
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now)

# 매장 (엑셀 '매장' 시트 1줄 = 1개). 영업시간은 요일별 {"mon": "10:00-22:00", ..., "sun": null(휴무)}
class Store(Base):
    __tablename__ = "stores"

    id: Mapped[str] = mapped_column(String(20), primary_key=True)
    name_ko: Mapped[str] = mapped_column(String(100))
    name_en: Mapped[str | None] = mapped_column(String(100))
    name_ja: Mapped[str | None] = mapped_column(String(100))
    name_zh_cn: Mapped[str | None] = mapped_column(String(100))
    name_zh_tw: Mapped[str | None] = mapped_column(String(100))
    store_type: Mapped[str] = mapped_column(String(20), index=True)
    chain: Mapped[str | None] = mapped_column(String(50))
    area: Mapped[str] = mapped_column(String(30), index=True)
    address_ko: Mapped[str] = mapped_column(String(200))
    address_en: Mapped[str | None] = mapped_column(String(200))
    latitude: Mapped[float] = mapped_column()
    longitude: Mapped[float] = mapped_column()
    opening_hours: Mapped[dict] = mapped_column(JSON, default=dict)
    phone: Mapped[str | None] = mapped_column(String(30))
    store_page_url: Mapped[str | None] = mapped_column(String(500))
    map_url: Mapped[str | None] = mapped_column(String(500))
    in_store_stock_check: Mapped[bool] = mapped_column(default=False)
    # 외국인 지원
    tax_refund: Mapped[bool] = mapped_column(default=False)
    languages_supported: Mapped[list[str]] = mapped_column(JSON, default=list)
    # 폐점하면 False. 지우지 않고 남겨 두되 목록·상세에서는 뺀다
    active: Mapped[bool] = mapped_column(default=True, index=True)
    # 출처 기록
    source: Mapped[str] = mapped_column(String(500))
    verified_at: Mapped[date] = mapped_column(Date)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, onupdate=utc_now)


# 매장이 이 제품을 취급한다는 정보 (직접 확인한 날짜와 출처). 재고 수량·상태는 저장하지 않는다
class StoreProduct(Base):
    __tablename__ = "store_products"
    __table_args__ = (UniqueConstraint("store_id", "product_id", name="uq_store_product"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    store_id: Mapped[str] = mapped_column(ForeignKey("stores.id"), index=True)
    product_id: Mapped[str] = mapped_column(ForeignKey("products.id"), index=True)
    source: Mapped[str] = mapped_column(String(200))
    verified_at: Mapped[date] = mapped_column(Date)
    active: Mapped[bool] = mapped_column(default=True)   # 취급 중단이면 False (기록은 남김)


# 길찾기 API 하루 호출 수 (서울 날짜). 서버를 여러 개 띄워도 같이 센다 (app/walking.py)
# 호출 횟수만 두고 TMAP 결과는 두지 않는다. blocked: TMAP이 하루 사용량 초과를 알려와 오늘은 부르지 않음
class WalkingDailyUsage(Base):
    __tablename__ = "walking_daily_usage"

    day: Mapped[date] = mapped_column(Date, primary_key=True)
    list_used: Mapped[int] = mapped_column(default=0)     # 매장 목록 (루트가 빌려 쓴 것 포함)
    route_used: Mapped[int] = mapped_column(default=0)    # 쇼핑 루트 확인
    blocked: Mapped[bool] = mapped_column(default=False)


# 매장↔매장 도보 거리 캐시 (한 쌍에 한 줄, from_store_id < to_store_id)
# TMAP 약관 때문에 23시간 지나면 지운다. 매장 좌표가 바뀌면 다시 부른다
class StoreWalk(Base):
    __tablename__ = "store_walks"
    __table_args__ = (UniqueConstraint("from_store_id", "to_store_id", name="uq_store_walk"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    from_store_id: Mapped[str] = mapped_column(ForeignKey("stores.id"), index=True)
    to_store_id: Mapped[str] = mapped_column(ForeignKey("stores.id"), index=True)
    from_latitude: Mapped[float] = mapped_column()
    from_longitude: Mapped[float] = mapped_column()
    to_latitude: Mapped[float] = mapped_column()
    to_longitude: Mapped[float] = mapped_column()
    distance_m: Mapped[int] = mapped_column()
    minutes: Mapped[int] = mapped_column()
    # 지도용 경로 [[위도, 경도], ...] (from→to 방향). []: TMAP이 선을 안 줌 / NULL: 이 칸이 생기기 전 줄 → 다시 부른다
    path: Mapped[list | None] = mapped_column(JSON, nullable=True)
    computed_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, onupdate=utc_now)


# 제품별 판매처 상품 페이지 (사용자가 판매처에서 재고를 확인하는 링크)
class ProductLink(Base):
    __tablename__ = "product_links"
    __table_args__ = (UniqueConstraint("product_id", "seller", name="uq_product_link_seller"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    product_id: Mapped[str] = mapped_column(ForeignKey("products.id"), index=True)
    seller: Mapped[str] = mapped_column(String(30))
    url: Mapped[str] = mapped_column(String(500))
    verified_at: Mapped[date] = mapped_column(Date)


# 외부 링크 클릭 기록 (B2B 리포트 집계용). 개인을 특정할 수 없게 user_id·IP는 저장하지 않는다
class LinkClick(Base):
    __tablename__ = "link_clicks"

    id: Mapped[int] = mapped_column(primary_key=True)
    link_type: Mapped[str] = mapped_column(String(20), index=True)
    target_id: Mapped[str] = mapped_column(String(20), index=True)
    product_id: Mapped[str | None] = mapped_column(String(20))
    language: Mapped[str | None] = mapped_column(String(10))
    country: Mapped[str | None] = mapped_column(String(10))
    clicked_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now)


# 쇼핑 루트. 현재 위치 좌표는 저장하지 않는다
# product_plan: [{product_id, priority, store_id}], skipped: [{product_id, priority, reason}]
# legs의 est_*는 계속 두고, TMAP 값(walk_*·confirmed_at)은 23시간 뒤 null로 지운다
class Route(Base):
    __tablename__ = "routes"

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    departure_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    stop_store_ids: Mapped[list[str]] = mapped_column(JSON, default=list)
    product_plan: Mapped[list[dict]] = mapped_column(JSON, default=list)
    skipped: Mapped[list[dict]] = mapped_column(JSON, default=list)
    legs: Mapped[list[dict]] = mapped_column(JSON, default=list)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now)


# 쇼핑 루트 하루 사용 횟수 (계정 + 서울 날짜). 서버를 다시 켜도 남도록 DB에 센다 (app/route_quota.py)
class RouteDailyUsage(Base):
    __tablename__ = "route_daily_usage"

    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), primary_key=True)
    day: Mapped[date] = mapped_column(Date, primary_key=True)
    creates: Mapped[int] = mapped_column(default=0)
    refreshes: Mapped[int] = mapped_column(default=0)
