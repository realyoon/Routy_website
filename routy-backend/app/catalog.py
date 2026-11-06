# 제품·후기·매장 공통 도구: 화면 언어, 언어별 이름, 평점 집계, 후기 작성자 이름 가리기, 응답 모양 만들기.

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.errors import AppError, ErrorCode
from app.models import Ingredient, Product, Review, User

# 언어 코드 → 제품·성분 이름 칸
NAME_FIELDS = {"ko": "name_ko", "en": "name_en", "ja": "name_ja", "zh-CN": "name_zh_cn", "zh-TW": "name_zh_tw"}


# 화면 언어: 요청의 lang → 로그인 사용자의 언어 → 한국어
def request_lang(lang, user: User | None) -> str:
    if lang is not None:
        return lang.value
    return user.language if user else "ko"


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


# 후기 작성자 표시 이름: 아이디 앞 2글자 + *** + 끝 2글자 (짧으면 앞 1글자만)
def mask_username(username: str) -> str:
    if len(username) <= 4:
        return username[:1] + "***"
    return f"{username[:2]}***{username[-2:]}"


def review_response(review: Review, viewer: User | None) -> dict:
    return {
        "id": review.id,
        "product_id": review.product_id,
        "author": review.author_name,
        "rating": review.rating,
        "content": review.content,
        "language": review.language,
        "country": review.country,
        "age_group": review.age_group,
        "skin_type": review.skin_type,
        "purchase_status": "SELF_REPORTED",
        "is_mine": viewer is not None and review.user_id == viewer.id,
        "created_at": review.created_at,
        "updated_at": review.updated_at,
    }
