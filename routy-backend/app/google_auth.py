# Google 로그인: 프론트가 받은 인가 코드(code)를 Google에 보내 확인된 이메일을 얻는다.
# 시크릿(GOOGLE_CLIENT_SECRET)은 서버에서만 쓰고 프론트에는 주지 않는다.
#
# id_token은 Google 토큰 주소에서 HTTPS로 직접 받은 값이라 서명 확인 대신
# 발급자·대상(aud)·만료·이메일 확인 여부만 검사한다 (OpenID Connect Core 3.1.3.7).

import json
import logging
import time
import urllib.error
import urllib.parse
import urllib.request
from urllib.parse import urlsplit

import jwt

from app import config
from app.errors import AppError, ErrorCode

logger = logging.getLogger("routy.google")

TOKEN_URL = "https://oauth2.googleapis.com/token"
ISSUERS = ("accounts.google.com", "https://accounts.google.com")
# 프론트의 /{언어}/auth/google/callback 만 돌아올 주소로 받는다
LOCALES = ("ko", "en", "ja", "zh-CN")


def is_configured() -> bool:
    return bool(config.GOOGLE_CLIENT_ID and config.GOOGLE_CLIENT_SECRET)


def ensure_allowed_redirect_uri(redirect_uri: str) -> None:
    parts = urlsplit(redirect_uri)
    origin = f"{parts.scheme}://{parts.netloc}"
    allowed_paths = {f"/{locale}/auth/google/callback" for locale in LOCALES}
    if (
        origin not in config.CORS_ORIGINS
        or parts.path not in allowed_paths
        or parts.query
        or parts.fragment
    ):
        raise AppError(ErrorCode.GOOGLE_AUTH_FAILED, "허용되지 않은 돌아올 주소입니다")


def _post_form(url: str, fields: dict) -> dict:
    """테스트에서 이 함수를 가짜로 바꿔 실제 Google을 부르지 않는다."""
    data = urllib.parse.urlencode(fields).encode("utf-8")
    request = urllib.request.Request(
        url, data=data, headers={"Content-Type": "application/x-www-form-urlencoded"}
    )
    try:
        with urllib.request.urlopen(request, timeout=config.GOOGLE_TIMEOUT_SECONDS) as response:
            return json.loads(response.read().decode("utf-8"))
    except urllib.error.HTTPError as error:
        # 코드 재사용·만료, 돌아올 주소 불일치 등. 응답 본문의 error 값만 남긴다 (코드·토큰은 남기지 않음)
        try:
            reason = json.loads(error.read().decode("utf-8")).get("error")
        except Exception:
            reason = None
        logger.warning("Google 토큰 교환 실패: HTTP %s %s", error.code, reason)
    except Exception as error:
        logger.warning("Google 토큰 교환 실패: %s", type(error).__name__)
    raise AppError(ErrorCode.GOOGLE_AUTH_FAILED)


def verified_email_from_code(code: str, redirect_uri: str) -> str:
    """인가 코드를 Google 확인을 거친 이메일(소문자)로 바꾼다. 실패하면 GOOGLE_AUTH_FAILED."""
    if not is_configured():
        raise AppError(ErrorCode.GOOGLE_NOT_CONFIGURED)
    ensure_allowed_redirect_uri(redirect_uri)

    tokens = _post_form(
        TOKEN_URL,
        {
            "code": code,
            "client_id": config.GOOGLE_CLIENT_ID,
            "client_secret": config.GOOGLE_CLIENT_SECRET,
            "redirect_uri": redirect_uri,
            "grant_type": "authorization_code",
        },
    )

    id_token = tokens.get("id_token")
    if not isinstance(id_token, str):
        raise AppError(ErrorCode.GOOGLE_AUTH_FAILED)
    try:
        claims = jwt.decode(id_token, options={"verify_signature": False})
    except jwt.PyJWTError:
        raise AppError(ErrorCode.GOOGLE_AUTH_FAILED)

    email = claims.get("email")
    exp = claims.get("exp")
    if (
        claims.get("iss") not in ISSUERS
        or claims.get("aud") != config.GOOGLE_CLIENT_ID
        or not isinstance(exp, (int, float))
        or exp < time.time()
        or claims.get("email_verified") is not True
        or not isinstance(email, str)
        or "@" not in email
    ):
        raise AppError(ErrorCode.GOOGLE_AUTH_FAILED)
    return email.strip().lower()
