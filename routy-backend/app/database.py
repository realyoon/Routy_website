# DB 연결: SQLite 파일(routy.db)에 연결하고, 요청마다 DB 세션을 열고 닫는다.

from sqlalchemy import create_engine
from sqlalchemy.orm import DeclarativeBase, sessionmaker

from app.config import DATABASE_URL

# SQLite: 여러 요청이 동시에 쓸 때 'database is locked'로 바로 실패하지 않고 최대 15초 기다린다
# hide_parameters: DB 오류 메시지에 넣은 값(이메일·아이디·메모 등)을 빼고 SQL 구조만 남긴다 (오류 로그에 개인정보가 남지 않게)
engine = create_engine(
    DATABASE_URL,
    hide_parameters=True,
    connect_args={"check_same_thread": False, "timeout": 15} if DATABASE_URL.startswith("sqlite") else {},
)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


# 모든 테이블(models.py)이 상속받는 기본 클래스
class Base(DeclarativeBase):
    pass


# (테이블, 칸, 추가할 때 쓰는 정의). 기존 회원은 OTHER, 기존 매장·취급 정보는 운영 중(1)
NEW_COLUMNS = (
    ("users", "country", "VARCHAR(10) NOT NULL DEFAULT 'OTHER'"),
    ("stores", "active", "BOOLEAN NOT NULL DEFAULT 1"),
    ("store_products", "active", "BOOLEAN NOT NULL DEFAULT 1"),
)


# 예전 routy.db에 새로 생긴 칸이 없으면 추가한다
def add_missing_columns():
    with engine.begin() as conn:
        for table, column, definition in NEW_COLUMNS:
            if not conn.exec_driver_sql(f"SELECT name FROM sqlite_master WHERE type='table' AND name='{table}'").first():
                continue
            columns = {row[1] for row in conn.exec_driver_sql(f"PRAGMA table_info({table})")}
            if column not in columns:
                conn.exec_driver_sql(f"ALTER TABLE {table} ADD COLUMN {column} {definition}")


# API 요청 하나당 DB 세션 하나를 열고, 끝나면 자동으로 닫는다
def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
