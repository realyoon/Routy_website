# 설정 모음: .env 값을 읽고, 서비스 전체에서 쓰는 숫자(만료 시간, 시도 제한 등)를 한곳에 둔다.
# 규칙을 바꾸고 싶으면 대부분 이 파일의 숫자만 고치면 된다.

import os
from pathlib import Path

from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BASE_DIR / ".env")

# 필수 비밀 값과 메일 설정 (.env에서 읽음)
SECRET_KEY = os.getenv("SECRET_KEY")
if not SECRET_KEY:
    raise RuntimeError(".env에 SECRET_KEY가 없습니다")
if len(SECRET_KEY) < 32:
    raise RuntimeError("SECRET_KEY는 32자 이상이어야 합니다")

EMAIL_BACKEND = os.getenv("EMAIL_BACKEND", "smtp").strip().lower()
if EMAIL_BACKEND not in ("smtp", "console"):
    raise RuntimeError("EMAIL_BACKEND는 smtp 또는 console 이어야 합니다")

GMAIL_ADDRESS = os.getenv("GMAIL_ADDRESS")
# 앱 비밀번호는 Google 화면에 4자씩 띄어서 보이므로, 그대로 붙여 넣어도 되게 공백을 뺀다
GMAIL_PASSWORD = (os.getenv("GMAIL_PASSWORD") or "").replace(" ", "") or None

# 로그: 수준(DEBUG/INFO/WARNING/ERROR)과 파일 위치(비우면 화면에만)
LOG_LEVEL = os.getenv("LOG_LEVEL", "INFO").strip().upper()
LOG_LEVELS = ("DEBUG", "INFO", "WARNING", "ERROR", "CRITICAL")
if LOG_LEVEL not in LOG_LEVELS:
    raise RuntimeError(f"LOG_LEVEL은 {', '.join(LOG_LEVELS)} 중 하나여야 합니다 (지금 값: {LOG_LEVEL})")
LOG_FILE = os.getenv("LOG_FILE") or None

# DB 위치와 프론트엔드 주소(CORS)
DATABASE_URL = os.getenv("DATABASE_URL") or f"sqlite:///{(BASE_DIR / 'routy.db').as_posix()}"

CORS_ORIGINS = [
    origin.strip()
    for origin in os.getenv(
        "CORS_ORIGINS", "http://localhost:3000"
    ).split(",")
    if origin.strip()
]

# Google 로그인 (OAuth). 클라이언트 ID는 공개 값이라 프론트에도 같은 값을 넣고, 시크릿은 이 서버 .env에만 둔다
# 둘 중 하나라도 비어 있으면 Google 로그인 API는 GOOGLE_NOT_CONFIGURED를 돌려준다
GOOGLE_CLIENT_ID = (os.getenv("GOOGLE_CLIENT_ID") or "").strip() or None
GOOGLE_CLIENT_SECRET = (os.getenv("GOOGLE_CLIENT_SECRET") or "").strip() or None
GOOGLE_TIMEOUT_SECONDS = 5
GOOGLE_SIGNUP_TOKEN_EXPIRE_MINUTES = 15   # Google 확인 후 가입 마무리 화면에서 쓸 수 있는 시간

# 약관 버전: 약관 내용을 바꾸면 날짜를 올린다
TERMS_VERSION = "2026-10-06"
PRIVACY_VERSION = "2026-10-06"

# 비밀번호 암호화 강도와 로그인 토큰 유효 시간
BCRYPT_ROUNDS = int(os.getenv("BCRYPT_ROUNDS", "12"))

JWT_ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_HOURS = 24
REMEMBER_ME_EXPIRE_DAYS = 30
PASSWORD_RESET_TOKEN_EXPIRE_MINUTES = 15

# 이메일 인증 코드 규칙
VERIFICATION_CODE_EXPIRE_MINUTES = 10
VERIFIED_EMAIL_VALID_MINUTES = 30
MAX_VERIFICATION_ATTEMPTS = 5
RESEND_COOLDOWN_SECONDS = 60

# 로그인·비밀번호 틀림 제한 (무차별 대입 방지)
MAX_LOGIN_FAILURES_PER_IP = 5
LOGIN_FAILURE_WINDOW_MINUTES = 15
MAX_ACCOUNT_LOGIN_FAILURES = 20
ACCOUNT_LOCK_MINUTES = 15

MAX_PASSWORD_CHECK_FAILURES = 5
PASSWORD_CHECK_WINDOW_MINUTES = 15

# API 요청 횟수 제한: (최대 횟수, 기간(초))
CHECK_USERNAME_RATE_LIMIT = (60, 10 * 60)
EMAIL_RATE_LIMIT = (5, 10 * 60)
EMAIL_DAILY_RATE_LIMIT = (30, 24 * 60 * 60)
VERIFY_RATE_LIMIT = (30, 10 * 60)
LOGIN_RATE_LIMIT = (30, 10 * 60)
REVIEW_WRITE_RATE_LIMIT = (20, 10 * 60)
LINK_CLICK_RATE_LIMIT = (60, 60)

# 외부 링크 허용 도메인 (https만, 하위 도메인 포함). 브랜드 공식몰은 매장 엑셀 '코드표'에서 추가한다
# 경로까지 적은 항목(google.com/maps)은 그 경로로 시작하는 주소만 허용
ALLOWED_LINK_DOMAINS = (
    "oliveyoung.co.kr",
    "m.oliveyoung.co.kr",
    "map.naver.com",
    "naver.me",
    "maps.google.com",
    "google.com/maps",
    "maps.app.goo.gl",
)

# 매장·취급 정보·판매처 링크를 직접 확인한 지 이 일수가 지나면 is_stale (화면에 "확인한 지 오래됨")
STALE_AFTER_DAYS = 90

# 매장 좌표 검사 범위 (서울)
SEOUL_LAT_RANGE = (37.41, 37.72)
SEOUL_LNG_RANGE = (126.76, 127.19)

# 도보 거리·시간 (길찾기 API, app/walking.py). 키는 서버 .env에만 두고 프론트에는 주지 않는다. 키가 없으면 직선거리만 준다
WALKING_API_KEY = os.getenv("WALKING_API_KEY") or None
# 하루 호출 수: TMAP 무료 1,000건에서 여유 100건(개발 PC 시험·오차용)을 뺀 값. 개발 PC에서 시험할 때는 30처럼 작게
WALKING_DAILY_LIMIT = int(os.getenv("WALKING_DAILY_LIMIT", "900"))
WALKING_MAX_PER_REQUEST = 10      # 목록 한 번에 도보 정보를 붙이는 매장 수 (가까운 순 앞에서부터)
WALKING_MAX_CONCURRENT = 3        # 동시에 부르는 수 (길찾기 API의 초당 호출 제한에 걸리지 않게)
WALKING_TIMEOUT_SECONDS = 2
WALKING_PAUSE_SECONDS = 60        # 호출이 실패하면(429 포함) 이 시간 동안은 부르지 않고 직선거리만 준다
WALKING_ROUTE_SHARE = 1 / 3       # 하루 호출 수 중 쇼핑 루트 몫 (900이면 루트 300, 목록 600). 루트는 목록 몫을 빌려 쓸 수 있다
WALKING_PUBLIC_SHARE = 0.7        # 목록 몫의 70%까지는 누구나, 나머지 30%는 로그인 사용자만
WALKING_MAX_STRAIGHT_M = 1500     # 직선거리가 이보다 먼 매장은 걸어가기 멀어서 도보 계산을 하지 않는다
WALKING_CACHE_GRID_M = 50         # 현재 위치를 이 간격으로 반올림해 캐시 키로 쓴다 (API에도 반올림한 좌표를 보낸다)
WALKING_CACHE_SECONDS = 20 * 60   # 도보 결과를 서버 메모리에만 이 시간 동안 둔다 (DB·로그에는 남기지 않음)
WALKING_CACHE_MAX_ITEMS = 20000
STORE_WALK_CACHE_HOURS = 23      # 매장↔매장 구간 결과를 DB에 두는 시간 (TMAP 약관: 24시간 넘게 쓰지 않기)
ROUTE_PATH_MAX_POINTS = 300       # 쇼핑 루트 지도용 경로: 한 구간 최대 점 수 (넘으면 처음·끝은 두고 고르게 솎음)
ROUTE_PATH_DECIMALS = 5           # 경로 좌표 소수점 자리 (5자리 ≈ 1m)

# 쇼핑 루트: 매장 조합은 추정 도보 거리로 고르고(API 0건), 정해진 순서만 실제 도보 경로로 확인한다
ROUTE_MAX_STORES = 5              # 매장 최대 5곳 → 구간 최대 5개 (현재 위치 → 매장 5곳, 도착지는 받지 않음)
WALKING_DETOUR_FACTOR = 1.3       # 추정 도보 거리 = 직선거리 × 1.3
WALKING_SPEED_M_PER_MIN = 67      # 추정 도보 시간: 시속 4km
ROUTE_MAX_PRODUCTS = 10           # 루트 한 번에 고를 수 있는 제품 수
ROUTE_DWELL_MINUTES = 20          # 매장 1곳에 머무는 시간 (들어간 시각부터)
ROUTE_MAX_WAIT_MINUTES = 30       # 도착했는데 아직 안 열었으면 이 시간 안에 여는 경우만 기다린다
ROUTE_MAX_RADIUS_M = 3000         # 현재 위치에서 직선 3km 안의 매장만 후보
ROUTE_CANDIDATES_PER_PRODUCT = 3  # 제품마다 가까운 매장 3곳만 후보로 남긴다
ROUTE_MAX_CANDIDATES = 12         # 후보 매장은 합쳐서 최대 12곳 (조합 1,585개 × 순서 최대 120개)
ROUTE_MAX_DEPARTURE_HOURS = 72    # 출발 시각은 지금부터 72시간 안 (여행 중 일정용)
ROUTE_MAX_SAVED = 10              # 사용자당 최근 루트 10개만 보관
ROUTE_FREE_DAILY_CREATES = 10     # 하루 무료: 루트 만들기 (계정·서울 날짜 기준, DB에 센다)
ROUTE_FREE_DAILY_REFRESHES = 20   # 하루 무료: 출발 전 새로고침
ROUTE_PREVIEW_RATE_LIMIT = (10, 10 * 60)          # 로그인 없이 루트 미리보기: IP당 10분에 10번
ROUTE_PREVIEW_DAILY_RATE_LIMIT = (40, 24 * 60 * 60)  # 로그인 없이 루트 미리보기: IP당 하루 40번 (TMAP 무료 한도 보호)

# 도보 계산 제한 (목록 요청 1번 = 1번). 넘으면 에러 없이 직선거리만 준다
WALKING_IP_RATE_LIMIT = (30, 10 * 60)              # 비로그인: IP당
WALKING_IP_DAILY_RATE_LIMIT = (200, 24 * 60 * 60)  # 비로그인: IP당
WALKING_USER_DAILY_RATE_LIMIT = (100, 24 * 60 * 60)   # 로그인: 계정당 (같은 호텔 Wi-Fi 등 IP를 나눠 쓰는 경우를 위해 IP 제한 대신)

# 후기 사진: 저장 폴더와 제한 (.env의 UPLOAD_DIR로 바꿀 수 있음, 비우면 routy-backend/uploads)
UPLOAD_DIR = Path(os.getenv("UPLOAD_DIR") or BASE_DIR / "uploads")
REVIEW_PHOTO_MAX_COUNT = 5                     # 후기 1개당 최대 장 수
REVIEW_PHOTO_MAX_BYTES = 10 * 1024 * 1024      # 1장 최대 10MB (올리는 원본 기준)
REVIEW_PHOTO_MAX_PIXELS = 40_000_000           # 이보다 큰 그림은 받지 않는다 (압축 폭탄 방지)
REVIEW_PHOTO_MAX_SIDE = 2048                   # 저장할 때 긴 변을 이 크기로 줄인다
REVIEW_PHOTO_PENDING_HOURS = 24                # 올렸지만 후기에 붙이지 않은 사진은 하루 뒤 삭제
REVIEW_PHOTO_MAX_PENDING = 10                  # 사용자당 후기에 아직 안 붙인 사진 최대 수
REVIEW_PHOTO_UPLOAD_RATE_LIMIT = (30, 10 * 60) # 사진 올리기: IP당 10분에 30장
