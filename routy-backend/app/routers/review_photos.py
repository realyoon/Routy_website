# 후기 사진 API: 올리기(로그인), 보기(누구나), 아직 후기에 안 붙인 사진 지우기(본인)
# 순서: POST /review-photos 로 1장씩 올림 → 받은 id를 후기 작성·수정의 photo_ids에 넣음

from fastapi import APIRouter, Depends, File, UploadFile
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session

from app.database import get_db
from app.errors import AppError, ErrorCode
from app.models import ReviewPhoto, User
from app.product_schemas import ReviewPhotoResponse
from app.rate_limit import PHOTO_UPLOAD_LIMITS
from app.review_photos import photo_path, photo_response, remove_files, save_photo
from app.schemas import MessageResponse
from app.security import get_current_user

router = APIRouter(prefix="/review-photos", tags=["review-photos"])


@router.post("", response_model=ReviewPhotoResponse, status_code=201, dependencies=PHOTO_UPLOAD_LIMITS)
async def upload_photo(
    file: UploadFile = File(..., description="JPG·PNG·WEBP, 10MB 이하"),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    try:
        photo = await save_photo(db, user, file)
    finally:
        await file.close()
    return photo_response(photo)


@router.get("/{photo_id}", response_class=FileResponse)
def get_photo(photo_id: str, db: Session = Depends(get_db)):
    photo = db.get(ReviewPhoto, photo_id) if len(photo_id) == 32 else None
    path = photo_path(photo) if photo else None
    if photo is None or not path.is_file():
        raise AppError(ErrorCode.PHOTO_NOT_FOUND)
    return FileResponse(
        path,
        media_type=photo.content_type,
        headers={"Cache-Control": "public, max-age=86400", "X-Content-Type-Options": "nosniff"},
    )


# 후기에 붙이기 전 사진만 여기서 지운다. 후기에 붙은 사진은 후기 수정(photo_ids)으로 뺀다
@router.delete("/{photo_id}", response_model=MessageResponse)
def delete_pending_photo(photo_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    photo = db.get(ReviewPhoto, photo_id) if len(photo_id) == 32 else None
    if photo is None or photo.user_id != user.id or photo.review_id is not None:
        raise AppError(ErrorCode.PHOTO_NOT_FOUND)
    db.delete(photo)
    db.commit()
    remove_files([photo])
    return {"message": "사진이 삭제되었습니다"}
