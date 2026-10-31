# 서버 시작점: 앱을 만들고 설정·에러 처리·API 묶음(router)을 연결한다.
# 실행: uvicorn app.main:app --reload

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app import walking
from app.access_log import hide_coordinates_in_access_log
from app.config import CORS_ORIGINS
from app.database import Base, SessionLocal, add_missing_columns, engine
from app.errors import register_error_handlers
from app.route_walks import purge_expired_store_walks
from app.routers import auth, notes, password_reset, products, stores, users
from app.verification import purge_expired_verifications

# 서버가 켜질 때: 테이블 생성(+ 새로 생긴 칸 추가) + 만료된 인증 기록·매장↔매장 구간 정리 + 길찾기 키 사용 여부 한 줄
Base.metadata.create_all(bind=engine)
if engine.url.get_backend_name() == "sqlite":
    add_missing_columns()

with SessionLocal() as startup_db:
    purge_expired_verifications(startup_db)
purge_expired_store_walks()

walking.log_startup()

# 접속 기록(uvicorn.access)에 사용자 위치 좌표(lat·lng)가 남지 않게 가린다
hide_coordinates_in_access_log()

app = FastAPI(title="Routy API")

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

# API 묶음 연결: 가입·로그인 / 비밀번호 재설정 / 내 정보 / 노트 / 제품·후기 / 매장·판매처 링크
app.include_router(auth.router)
app.include_router(password_reset.router)
app.include_router(users.router)
app.include_router(notes.router)
app.include_router(products.router)
app.include_router(stores.router)


@app.get("/")
def home():
    return {"message": "Routy Backend"}
