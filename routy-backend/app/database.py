# DB 연결: SQLite 파일(routy.db)에 연결하고, 요청마다 DB 세션을 열고 닫는다.

import json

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


# (테이블, 칸, 추가할 때 쓰는 정의). 기존 회원은 other, 기존 매장·취급 정보는 운영 중(1)
NEW_COLUMNS = (
    ("users", "country", "VARCHAR(10) NOT NULL DEFAULT 'other'"),
    ("stores", "active", "BOOLEAN NOT NULL DEFAULT 1"),
    ("store_products", "active", "BOOLEAN NOT NULL DEFAULT 1"),
    ("store_walks", "path", "JSON"),        # 예전 줄은 NULL → 캐시에 없는 것으로 보고 다시 부름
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
    normalize_codes()


# 국가·언어 코드를 프론트엔드 값으로 바꾼 뒤, 예전 값으로 저장된 기록을 새 값으로 고친다
# 국가: JP → jp (대문자 → 소문자), HK → other / 언어: zh-TW → zh-CN
CODE_TABLES = ("users", "reviews", "link_clicks")


def normalize_codes():
    with engine.begin() as conn:
        tables = {row[0] for row in conn.exec_driver_sql("SELECT name FROM sqlite_master WHERE type='table'")}
        for table in CODE_TABLES:
            if table not in tables:
                continue
            columns = {row[1] for row in conn.exec_driver_sql(f"PRAGMA table_info({table})")}
            if "country" in columns:
                conn.exec_driver_sql(f"UPDATE {table} SET country = 'other' WHERE country IN ('HK', 'hk')")
                conn.exec_driver_sql(f"UPDATE {table} SET country = lower(country) WHERE country <> lower(country)")
            if "language" in columns:
                conn.exec_driver_sql(f"UPDATE {table} SET language = 'zh-CN' WHERE language = 'zh-TW'")
        store_columns = {row[1] for row in conn.exec_driver_sql("PRAGMA table_info(stores)")} if "stores" in tables else set()
        if "languages_supported" in store_columns:
            rows = conn.exec_driver_sql(
                "SELECT id, languages_supported FROM stores WHERE languages_supported LIKE '%zh-TW%'"
            ).fetchall()
            for store_id, raw in rows:
                languages = list(dict.fromkeys("zh-CN" if v == "zh-TW" else v for v in json.loads(raw or "[]")))
                conn.exec_driver_sql(
                    "UPDATE stores SET languages_supported = ? WHERE id = ?", (json.dumps(languages), store_id)
                )


# API 요청 하나당 DB 세션 하나를 열고, 끝나면 자동으로 닫는다
def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
