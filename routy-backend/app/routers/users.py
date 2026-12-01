# 내 정보 API (로그인 필요): 조회·수정, 동의 변경, 비밀번호·이메일 변경, 모든 기기 로그아웃, 회원탈퇴

import logging
from datetime import datetime, timezone

from fastapi import APIRouter, Depends
from sqlalchemy import delete, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.config import VERIFICATION_CODE_EXPIRE_MINUTES
from app.consents import ensure_sensitive_info_consent
from app.database import get_db
from app.email_utils import build_email, mask_email, send_email
from app.errors import AppError, ErrorCode
from app.models import EmailVerification, Note, Review, ReviewPhoto, Route, RouteDailyUsage, User
from app.queries import get_user_by_email
from app.review_photos import remove_files
from app.rate_limit import (
    EMAIL_SEND_LIMITS,
    VERIFY_LIMITS,
    clear_all_login_failures,
    clear_password_check_failures,
    ensure_password_check_allowed,
    record_password_check_failure,
)
from app.schemas import (
    ChangePasswordRequest,
    ConsentUpdateRequest,
    DeleteAccountRequest,
    EmailChangeConfirmRequest,
    EmailChangeResponse,
    EmailChangeSendCodeRequest,
    MessageResponse,
    TokenResponse,
    UserResponse,
    UserUpdateRequest,
)
from app.security import (
    AuthContext,
    create_access_token,
    get_auth_context,
    get_current_user,
    hash_password,
    revoke_all_tokens,
    verify_password,
)
from app.verification import check_code, discard_code, email_change_purpose, issue_code

logger = logging.getLogger("routy.users")

router = APIRouter(prefix="/users", tags=["users"])


# 현재 비밀번호 확인 (틀린 횟수 제한 포함) → 비밀번호 변경·탈퇴에서 사용
def _check_current_password(user: User, password: str, message: str | None = None) -> None:
    ensure_password_check_allowed(user.id)
    if not verify_password(password, user.password_hash):
        record_password_check_failure(user.id)
        raise AppError(ErrorCode.WRONG_CURRENT_PASSWORD, message)
    clear_password_check_failures(user.id)


# 내 정보 조회
@router.get("/me", response_model=UserResponse)
def get_me(current_user: User = Depends(get_current_user)):
    return current_user


# 내 정보 수정 (보낸 항목만 바뀜)
@router.patch("/me", response_model=UserResponse)
def update_me(
    body: UserUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    updates = body.model_dump(exclude_unset=True, mode="json")

    adds_sensitive_info = bool(updates.get("avoided_ingredients")) or updates.get("sensitivity") not in (None, "NONE")
    if adds_sensitive_info:
        ensure_sensitive_info_consent(current_user)

    for field, value in updates.items():
        setattr(current_user, field, value)

    db.commit()
    db.refresh(current_user)
    return current_user


# 동의 변경 (민감정보 동의를 철회하면 민감도·피하고 싶은 성분도 지움)
@router.put("/me/consents", response_model=UserResponse)
def update_consents(
    body: ConsentUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    now = datetime.now(timezone.utc)

    if body.sensitive_info is True and not current_user.sensitive_info_agreed:
        current_user.sensitive_info_agreed_at = now
    elif body.sensitive_info is False:
        current_user.sensitive_info_agreed_at = None
        current_user.avoided_ingredients = []
        current_user.sensitivity = "NONE"

    if body.marketing is True and not current_user.marketing_agreed:
        current_user.marketing_agreed_at = now
    elif body.marketing is False:
        current_user.marketing_agreed_at = None

    db.commit()
    db.refresh(current_user)
    return current_user


# 비밀번호 변경: 다른 기기 로그인은 끊고, 지금 기기에는 새 토큰 발급
@router.put("/me/password", response_model=TokenResponse)
def change_password(
    body: ChangePasswordRequest,
    auth: AuthContext = Depends(get_auth_context),
    db: Session = Depends(get_db),
):
    user = auth.user
    _check_current_password(user, body.current_password)

    if verify_password(body.new_password, user.password_hash):
        raise AppError(ErrorCode.SAME_AS_CURRENT_PASSWORD)

    user.password_hash = hash_password(body.new_password)
    revoke_all_tokens(user)
    db.commit()

    token, expires_in = create_access_token(user, auth.remember_me)
    return {"access_token": token, "token_type": "bearer", "expires_in": expires_in}


# 이메일 변경 1단계: 새 이메일로 인증 코드 발송
@router.post("/me/email/send-code", response_model=MessageResponse, dependencies=EMAIL_SEND_LIMITS)
def send_email_change_code(
    body: EmailChangeSendCodeRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if body.new_email == current_user.email:
        raise AppError(ErrorCode.SAME_AS_CURRENT_EMAIL)
    if get_user_by_email(db, body.new_email):
        raise AppError(ErrorCode.EMAIL_TAKEN)

    purpose = email_change_purpose(current_user.id)
    code = issue_code(db, body.new_email, purpose)
    subject, text = build_email(
        "email_change_code", body.lang.value, code=code, minutes=VERIFICATION_CODE_EXPIRE_MINUTES
    )
    if not send_email(body.new_email, subject, text):
        discard_code(db, body.new_email, purpose)
        raise AppError(ErrorCode.EMAIL_SEND_FAILED)

    return {"message": "인증 코드가 새 이메일로 발송되었습니다"}


# 이메일 변경 2단계: 비밀번호와 코드를 확인한 뒤 이메일을 바꾼다
# 바뀐 뒤: 다른 기기 로그인은 끊고(지금 기기는 새 토큰), 예전 이메일로 변경 알림을 보낸다
@router.put("/me/email", response_model=EmailChangeResponse, dependencies=VERIFY_LIMITS)
def change_email(
    body: EmailChangeConfirmRequest,
    auth: AuthContext = Depends(get_auth_context),
    db: Session = Depends(get_db),
):
    user = auth.user
    _check_current_password(user, body.password, "비밀번호가 올바르지 않습니다")
    verification = check_code(db, body.new_email, email_change_purpose(user.id), body.code)

    if get_user_by_email(db, body.new_email):
        raise AppError(ErrorCode.EMAIL_TAKEN)

    old_email = user.email
    user.email = body.new_email
    revoke_all_tokens(user)
    db.delete(verification)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise AppError(ErrorCode.EMAIL_TAKEN)
    db.refresh(user)

    subject, text = build_email("email_changed_notice", user.language, new_email=mask_email(user.email))
    if not send_email(old_email, subject, text):
        logger.warning("이메일 변경 알림 발송 실패 (user_id=%s)", user.id)

    token, expires_in = create_access_token(user, auth.remember_me)
    return {
        **UserResponse.model_validate(user).model_dump(),
        "access_token": token,
        "token_type": "bearer",
        "expires_in": expires_in,
    }


# 모든 기기에서 로그아웃: 지금까지 발급한 토큰을 전부 무효화
@router.post("/me/logout-all", response_model=MessageResponse)
def logout_all(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    revoke_all_tokens(current_user)
    db.commit()
    return {"message": "모든 기기에서 로그아웃되었습니다"}


# 회원탈퇴: 비밀번호 확인 후 모든 정보(노트·후기·후기 사진·쇼핑 루트 포함) 즉시 삭제
@router.delete("/me", response_model=MessageResponse)
def delete_me(
    body: DeleteAccountRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    _check_current_password(current_user, body.password, "비밀번호가 올바르지 않습니다")

    user_id = current_user.id
    username = current_user.username
    photos = list(db.scalars(select(ReviewPhoto).where(ReviewPhoto.user_id == user_id)))
    db.execute(delete(ReviewPhoto).where(ReviewPhoto.user_id == user_id))
    db.execute(delete(Note).where(Note.user_id == user_id))
    db.execute(delete(Review).where(Review.user_id == user_id))
    db.execute(delete(Route).where(Route.user_id == user_id))
    db.execute(delete(RouteDailyUsage).where(RouteDailyUsage.user_id == user_id))
    db.execute(
        delete(EmailVerification).where(
            (EmailVerification.email == current_user.email)
            | (EmailVerification.purpose == email_change_purpose(user_id))
        )
    )
    db.delete(current_user)
    db.commit()
    remove_files(photos)
    clear_all_login_failures(username)
    clear_password_check_failures(user_id)

    return {"message": "회원 탈퇴가 완료되었습니다. 모든 정보가 삭제되었습니다"}
