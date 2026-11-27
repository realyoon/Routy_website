# 요청/응답 형식. 언어·나이대·피부타입 코드는 프론트와 맞춘 값
# 국가/지역과 언어는 따로 받는다 (예: 대만 거주 + 일본어)

import re
from enum import Enum
from typing import Annotated, Literal

from fastapi import Path, Query
from pydantic import (
    AfterValidator,
    BaseModel,
    BeforeValidator,
    ConfigDict,
    EmailStr,
    Field,
    StringConstraints,
    ValidationInfo,
    field_validator,
    model_validator,
)


# 주소의 번호(후기·루트 id)와 페이지 번호 범위. DB 정수 범위(2^63-1)를 넘는 값이 들어오면 SQLite 오류로 500이 되므로 422로 막는다
# 페이지는 DB에서 OFFSET (page-1)×size로 건너뛰는 곳이 있어 같은 문제가 생긴다
MAX_DB_ID = 2**63 - 1
MAX_PAGE = 10_000
DbId = Annotated[int, Path(ge=1, le=MAX_DB_ID)]


def page_query():
    return Query(1, ge=1, le=MAX_PAGE)


# 선택지 값
# Sensitivity: "새 화장품을 쓰면 따갑거나 붉어지나요?" → 거의 없음 / 가끔 / 자주
class Language(str, Enum):
    KO = "ko"
    JA = "ja"
    ZH_CN = "zh-CN"
    EN = "en"


# 국가/지역 (프론트엔드와 같은 소문자 코드). 화면 라벨은 "국가/지역"으로 쓴다
class Country(str, Enum):
    JP = "jp"
    KR = "kr"
    CN = "cn"
    TW = "tw"
    US = "us"
    OTHER = "other"


class AgeGroup(str, Enum):
    TEENS = "teens"
    TWENTIES = "20s"
    THIRTIES = "30s"
    FORTIES = "40s"
    FIFTIES_PLUS = "50plus"


class Sensitivity(str, Enum):
    NONE = "NONE"
    SOMETIMES = "SOMETIMES"
    OFTEN = "OFTEN"


class SkinType(str, Enum):
    DRY = "DRY"
    OILY = "OILY"
    COMBINATION = "COMBINATION"
    NORMAL = "NORMAL"


# 입력값 검사 규칙: 아이디·비밀번호·피하고 싶은 성분
def _normalize_lower(value):
    if isinstance(value, str):
        return value.strip().lower()
    return value


def _check_username_rule(value: str) -> str:
    if not re.fullmatch(r"[a-z0-9]{4,20}", value):
        raise ValueError("아이디는 영문과 숫자로 4~20자여야 합니다")
    return value


COMMON_PASSWORDS = {
    "password1!", "password123!", "p@ssw0rd", "p@ssw0rd1", "p@ssw0rd!",
    "qwer1234!", "qwerty123!", "qwerty1!", "1q2w3e4r!", "1q2w3e4r5t!", "q1w2e3r4!",
    "1234qwer!", "asdf1234!", "zxcv1234!", "admin1234!", "admin123!",
    "iloveyou1!", "a1234567!", "abc12345!", "qwe123!@#",
}


def _check_password_rule(value: str) -> str:
    if not re.fullmatch(r"[\x21-\x7E]+", value):
        raise ValueError("비밀번호는 영문, 숫자, 특수문자만 사용할 수 있습니다")
    if not (
        re.search(r"[A-Za-z]", value)
        and re.search(r"\d", value)
        and re.search(r"[!-/:-@\[-`{-~]", value)
    ):
        raise ValueError("비밀번호는 영문, 숫자, 특수문자를 각각 1자 이상 포함해야 합니다")
    if value.lower() in COMMON_PASSWORDS:
        raise ValueError("너무 흔한 비밀번호예요. 다른 비밀번호를 입력해주세요")
    return value


def _dedupe(values: list[str]) -> list[str]:
    return list(dict.fromkeys(values))


# 검사 규칙을 붙인 입력 타입들 (아래 요청 형식에서 재사용)
Email = Annotated[EmailStr, BeforeValidator(_normalize_lower)]
Username = Annotated[
    str,
    BeforeValidator(_normalize_lower),
    AfterValidator(_check_username_rule),
]
UsernameInput = Annotated[str, BeforeValidator(_normalize_lower), StringConstraints(max_length=64)]
PasswordInput = Annotated[str, StringConstraints(max_length=128)]
TokenInput = Annotated[str, StringConstraints(max_length=2048)]
NewPassword = Annotated[str, Field(min_length=8, max_length=64), AfterValidator(_check_password_rule)]
VerificationCode = Annotated[str, StringConstraints(strip_whitespace=True, pattern=r"^\d{6}$")]
IngredientItem = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=30)]
AvoidedIngredients = Annotated[list[IngredientItem], Field(max_length=20), AfterValidator(_dedupe)]


# 공통 응답
class MessageResponse(BaseModel):
    message: str


# 회원가입: 아이디 중복확인 → 이메일 인증 → 가입
class CheckUsernameRequest(BaseModel):
    username: Username


class CheckUsernameResponse(BaseModel):
    available: bool
    message: str


class SendCodeRequest(BaseModel):
    email: Email
    lang: Language = Language.EN


class VerifyCodeRequest(BaseModel):
    email: Email
    code: VerificationCode


class VerifyEmailResponse(BaseModel):
    verified: bool
    message: str


class SignupAgreements(BaseModel):
    terms: bool = False
    privacy: bool = False
    age_over_14: bool = False
    sensitive_info: bool = False
    marketing: bool = False


class SignupRequest(BaseModel):
    username: Username
    email: Email
    password: NewPassword
    country: Country
    language: Language = Language.EN   # 안 보내면 영어
    age_group: AgeGroup
    skin_type: SkinType | None = None
    sensitivity: Sensitivity = Sensitivity.NONE
    avoided_ingredients: AvoidedIngredients = []
    agreements: SignupAgreements

    @field_validator("password")
    @classmethod
    def password_without_username(cls, value: str, info: ValidationInfo) -> str:
        username = info.data.get("username")
        if username and username in value.lower():
            raise ValueError("비밀번호에 아이디를 넣을 수 없습니다")
        return value


# Google 로그인: 프론트가 받은 인가 코드와 그때 쓴 돌아올 주소
class GoogleAuthRequest(BaseModel):
    code: Annotated[str, StringConstraints(min_length=1, max_length=2048)]
    redirect_uri: Annotated[str, StringConstraints(min_length=1, max_length=512)]


# 이미 가입한 이메일이면 status=login + 로그인 토큰, 처음이면 status=signup + 가입 토큰
class GoogleAuthResponse(BaseModel):
    status: Literal["login", "signup"]
    access_token: str | None = None
    token_type: str = "bearer"
    expires_in: int | None = None
    email: str | None = None
    signup_token: str | None = None


# Google 가입 마무리: 이메일·비밀번호 대신 가입 토큰을 받는다
class GoogleSignupRequest(BaseModel):
    signup_token: TokenInput
    username: Username
    country: Country
    language: Language
    age_group: AgeGroup
    skin_type: SkinType | None = None
    sensitivity: Sensitivity = Sensitivity.NONE
    avoided_ingredients: AvoidedIngredients = []
    agreements: SignupAgreements


# 내 정보: 조회·동의 변경·탈퇴·수정
class UserResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    username: str
    email: str
    country: str
    language: str
    age_group: str
    skin_type: str | None = None
    sensitivity: str
    avoided_ingredients: list[str]
    is_email_verified: bool
    terms_version: str
    privacy_version: str
    sensitive_info_agreed: bool
    marketing_agreed: bool


class ConsentUpdateRequest(BaseModel):
    sensitive_info: bool | None = None
    marketing: bool | None = None


class DeleteAccountRequest(BaseModel):
    password: PasswordInput


class UserUpdateRequest(BaseModel):
    country: Country | None = None
    language: Language | None = None
    age_group: AgeGroup | None = None
    skin_type: SkinType | None = None
    sensitivity: Sensitivity | None = None
    avoided_ingredients: AvoidedIngredients | None = None

    @model_validator(mode="after")
    def required_fields_not_null(self):
        for name in ("country", "language", "age_group", "sensitivity", "avoided_ingredients"):
            if name in self.model_fields_set and getattr(self, name) is None:
                raise ValueError(f"{name}은(는) 비울 수 없습니다")
        return self


# 로그인·아이디 찾기·비밀번호 재설정·비밀번호 변경
class LoginRequest(BaseModel):
    username: UsernameInput
    password: PasswordInput
    remember_me: bool = False


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    expires_in: int


class SignupResponse(TokenResponse):
    user: UserResponse


# 이메일 변경 응답: 바뀐 내 정보 + 새 로그인 토큰 (다른 기기는 로그아웃됨)
class EmailChangeResponse(UserResponse):
    access_token: str
    token_type: str = "bearer"
    expires_in: int


class FindUsernameRequest(BaseModel):
    email: Email
    lang: Language = Language.EN


class PasswordResetSendCodeRequest(BaseModel):
    username: UsernameInput
    email: Email
    lang: Language = Language.EN


class PasswordResetVerifyResponse(BaseModel):
    reset_token: TokenInput
    expires_in: int


class PasswordResetConfirmRequest(BaseModel):
    reset_token: TokenInput
    new_password: NewPassword


class ChangePasswordRequest(BaseModel):
    current_password: PasswordInput
    new_password: NewPassword


class EmailChangeSendCodeRequest(BaseModel):
    new_email: Email
    lang: Language = Language.EN


class EmailChangeConfirmRequest(BaseModel):
    new_email: Email
    code: VerificationCode
    password: PasswordInput
