# 후기 사진: 받은 파일이 진짜 이미지인지 확인 → 다시 그려서 위치 정보(EXIF) 삭제 → 저장.
# 후기에 붙이기·떼기, 후기·계정 삭제 시 파일 지우기, 붙이지 않고 남은 사진 정리도 여기서 한다.

import io
import logging
import uuid
from datetime import datetime, timedelta, timezone
from pathlib import Path

from fastapi import UploadFile
from PIL import Image, ImageOps, UnidentifiedImageError
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.config import (
    REVIEW_PHOTO_MAX_BYTES,
    REVIEW_PHOTO_MAX_COUNT,
    REVIEW_PHOTO_MAX_PENDING,
    REVIEW_PHOTO_MAX_PIXELS,
    REVIEW_PHOTO_MAX_SIDE,
    REVIEW_PHOTO_PENDING_HOURS,
    UPLOAD_DIR,
)
from app.errors import AppError, ErrorCode
from app.models import Review, ReviewPhoto, User

logger = logging.getLogger("routy.photos")

# Pillow가 알아낸 형식 → (저장 확장자, Content-Type). 이 셋만 받는다
FORMATS = {
    "JPEG": ("jpg", "image/jpeg"),
    "PNG": ("png", "image/png"),
    "WEBP": ("webp", "image/webp"),
}
READ_CHUNK = 1024 * 1024


def photo_dir() -> Path:
    return Path(UPLOAD_DIR) / "review-photos"


def photo_path(photo: ReviewPhoto) -> Path:
    return photo_dir() / photo.file_name


def photo_url(photo_id: str) -> str:
    return f"/review-photos/{photo_id}"


def photo_response(photo: ReviewPhoto) -> dict:
    return {"id": photo.id, "url": photo_url(photo.id), "width": photo.width, "height": photo.height}


# 10MB를 넘으면 끝까지 읽지 않고 바로 멈춘다
async def _read_limited(upload: UploadFile) -> bytes:
    data = bytearray()
    while chunk := await upload.read(READ_CHUNK):
        data += chunk
        if len(data) > REVIEW_PHOTO_MAX_BYTES:
            raise AppError(ErrorCode.PHOTO_TOO_LARGE)
    return bytes(data)


# 진짜 이미지인지 확인하고, 픽셀만 새 그림에 옮겨 담아 EXIF(위치·기기 정보)를 남기지 않는다
def _clean_image(data: bytes) -> tuple[bytes, str, int, int]:
    try:
        with Image.open(io.BytesIO(data)) as probe:
            image_format = probe.format
            width, height = probe.size
            probe.verify()
    except (UnidentifiedImageError, OSError, SyntaxError, ValueError, Image.DecompressionBombError):
        raise AppError(ErrorCode.PHOTO_INVALID)
    if image_format not in FORMATS or width * height > REVIEW_PHOTO_MAX_PIXELS:
        raise AppError(ErrorCode.PHOTO_INVALID)

    try:
        with Image.open(io.BytesIO(data)) as source:
            image = ImageOps.exif_transpose(source)   # 휴대폰 사진 방향을 실제 픽셀에 반영
            image.load()
    except (OSError, SyntaxError, ValueError, Image.DecompressionBombError):
        raise AppError(ErrorCode.PHOTO_INVALID)

    if image_format == "JPEG" and image.mode not in ("RGB", "L"):
        image = image.convert("RGB")
    elif image.mode not in ("RGB", "RGBA", "L", "LA"):
        image = image.convert("RGBA" if "A" in image.getbands() else "RGB")
    image.thumbnail((REVIEW_PHOTO_MAX_SIDE, REVIEW_PHOTO_MAX_SIDE))

    # 빈 그림에 픽셀만 붙여 넣어 원본의 메타데이터(EXIF, XMP, PNG 텍스트 등)를 하나도 가져오지 않는다
    clean = Image.new(image.mode, image.size)
    clean.paste(image)

    out = io.BytesIO()
    if image_format == "JPEG":
        clean.save(out, "JPEG", quality=85, optimize=True)
    elif image_format == "PNG":
        clean.save(out, "PNG", optimize=True)
    else:
        clean.save(out, "WEBP", quality=85)
    return out.getvalue(), image_format, clean.width, clean.height


def pending_photo_count(db: Session, user: User) -> int:
    return db.scalar(
        select(func.count(ReviewPhoto.id)).where(ReviewPhoto.user_id == user.id, ReviewPhoto.review_id.is_(None))
    )


# 사진 1장 저장. 아직 후기에 붙지 않은 상태(review_id 없음)로 남는다
async def save_photo(db: Session, user: User, upload: UploadFile) -> ReviewPhoto:
    purge_pending_photos(db)
    if pending_photo_count(db, user) >= REVIEW_PHOTO_MAX_PENDING:
        raise AppError(
            ErrorCode.TOO_MANY_PHOTOS,
            "후기에 붙이지 않은 사진이 너무 많습니다. 후기를 먼저 등록하거나 사진을 지워주세요",
        )

    data = await _read_limited(upload)
    cleaned, image_format, width, height = _clean_image(data)
    extension, content_type = FORMATS[image_format]

    photo_id = uuid.uuid4().hex
    photo = ReviewPhoto(
        id=photo_id,
        user_id=user.id,
        content_type=content_type,
        file_name=f"{photo_id}.{extension}",
        size_bytes=len(cleaned),
        width=width,
        height=height,
    )
    path = photo_path(photo)
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(cleaned)

    db.add(photo)
    try:
        db.commit()
    except Exception:
        db.rollback()
        path.unlink(missing_ok=True)
        raise
    db.refresh(photo)
    return photo


def remove_files(photos: list[ReviewPhoto]) -> None:
    for photo in photos:
        try:
            photo_path(photo).unlink(missing_ok=True)
        except OSError as error:
            logger.warning("사진 파일을 지우지 못했습니다 (%s): %s", photo.id, type(error).__name__)


# DB에서 사진 행을 지우고, 지운 사진 목록을 돌려준다 (파일은 commit이 끝난 뒤 remove_files로 지운다)
def delete_photo_rows(db: Session, photos: list[ReviewPhoto]) -> list[ReviewPhoto]:
    for photo in photos:
        db.delete(photo)
    return photos


def photos_of_reviews(db: Session, review_ids: list[int]) -> dict[int, list[ReviewPhoto]]:
    result: dict[int, list[ReviewPhoto]] = {review_id: [] for review_id in review_ids}
    if not review_ids:
        return result
    rows = db.scalars(
        select(ReviewPhoto)
        .where(ReviewPhoto.review_id.in_(review_ids))
        .order_by(ReviewPhoto.review_id, ReviewPhoto.position, ReviewPhoto.created_at)
    )
    for photo in rows:
        result[photo.review_id].append(photo)
    return result


# 후기에 붙일 사진을 정한다. 내가 올린 사진이면서, 아직 어디에도 안 붙었거나 이 후기에 붙은 사진만 된다.
# 이 후기에 붙어 있었는데 목록에서 빠진 사진은 지울 목록으로 돌려준다
def attach_photos(db: Session, review: Review, user: User, photo_ids: list[str]) -> list[ReviewPhoto]:
    photo_ids = list(dict.fromkeys(photo_ids))
    if len(photo_ids) > REVIEW_PHOTO_MAX_COUNT:
        raise AppError(ErrorCode.TOO_MANY_PHOTOS)

    found = {
        photo.id: photo
        for photo in db.scalars(select(ReviewPhoto).where(ReviewPhoto.id.in_(photo_ids)))
    } if photo_ids else {}
    for photo_id in photo_ids:
        photo = found.get(photo_id)
        if (
            photo is None
            or photo.user_id != user.id
            or (photo.review_id is not None and photo.review_id != review.id)
        ):
            raise AppError(ErrorCode.PHOTO_NOT_FOUND, extra={"photo_id": photo_id})

    current = [] if review.id is None else list(
        db.scalars(select(ReviewPhoto).where(ReviewPhoto.review_id == review.id))
    )
    removed = [photo for photo in current if photo.id not in found]
    delete_photo_rows(db, removed)

    for position, photo_id in enumerate(photo_ids):
        photo = found[photo_id]
        photo.review_id = review.id
        photo.position = position
    return removed


# 올린 지 하루가 지났는데 후기에 붙지 않은 사진 정리 (서버 시작·사진 올릴 때)
def purge_pending_photos(db: Session) -> int:
    limit = datetime.now(timezone.utc) - timedelta(hours=REVIEW_PHOTO_PENDING_HOURS)
    stale = list(
        db.scalars(select(ReviewPhoto).where(ReviewPhoto.review_id.is_(None), ReviewPhoto.created_at < limit))
    )
    if not stale:
        return 0
    delete_photo_rows(db, stale)
    db.commit()
    remove_files(stale)
    return len(stale)
