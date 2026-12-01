# 서버 시작점: 앱을 만들고 설정·에러 처리·API 묶음(router)을 연결한다.
# 실행: uvicorn app.main:app --reload

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app import email_utils, walking
from app.access_log import hide_coordinates_in_access_log
from app.catalog import refresh_review_authors
from app.config import CORS_ORIGINS
from app.database import Base, SessionLocal, add_missing_columns, engine
from app.errors import CatchUnhandledErrors, register_error_handlers
from app.logging_setup import configure_logging
from app.route_walks import purge_expired_store_walks
from app.review_photos import purge_pending_photos
from app.routers import auth, notes, password_reset, products, review_photos, routes, stores, users
from app.verification import purge_expired_verifications

configure_logging()

# 서버가 켜질 때: 테이블 생성(+ 새로 생긴 칸 추가) + 만료된 인증 기록·매장↔매장 구간·루트의 TMAP 값 정리 + 후기 작성자 이름 새 규칙으로 + 길찾기 키 사용 여부 한 줄
Base.metadata.create_all(bind=engine)
if engine.url.get_backend_name() == "sqlite":
    add_missing_columns()

with SessionLocal() as startup_db:
    purge_expired_verifications(startup_db)
    routes.purge_expired_route_walks(startup_db)
    refresh_review_authors(startup_db)
    startup_db.commit()
    purge_pending_photos(startup_db)
purge_expired_store_walks()

walking.log_startup()
email_utils.log_startup()

# 접속 기록(uvicorn.access)에 사용자 위치 좌표(lat·lng)가 남지 않게 가린다
hide_coordinates_in_access_log()

app = FastAPI(title="Routy API")

# 예상 못 한 예외 → INTERNAL_ERROR(500). CORS보다 먼저 등록해야 CORS 안쪽에 들어가 500에도 CORS 헤더가 붙는다
app.add_middleware(CatchUnhandledErrors)

# 프론트엔드(localhost:3000 등)에서 이 API를 부를 수 있게 허용
app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ORIGINS,
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

# 에러 응답 형식 통일 (errors.py)
register_error_handlers(app)

# API 묶음 연결: 가입·로그인 / 비밀번호 재설정 / 내 정보 / 노트 / 제품·후기 / 매장·판매처 링크 / 쇼핑 루트
app.include_router(auth.router)
app.include_router(password_reset.router)
app.include_router(users.router)
app.include_router(notes.router)
app.include_router(products.router)
app.include_router(review_photos.router)
app.include_router(stores.router)
app.include_router(routes.router)


@app.get("/")
def home():
    return {"message": "Routy Backend"}
