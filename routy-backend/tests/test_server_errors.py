# 예상 못 한 서버 오류(500) 응답 형식·CORS 헤더, 로그에 개인정보가 남지 않는지, 검색어의 %·_ 처리 테스트

import logging
import os
import subprocess
import sys
from datetime import datetime, timezone
from pathlib import Path

import pytest

from app import email_utils, logging_setup
from conftest import bearer
from app.config import CORS_ORIGINS
from app.main import app

BOOM_PATH = "/__test_boom"


# 일부러 예외를 내는 테스트용 경로 (테스트가 끝나면 뺀다)
@pytest.fixture
def boom_route():
    def boom():
        raise RuntimeError("일부러 낸 오류")

    app.add_api_route(BOOM_PATH, boom, methods=["GET"])
    yield
    app.router.routes[:] = [route for route in app.router.routes if getattr(route, "path", None) != BOOM_PATH]


def test_unexpected_error_is_json_500_with_cors_header(client, boom_route, caplog):
    origin = CORS_ORIGINS[0]
    with caplog.at_level(logging.ERROR, logger="routy.errors"):
        response = client.get(f"{BOOM_PATH}?lat=37.5636&lng=126.9850", headers={"Origin": origin})

    assert response.status_code == 500
    assert response.json() == {"code": "INTERNAL_ERROR", "message": "서버에 문제가 생겼습니다. 잠시 후 다시 시도해주세요"}
    assert response.headers["access-control-allow-origin"] == origin     # 브라우저에 CORS 에러가 아닌 500으로 보인다

    logged = "\n".join(record.getMessage() for record in caplog.records)
    assert f"GET {BOOM_PATH}" in logged
    assert "37.5636" not in logged and "126.985" not in logged         # 쿼리(위치 좌표)는 로그에 남기지 않음


def test_normal_errors_keep_their_format(client):
    response = client.get("/products/P9999", headers={"Origin": CORS_ORIGINS[0]})
    assert response.status_code == 404
    assert response.json()["code"] == "PRODUCT_NOT_FOUND"


def test_email_failure_log_hides_address(monkeypatch, caplog):
    class FailingSMTP:
        def __init__(self, *args, **kwargs):
            raise OSError("recipient secret.person@gmail.com refused")

    monkeypatch.setattr(email_utils, "EMAIL_BACKEND", "smtp")
    monkeypatch.setattr(email_utils, "GMAIL_ADDRESS", "sender@gmail.com")
    monkeypatch.setattr(email_utils, "GMAIL_PASSWORD", "app-password")
    monkeypatch.setattr(email_utils.smtplib, "SMTP_SSL", FailingSMTP)
    with caplog.at_level(logging.ERROR, logger="routy.email"):
        assert email_utils.send_email("secret.person@gmail.com", "제목", "본문") is False

    logged = "\n".join(record.getMessage() for record in caplog.records)
    assert f"이메일 발송 실패 ({email_utils.mask_email('secret.person@gmail.com')}): OSError" in logged
    assert email_utils.mask_email("secret.person@gmail.com").startswith("se*")
    assert "secret.person" not in caplog.text


@pytest.mark.parametrize("backend, warned", [("console", True), ("smtp", False)])
def test_console_email_backend_warns_at_startup(monkeypatch, caplog, backend, warned):
    monkeypatch.setattr(email_utils, "EMAIL_BACKEND", backend)
    with caplog.at_level(logging.WARNING, logger="routy.email"):
        email_utils.log_startup()
    assert ("EMAIL_BACKEND=console" in caplog.text) is warned


# 검색어의 %, _ 는 와일드카드가 아니라 글자 그대로
@pytest.mark.parametrize("q", ["_", "%", "토_너", "\\"])
def test_search_treats_wildcards_as_text(client, catalog, q):
    response = client.get("/products", params={"q": q})
    assert response.status_code == 200
    assert response.json()["items"] == []


def test_search_still_matches_normal_text(client, catalog):
    ids = [item["id"] for item in client.get("/products", params={"q": "토너"}).json()["items"]]
    assert sorted(ids) == ["P0001", "P0002", "P0003"]


# DB 오류 메시지(→ 오류 로그)에 넣은 값이 들어가지 않는다
def test_db_error_message_hides_values(client):
    from sqlalchemy.exc import IntegrityError

    from app.database import SessionLocal, engine
    from app.models import EmailVerification

    assert engine.hide_parameters is True
    now = datetime.now(timezone.utc)
    row = dict(email="secret.person@gmail.com", purpose="signup", code="123456", expires_at=now, sent_at=now)
    with SessionLocal() as db:
        db.add(EmailVerification(**row))
        db.commit()
        db.add(EmailVerification(**row))          # 이메일+용도 중복 → 제약 위반
        with pytest.raises(IntegrityError) as caught:
            db.commit()
    message = str(caught.value)
    assert "INSERT INTO email_verifications" in message       # SQL 구조는 남음
    assert "secret.person" not in message and "123456" not in message


# LOG_LEVEL 오타는 알아보기 쉬운 메시지로 서버가 켜지지 않는다
def test_log_level_typo_gives_clear_error():
    env = {**os.environ, "LOG_LEVEL": "INFP", "PYTHONIOENCODING": "utf-8"}   # 윈도우에서도 한글 메시지를 그대로 읽게
    result = subprocess.run(
        [sys.executable, "-c", "import app.config"], cwd=Path(__file__).resolve().parent.parent,
        env=env, capture_output=True, text=True, encoding="utf-8", errors="replace",
    )
    assert result.returncode != 0
    assert "LOG_LEVEL은 DEBUG, INFO, WARNING, ERROR, CRITICAL 중 하나여야 합니다 (지금 값: INFP)" in result.stderr


# 주소의 번호·페이지가 DB 정수 범위를 넘어도 500이 아니라 422
@pytest.mark.parametrize("method, path, body", [
    ("GET", "/routes/99999999999999999999", None),
    ("DELETE", "/routes/99999999999999999999", None),
    ("POST", "/routes/99999999999999999999/refresh", {"lat": 37.56, "lng": 126.98}),
    ("PATCH", "/reviews/99999999999999999999", {"rating": 5}),
    ("DELETE", "/reviews/99999999999999999999", None),
    ("GET", "/products/P0001/reviews?page=999999999999999999999", None),
    ("GET", "/products?page=10001", None),
    ("GET", "/stores?page=10001", None),
])
def test_huge_ids_and_pages_are_rejected(client, catalog, signup, login, method, path, body):
    signup()
    headers = bearer(login().json()["access_token"])
    response = client.request(method, path, json=body, headers=headers)
    assert response.status_code == 422, response.json()
    assert response.json()["code"] == "VALIDATION_ERROR"


@pytest.fixture
def restore_log_handlers():
    names = ("", "uvicorn", "uvicorn.access")
    before = {name: list(logging.getLogger(name).handlers) for name in names}
    yield
    for name in names:
        logger = logging.getLogger(name)
        for handler in [h for h in logger.handlers if h not in before[name]]:
            logger.removeHandler(handler)
            handler.close()


def test_log_file_folder_is_created(monkeypatch, tmp_path, restore_log_handlers):
    target = tmp_path / "logs" / "nested" / "app.log"
    monkeypatch.setattr(logging_setup, "LOG_FILE", str(target))
    logging_setup.configure_logging()
    logging.getLogger("routy.test").warning("파일 로그 확인")
    assert "파일 로그 확인" in target.read_text(encoding="utf-8")


def test_unwritable_log_file_gives_clear_error(monkeypatch, tmp_path, restore_log_handlers):
    blocker = tmp_path / "not-a-folder"
    blocker.write_text("")
    monkeypatch.setattr(logging_setup, "LOG_FILE", str(blocker / "app.log"))     # 폴더 자리에 파일이 있음
    with pytest.raises(RuntimeError, match="LOG_FILE 경로에 쓸 수 없습니다"):
        logging_setup.configure_logging()


# 3.10 미만이면 알아보기 쉬운 메시지로 멈춘다 (버전 값을 바꿔 끼워 확인)
def test_old_python_gives_clear_error():
    code = "import sys; sys.version_info = (3, 9, 13); import app"
    result = subprocess.run(
        [sys.executable, "-c", code], cwd=Path(__file__).resolve().parent.parent,
        env={**os.environ, "PYTHONIOENCODING": "utf-8"}, capture_output=True, text=True, encoding="utf-8",
    )
    assert result.returncode != 0
    assert "Python 3.10 이상이 필요합니다 (지금: 3.9)" in result.stderr
