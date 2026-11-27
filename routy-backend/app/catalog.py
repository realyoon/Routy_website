# 제품·후기·매장 공통 도구: 화면 언어, 언어별 이름, 평점 집계, 후기 작성자 이름 가리기, 응답 모양 만들기.

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.errors import AppError, ErrorCode
from app.models import PURCHASED_STATUSES, Ingredient, Note, Product, Review, User
from app.review_photos import photo_response, photos_of_reviews

# 언어 코드 → 제품·성분 이름 칸
NAME_FIELDS = {"ko": "name_ko", "en": "name_en", "ja": "name_ja", "zh-CN": "name_zh_cn"}


# 화면 언어: 요청의 lang → 로그인 사용자의 언어 → 영어
def request_lang(lang, user: User | None) -> str:
    if lang is not None:
        return lang.value
    return user.language if user else "en"


# 요청 언어 이름 → 없으면 영어 → 한국어 (간체·번체끼리는 섞지 않음). 제품·매장 공통
def localized_name(item, lang: str) -> str:
    for field in (NAME_FIELDS.get(lang, "name_ko"), "name_en", "name_ko"):
        value = getattr(item, field, None)
        if value:
            return value
    return item.name_ko


def product_name(product: Product, lang: str) -> str:
    return localized_name(product, lang)


def ingredient_name(ingredient: Ingredient, lang: str) -> str:
    field = NAME_FIELDS.get(lang, "name_ko")
    if lang == "en":
        return ingredient.inci_name or ingredient.name_ko
    return getattr(ingredient, field, None) or ingredient.name_ko


def get_product_or_404(db: Session, product_id: str) -> Product:
    product = db.get(Product, product_id)
    if product is None:
        raise AppError(ErrorCode.PRODUCT_NOT_FOUND)
    return product


# 제품별 (평균 평점, 후기 수)
def rating_stats(db: Session, product_ids: list[str]) -> dict[str, tuple[float | None, int]]:
    if not product_ids:
        return {}
    rows = db.execute(
        select(Review.product_id, func.avg(Review.rating), func.count(Review.id))
        .where(Review.product_id.in_(product_ids))
        .group_by(Review.product_id)
    )
    return {product_id: (round(float(avg), 1), count) for product_id, avg, count in rows}


def rating_summary(ratings: list[int]) -> dict:
    distribution = {str(score): 0 for score in range(1, 6)}
    for score in ratings:
        distribution[str(score)] += 1
    average = round(sum(ratings) / len(ratings), 1) if ratings else None
    return {"average": average, "count": len(ratings), "distribution": distribution}


# 후기 작성자 표시 이름: 아이디 앞쪽 절반(내림, 최소 1자·최대 4자) + ***
# 예: qwer → qw***, routy01 → rou***, rankcheck01 → rank***
MASK_MAX_VISIBLE = 4


def mask_username(username: str) -> str:
    visible = min(max(len(username) // 2, 1), MASK_MAX_VISIBLE)
    return username[:visible] + "***"


# 이미 저장된 후기의 작성자 이름을 지금 규칙으로 맞춘다 (규칙이 바뀐 뒤 서버가 켜질 때)
def refresh_review_authors(db: Session) -> int:
    changed = 0
    rows = db.execute(select(Review, User.username).join(User, User.id == Review.user_id))
    for review, username in rows:
        masked = mask_username(username)
        if review.author_name != masked:
            review.author_name = masked
            changed += 1
    return changed


# 노트에서 '구매함·사용 중·다 씀'으로 표시한 (사용자, 제품) 쌍 → 후기 verified 배지
def purchased_pairs(db: Session, reviews: list[Review]) -> set[tuple[int, str]]:
    user_ids = {review.user_id for review in reviews}
    product_ids = {review.product_id for review in reviews}
    if not reviews:
        return set()
    rows = db.execute(
        select(Note.user_id, Note.product_id).where(
            Note.user_id.in_(user_ids),
            Note.product_id.in_(product_ids),
            Note.status.in_(PURCHASED_STATUSES),
        )
    )
    return {(user_id, product_id) for user_id, product_id in rows}


# 후기 여러 개를 응답 모양으로 (사진과 verified 배지를 한 번에 모아서 붙인다)
def review_responses(db: Session, reviews: list[Review], viewer: User | None) -> list[dict]:
    reviews = list(reviews)
    photos = photos_of_reviews(db, [review.id for review in reviews])
    purchased = purchased_pairs(db, reviews)
    return [
        {
            "id": review.id,
            "product_id": review.product_id,
            "author": review.author_name,
            "rating": review.rating,
            "content": review.content,
            "language": review.language,
            "country": review.country,
            "age_group": review.age_group,
            "skin_type": review.skin_type,
            "verified": (review.user_id, review.product_id) in purchased,
            "photos": [photo_response(photo) for photo in photos.get(review.id, [])],
            "is_mine": viewer is not None and review.user_id == viewer.id,
            "created_at": review.created_at,
            "updated_at": review.updated_at,
        }
        for review in reviews
    ]


def review_response(db: Session, review: Review, viewer: User | None) -> dict:
    return review_responses(db, [review], viewer)[0]
