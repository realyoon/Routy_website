# 매장 공통 도구: 서울 시간, 영업시간 해석·영업 중 판정, 오래된 정보, 국제 전화번호, 거리 계산, 외부 링크 도메인 검사.

import math
import re
from datetime import date, datetime, timedelta, timezone
from urllib.parse import urlsplit

from app.config import ALLOWED_LINK_DOMAINS, STALE_AFTER_DAYS

# 서울 시간 (한국은 서머타임이 없어 UTC+9 고정). 서버 시간대와 상관없이 이 값을 쓴다
SEOUL = timezone(timedelta(hours=9), "Asia/Seoul")
WEEKDAYS = ("mon", "tue", "wed", "thu", "fri", "sat", "sun")


# 현재 서울 시각은 이 함수로만 얻는다 (테스트에서 바꿔 끼울 수 있게)
def now_seoul() -> datetime:
    return datetime.now(SEOUL)


# ---------- 영업시간
HOURS_PATTERN = re.compile(r"(\d{1,2}):(\d{2})\s*[-~]\s*(\d{1,2}):(\d{2})")


# "10:00-22:00" 형식 검사 후 두 자리로 맞춘다. 끝이 시작보다 이르면 자정을 넘기는 영업 (예: 10:00-02:00)
def parse_hours(text: str) -> str:
    match = HOURS_PATTERN.fullmatch(text.strip())
    if not match:
        raise ValueError(f"'{text}'는 HH:MM-HH:MM 형식이 아님")
    start_h, start_m, end_h, end_m = (int(part) for part in match.groups())
    if start_h > 23 or start_m > 59 or end_m > 59 or end_h > 24 or (end_h == 24 and end_m > 0):
        raise ValueError(f"'{text}'에 없는 시각이 있음")
    if (start_h, start_m) == (end_h, end_m):
        raise ValueError(f"'{text}'는 시작과 끝이 같음 (하루 종일이면 00:00-24:00)")
    return f"{start_h:02d}:{start_m:02d}-{end_h:02d}:{end_m:02d}"


def _span(hours: str) -> tuple[int, int]:
    start, end = hours.split("-")
    to_minutes = lambda hhmm: int(hhmm[:2]) * 60 + int(hhmm[3:])  # noqa: E731
    return to_minutes(start), to_minutes(end)


# 지금 적용되는 영업의 마감 시각 ("02:00"), 닫혀 있으면 None
# 오늘 영업시간 + 전날 자정을 넘겨 이어지는 영업시간까지 본다 (화 01:30이면 월요일 10:00-02:00 → "02:00"). 휴무(null)는 닫힘
def open_until(opening_hours: dict, now: datetime) -> str | None:
    now = now.astimezone(SEOUL)
    minute = now.hour * 60 + now.minute
    yesterday = opening_hours.get(WEEKDAYS[(now.weekday() - 1) % 7])
    if yesterday:
        start, end = _span(yesterday)
        if end < start and minute < end:
            return yesterday[-5:]
    today = opening_hours.get(WEEKDAYS[now.weekday()])
    if today:
        start, end = _span(today)
        if (start < end and start <= minute < end) or (end < start and minute >= start):
            return today[-5:]
    return None


def is_open(opening_hours: dict, now: datetime) -> bool:
    return open_until(opening_hours, now) is not None


def today_hours(opening_hours: dict, now: datetime) -> str | None:
    return opening_hours.get(WEEKDAYS[now.astimezone(SEOUL).weekday()])


# ---------- 오래된 정보
# 직접 확인한 날(verified_at)로부터 STALE_AFTER_DAYS일이 지나면 "확인한 지 오래됨"
def is_stale(verified_at: date, now: datetime) -> bool:
    return (now.astimezone(SEOUL).date() - verified_at).days > STALE_AFTER_DAYS


# ---------- 전화번호
# 국내 번호를 외국 유심 폰에서 걸 수 있는 국제 형식으로: "02-000-0001" → "+82-2-000-0001"
# 이미 +로 시작하면 그대로. 15xx·16xx·18xx 전국대표번호는 해외에서 걸 수 없어 None
def international_phone(phone: str | None) -> str | None:
    if not phone:
        return None
    phone = "-".join(phone.split())
    if phone.startswith("+"):
        return phone
    if phone.startswith(("15", "16", "18")) or not phone.startswith("0"):
        return None
    return "+82-" + phone[1:].lstrip("-")


# ---------- 거리 (m, 지구를 구로 보고 계산)
def distance_m(lat1: float, lng1: float, lat2: float, lng2: float) -> int:
    phi1, phi2 = math.radians(lat1), math.radians(lat2)
    d_phi, d_lambda = math.radians(lat2 - lat1), math.radians(lng2 - lng1)
    a = math.sin(d_phi / 2) ** 2 + math.cos(phi1) * math.cos(phi2) * math.sin(d_lambda / 2) ** 2
    return round(2 * 6_371_000 * math.asin(math.sqrt(a)))


# ---------- 외부 링크 검사
DOMAIN_PATTERN = re.compile(r"[a-z0-9-]+(\.[a-z0-9-]+)+")


# https이고 허용 도메인(하위 도메인 포함)일 때만 통과. 'oliveyoung.co.kr.evil.com' 같은 주소는 거부
def is_allowed_link(url: str, extra_domains: tuple[str, ...] | list[str] = ()) -> bool:
    if not url or any(char.isspace() for char in url):
        return False
    try:
        parsed = urlsplit(url)
        port = parsed.port
    except ValueError:
        return False
    if parsed.scheme != "https" or not parsed.hostname or parsed.username or parsed.password:
        return False
    if port not in (None, 443):
        return False

    host = parsed.hostname.lower().rstrip(".")
    for rule in (*ALLOWED_LINK_DOMAINS, *extra_domains):
        domain, _, path = rule.lower().partition("/")
        if host != domain and not host.endswith("." + domain):
            continue
        if not path or parsed.path == f"/{path}" or parsed.path.startswith(f"/{path}/"):
            return True
    return False
