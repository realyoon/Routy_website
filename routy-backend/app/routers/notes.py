# 노트 API (로그인 필요): 제품 저장, 상태 변경(관심 → 구매함 → 사용 중 → 사용 종료), 메모, 삭제
# 제품 이름은 lang(화면 언어) → 계정 언어 → 영어 순으로 고른다 (다른 화면과 같음)
# 내가 쓴 후기 목록도 여기서 조회한다.

from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.catalog import get_product_or_404, product_name, request_lang, review_responses
from app.database import get_db
from app.errors import AppError, ErrorCode
from app.models import Note, NoteStatus, Product, Review, User
from app.product_schemas import NoteResponse, NoteUpsertRequest, ReviewResponse
from app.schemas import Language, MessageResponse
from app.security import get_current_user

router = APIRouter(prefix="/users/me", tags=["notes"])


def _note_response(note: Note, product: Product, lang: str, reviewed: set[str]) -> dict:
    return {
        "product_id": product.id,
        "product_name": product_name(product, lang),
        "brand": product.brand,
        "category": product.category,
        "price_krw": product.price_krw,
        "status": note.status,
        "memo": note.memo or "",
        "has_review": product.id in reviewed,
        "created_at": note.created_at,
        "updated_at": note.updated_at,
    }


def _reviewed_product_ids(db: Session, user: User) -> set[str]:
    return set(db.scalars(select(Review.product_id).where(Review.user_id == user.id)))


# 내 노트 목록 (status로 거르기 가능), 최근 수정 순
@router.get("/notes", response_model=list[NoteResponse])
def list_notes(
    status: NoteStatus | None = None,
    lang: Language | None = None,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    query = select(Note, Product).join(Product, Product.id == Note.product_id).where(Note.user_id == user.id)
    if status is not None:
        query = query.where(Note.status == status.value)
    rows = db.execute(query.order_by(Note.updated_at.desc(), Note.id.desc())).all()
    reviewed = _reviewed_product_ids(db, user)
    lang_code = request_lang(lang, user)
    return [_note_response(note, product, lang_code, reviewed) for note, product in rows]


# 노트에 저장 또는 상태·메모 변경 (없으면 새로 만들고, 있으면 바꿈)
@router.put("/notes/{product_id}", response_model=NoteResponse)
def upsert_note(
    product_id: str,
    body: NoteUpsertRequest,
    lang: Language | None = None,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    product = get_product_or_404(db, product_id)
    for attempt in range(2):   # 같은 제품을 동시에 두 번 저장하면 한 번 더 시도
        note = db.scalar(select(Note).where(Note.user_id == user.id, Note.product_id == product_id))
        if note is None:
            note = Note(user_id=user.id, product_id=product_id, memo="", status=NoteStatus.INTERESTED.value)
            db.add(note)
        if body.status is not None:
            note.status = body.status.value
        elif note.status is None:
            note.status = NoteStatus.INTERESTED.value
        if body.memo is not None:
            note.memo = body.memo
        try:
            db.commit()
            break
        except IntegrityError:
            db.rollback()
            if attempt == 1:
                raise
    db.refresh(note)
    return _note_response(note, product, request_lang(lang, user), _reviewed_product_ids(db, user))


# 노트에서 삭제 (이미 쓴 후기는 그대로 남음)
@router.delete("/notes/{product_id}", response_model=MessageResponse)
def delete_note(product_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    note = db.scalar(select(Note).where(Note.user_id == user.id, Note.product_id == product_id))
    if note is None:
        raise AppError(ErrorCode.NOTE_NOT_FOUND)
    db.delete(note)
    db.commit()
    return {"message": "노트에서 삭제되었습니다"}


# 내가 쓴 후기 목록 (최신순)
@router.get("/reviews", response_model=list[ReviewResponse])
def my_reviews(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    reviews = list(db.scalars(
        select(Review).where(Review.user_id == user.id).order_by(Review.created_at.desc(), Review.id.desc())
    ))
    return review_responses(db, reviews, user)
