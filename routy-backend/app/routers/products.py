# 제품·후기 API: 조회는 비로그인도 가능, 로그인하면 피하고 싶은 성분·민감도 반영
# 후기 작성은 로그인한 사람 누구나(제품당 1개, 사진 5장까지), 수정·삭제는 본인만.
# 노트에서 '구매함' 이상으로 표시한 사람의 후기에는 verified 배지가 붙는다

from fastapi import APIRouter, Depends, Query
from sqlalchemy import func, or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.catalog import (
    get_product_or_404,
    ingredient_name,
    mask_username,
    product_name,
    rating_stats,
    rating_summary,
    request_lang,
    review_response,
    review_responses,
)
from app.database import get_db
from app.errors import AppError, ErrorCode
from app.ingredients import (
    SENSITIVITY_WEIGHT,
    IngredientIndex,
    avoid_terms,
    matched_avoided,
    split_ingredients,
)
from app.models import Note, Product, Review, ReviewPhoto, Store, StoreProduct, User
from app.product_schemas import (
    Category,
    ProductDetail,
    ProductListResponse,
    ProductSort,
    ReviewCreateRequest,
    ReviewListResponse,
    ReviewResponse,
    ReviewSort,
    ReviewUpdateRequest,
)
from app.rate_limit import REVIEW_WRITE_LIMITS
from app.review_photos import attach_photos, delete_photo_rows, remove_files
from app.schemas import AgeGroup, Country, DbId, Language, MessageResponse, SkinType, page_query
from app.security import get_current_user, get_optional_user

router = APIRouter(tags=["products"])

MAX_AVOID_PARAMS = 20


# 사용자 기준 '피하고 싶은 성분' 준비: 내 프로필(선택) + 요청에 담긴 avoid 값
def _avoid_context(db: Session, user: User | None, extra: list[str], use_profile: bool):
    items = list(extra)
    if user is not None and use_profile:
        items += user.avoided_ingredients or []
    index = IngredientIndex.load(db)
    codes, keys = avoid_terms(items, index)
    labels = {index.canonical_key(item): item for item in items if item}
    return index, codes, keys, labels


# 제품별 취급 매장 수 (운영 중인 매장 + 취급 중인 정보만). 재고가 아니라 '취급'이다
def store_counts(db: Session, product_ids: list[str]) -> dict[str, int]:
    if not product_ids:
        return {}
    rows = db.execute(
        select(StoreProduct.product_id, func.count(StoreProduct.id))
        .join(Store, Store.id == StoreProduct.store_id)
        .where(
            StoreProduct.product_id.in_(product_ids),
            StoreProduct.active.is_(True),
            Store.active.is_(True),
        )
        .group_by(StoreProduct.product_id)
    )
    return {product_id: count for product_id, count in rows}


def _summary(product: Product, lang: str, stats: dict, avoided: list[str], stores: dict[str, int]) -> dict:
    average, count = stats.get(product.id, (None, 0))
    return {
        "id": product.id,
        "brand": product.brand,
        "name": product_name(product, lang),
        "name_ko": product.name_ko,
        "category": product.category,
        "volume": product.volume,
        "price_krw": product.price_krw,
        "skin_types": product.skin_types or [],
        "claims": product.claims or [],
        "rating_average": average,
        "review_count": count,
        "store_count": stores.get(product.id, 0),
        "ingredients_verified": product.ingredients_verified,
        "contains_avoided": avoided,
    }


# 제품 목록. exclude_avoided=true(기본)면 피하고 싶은 성분·전성분 미확인 제품을 빼고, false면 경고만
@router.get("/products", response_model=ProductListResponse)
def list_products(
    q: str | None = Query(None, max_length=50, description="브랜드·제품명 검색"),
    category: Category | None = None,
    skin_type: SkinType | None = None,
    avoid: list[str] = Query([], description="추가로 피할 성분 (버튼 코드 또는 성분명). 여러 번 보낼 수 있음"),
    use_my_profile: bool = Query(True, description="로그인했을 때 내 '피하고 싶은 성분'도 적용"),
    exclude_avoided: bool = True,
    lang: Language | None = None,
    sort: ProductSort = ProductSort.RECOMMENDED,
    page: int = page_query(),
    size: int = Query(20, ge=1, le=50),
    user: User | None = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    if len(avoid) > MAX_AVOID_PARAMS:
        raise AppError(ErrorCode.VALIDATION_ERROR, f"avoid는 최대 {MAX_AVOID_PARAMS}개까지 보낼 수 있습니다")
    avoid = [item.strip()[:30] for item in avoid if item.strip()]

    query = select(Product)
    if category is not None:
        query = query.where(Product.category == category.value)
    if q and q.strip():
        # 검색어의 %, _ 는 와일드카드가 아니라 글자 그대로 찾는다
        escaped = q.strip().replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")
        pattern = f"%{escaped}%"
        query = query.where(
            or_(*(column.ilike(pattern, escape="\\") for column in (
                Product.brand, Product.name_ko, Product.name_en,
                Product.name_ja, Product.name_zh_cn, Product.name_zh_tw,
            )))
        )
    products = list(db.scalars(query))

    _, codes, keys, labels = _avoid_context(db, user, avoid, use_my_profile)
    filtering = bool(codes or keys)

    rows = []
    for product in products:
        if skin_type is not None and product.skin_types and skin_type.value not in product.skin_types:
            continue
        avoided = matched_avoided(product, codes, keys, labels) if filtering else []
        if filtering and exclude_avoided and (avoided or not product.ingredients_verified):
            continue
        rows.append((product, avoided))

    stats = rating_stats(db, [product.id for product, _ in rows])
    weight = SENSITIVITY_WEIGHT.get(user.sensitivity, 0) if user else 0

    def sort_key(row):
        product, _ = row
        average, count = stats.get(product.id, (None, 0))
        rating = average or 0
        if sort == ProductSort.RATING:
            return (-rating, -count, product.id)
        if sort == ProductSort.REVIEWS:
            return (-count, -rating, product.id)
        if sort == ProductSort.PRICE_ASC:
            return (product.price_krw is None, product.price_krw or 0, product.id)
        if sort == ProductSort.PRICE_DESC:
            return (product.price_krw is None, -(product.price_krw or 0), product.id)
        if sort == ProductSort.NEWEST:
            return (-product.created_at.timestamp(), product.id)
        soothing_bonus = (product.soothing_count or 0) if weight else 0
        penalty = weight * (product.irritation_score or 0) - soothing_bonus
        return (penalty, -count, -rating, product.id)

    rows.sort(key=sort_key)
    lang_code = request_lang(lang, user)
    start = (page - 1) * size
    page_rows = rows[start:start + size]
    stores = store_counts(db, [product.id for product, _ in page_rows])
    items = [_summary(product, lang_code, stats, avoided, stores) for product, avoided in page_rows]
    return {"items": items, "total": len(rows), "page": page, "size": size}


# 제품 상세: 전성분을 성분사전과 맞춰 기능·자극·진정·피하고 싶은 성분 여부를 보여준다
@router.get("/products/{product_id}", response_model=ProductDetail)
def get_product(
    product_id: str,
    lang: Language | None = None,
    user: User | None = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    product = get_product_or_404(db, product_id)
    lang_code = request_lang(lang, user)
    index, codes, keys, labels = _avoid_context(db, user, [], True)
    avoided = matched_avoided(product, codes, keys, labels)

    ingredients = []
    for name in split_ingredients(product.full_ingredients):
        ingredient = index.resolve(name)
        key = index.canonical_key(name)
        ingredients.append({
            "name": name,
            "display_name": ingredient_name(ingredient, lang_code) if ingredient else name,
            "function": ingredient.function if ingredient else None,
            "avoid_code": ingredient.avoid_code if ingredient else None,
            "irritation": ingredient.irritation if ingredient else None,
            "soothing": bool(ingredient and ingredient.soothing),
            "in_dictionary": ingredient is not None,
            "avoided": key in keys or bool(ingredient and ingredient.avoid_code in codes),
        })

    ratings = list(db.scalars(select(Review.rating).where(Review.product_id == product.id)))
    stats = rating_stats(db, [product.id])
    note = review_id = None
    if user is not None:
        note = db.scalar(select(Note).where(Note.user_id == user.id, Note.product_id == product.id))
        review_id = db.scalar(select(Review.id).where(Review.user_id == user.id, Review.product_id == product.id))

    return {
        **_summary(product, lang_code, stats, avoided, store_counts(db, [product.id])),
        "name_en": product.name_en,
        "name_ja": product.name_ja,
        "name_zh_cn": product.name_zh_cn,
        "name_zh_tw": product.name_zh_tw,
        "full_ingredients": product.full_ingredients,
        "ingredients": ingredients,
        "rating": rating_summary(ratings),
        "source": product.source,
        "collected_at": product.collected_at,
        "my_note_status": note.status if note else None,
        "my_review_id": review_id,
    }


# 제품별 후기 목록: 기본은 전체, 언어·국가/지역·피부타입·나이대·평점으로 좁힐 수 있다
@router.get("/products/{product_id}/reviews", response_model=ReviewListResponse)
def list_reviews(
    product_id: str,
    language: Language | None = None,
    country: Country | None = None,
    skin_type: SkinType | None = None,
    age_group: AgeGroup | None = None,
    rating: int | None = Query(None, ge=1, le=5),
    sort: ReviewSort = ReviewSort.NEWEST,
    page: int = page_query(),
    size: int = Query(20, ge=1, le=50),
    user: User | None = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    get_product_or_404(db, product_id)
    conditions = [Review.product_id == product_id]
    for column, value in (
        (Review.language, language), (Review.country, country),
        (Review.skin_type, skin_type), (Review.age_group, age_group),
    ):
        if value is not None:
            conditions.append(column == value.value)
    if rating is not None:
        conditions.append(Review.rating == rating)

    order = {
        ReviewSort.NEWEST: (Review.created_at.desc(), Review.id.desc()),
        ReviewSort.RATING_HIGH: (Review.rating.desc(), Review.created_at.desc(), Review.id.desc()),
        ReviewSort.RATING_LOW: (Review.rating.asc(), Review.created_at.desc(), Review.id.desc()),
    }[sort]

    total = db.scalar(select(func.count(Review.id)).where(*conditions))
    ratings = list(db.scalars(select(Review.rating).where(*conditions)))
    reviews = list(db.scalars(
        select(Review).where(*conditions).order_by(*order).offset((page - 1) * size).limit(size)
    ))
    return {
        "items": review_responses(db, reviews, user),
        "total": total,
        "page": page,
        "size": size,
        "summary": rating_summary(ratings),
    }


# 후기 작성: 로그인한 사람 누구나, 제품당 1개. 사진은 먼저 POST /review-photos로 올리고 id를 보낸다
@router.post(
    "/products/{product_id}/reviews",
    response_model=ReviewResponse,
    status_code=201,
    dependencies=REVIEW_WRITE_LIMITS,
)
def create_review(
    product_id: str,
    body: ReviewCreateRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    get_product_or_404(db, product_id)
    if db.scalar(select(Review.id).where(Review.user_id == user.id, Review.product_id == product_id)):
        raise AppError(ErrorCode.REVIEW_ALREADY_EXISTS)

    review = Review(
        user_id=user.id,
        product_id=product_id,
        rating=body.rating,
        content=body.content,
        author_name=mask_username(user.username),
        language=user.language,
        country=user.country,
        age_group=user.age_group,
        skin_type=user.skin_type,
    )
    db.add(review)
    try:
        db.flush()
    except IntegrityError:
        db.rollback()
        raise AppError(ErrorCode.REVIEW_ALREADY_EXISTS)
    try:
        attach_photos(db, review, user, body.photo_ids)
        db.commit()
    except Exception:
        db.rollback()
        raise
    db.refresh(review)
    return review_response(db, review, user)


def _my_review_or_404(db: Session, review_id: int, user: User) -> Review:
    review = db.get(Review, review_id)
    if review is None or review.user_id != user.id:
        raise AppError(ErrorCode.REVIEW_NOT_FOUND)
    return review


# 후기 수정 (보낸 항목만 바뀜) / 삭제: 본인 후기만
@router.patch("/reviews/{review_id}", response_model=ReviewResponse, dependencies=REVIEW_WRITE_LIMITS)
def update_review(
    review_id: DbId,
    body: ReviewUpdateRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    review = _my_review_or_404(db, review_id, user)
    changes = body.model_dump(exclude_unset=True)
    photo_ids = changes.pop("photo_ids", None)
    for field, value in changes.items():
        setattr(review, field, value)
    removed = []
    try:
        if photo_ids is not None:
            removed = attach_photos(db, review, user, photo_ids)
        db.commit()
    except Exception:
        db.rollback()
        raise
    remove_files(removed)
    db.refresh(review)
    return review_response(db, review, user)


@router.delete("/reviews/{review_id}", response_model=MessageResponse)
def delete_review(review_id: DbId, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    review = _my_review_or_404(db, review_id, user)
    photos = delete_photo_rows(db, list(db.scalars(select(ReviewPhoto).where(ReviewPhoto.review_id == review.id))))
    db.flush()
    db.delete(review)
    db.commit()
    remove_files(photos)
    return {"message": "후기가 삭제되었습니다"}
