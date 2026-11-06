# 쇼핑 루트 하루 무료 횟수: 계정 + 서울 날짜 기준으로 DB(route_daily_usage)에 센다. 서버를 다시 켜도 남는다.
# 유료 추가 횟수를 붙일 때는 take_route_quota·refund_route_quota에 "구매한 횟수에서 빼기·되돌리기"만 더하면 된다.

import logging
from collections.abc import Iterator
from contextlib import contextmanager
from datetime import date, datetime, time, timedelta
from enum import Enum

from sqlalchemy import update
from sqlalchemy.dialects import postgresql, sqlite
from sqlalchemy.orm import Session

from app import database
from app.config import ROUTE_FREE_DAILY_CREATES, ROUTE_FREE_DAILY_REFRESHES
from app.errors import AppError, ErrorCode
from app.models import RouteDailyUsage, User
from app.stores import SEOUL, now_seoul

logger = logging.getLogger("routy.route_quota")


class QuotaKind(str, Enum):
    CREATE = "create"
    REFRESH = "refresh"


FREE_LIMITS = {QuotaKind.CREATE: ROUTE_FREE_DAILY_CREATES, QuotaKind.REFRESH: ROUTE_FREE_DAILY_REFRESHES}
COLUMNS = {QuotaKind.CREATE: RouteDailyUsage.creates, QuotaKind.REFRESH: RouteDailyUsage.refreshes}


def resets_at(now: datetime) -> datetime:
    return datetime.combine(now.astimezone(SEOUL).date() + timedelta(days=1), time(0), tzinfo=SEOUL)


# 하루 횟수 1번 차감 (다 썼으면 ROUTE_DAILY_LIMIT_REACHED). 검사+증가를 UPDATE 한 번으로 해서 동시 요청에도 안전
# 바로 commit한다 (안 하면 뒤의 confirm_route가 SQLite 잠금에 걸림)
def take_route_quota(db: Session, user: User, kind: QuotaKind) -> date:
    now = now_seoul()
    day, limit, column = now.date(), FREE_LIMITS[kind], COLUMNS[kind]
    dialect = postgresql if db.get_bind().dialect.name == "postgresql" else sqlite
    db.execute(
        dialect.insert(RouteDailyUsage)
        .values(user_id=user.id, day=day, creates=0, refreshes=0)
        .on_conflict_do_nothing(index_elements=["user_id", "day"])
    )
    taken = db.execute(
        update(RouteDailyUsage)
        .where(RouteDailyUsage.user_id == user.id, RouteDailyUsage.day == day, column < limit)
        .values({column.key: column + 1})
    ).rowcount
    db.commit()
    if taken != 1:
        raise AppError(
            ErrorCode.ROUTE_DAILY_LIMIT_REACHED,
            extra={"kind": kind.value, "limit": limit, "resets_at": resets_at(now).isoformat()},
        )
    return day


# 쓴 1번을 되돌린다 (그날 줄에서, 0 밑으로는 내리지 않음). 요청 세션이 깨졌을 수 있어서 따로 연 세션에서 바로 commit
def refund_route_quota(user_id: int, kind: QuotaKind, day: date) -> None:
    column = COLUMNS[kind]
    with database.SessionLocal() as db:
        db.execute(
            update(RouteDailyUsage)
            .where(RouteDailyUsage.user_id == user_id, RouteDailyUsage.day == day, column > 0)
            .values({column.key: column - 1})
        )
        db.commit()


# 횟수를 먼저 차감하고 안의 일을 한다. 정상 거절(AppError)은 그대로 세고, 서버 오류만 되돌린다
@contextmanager
def spend_route_quota(db: Session, user: User, kind: QuotaKind) -> Iterator[None]:
    user_id = user.id
    day = take_route_quota(db, user, kind)
    try:
        yield
    except AppError:
        raise
    except Exception:
        db.rollback()                   # 요청 세션의 쓰기 잠금을 먼저 풀어야 되돌리기가 기다리지 않는다
        try:
            refund_route_quota(user_id, kind, day)
        except Exception:
            logger.exception("루트 하루 횟수 되돌리기 실패 (user_id=%s, kind=%s)", user_id, kind.value)
        raise
