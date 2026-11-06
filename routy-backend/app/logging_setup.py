# 로그 설정: 시각·수준·위치가 붙은 형식으로 화면에 찍고, LOG_FILE을 주면 파일에도 남긴다 (5MB씩 5개까지).
# 로그에는 위치 좌표·이메일 주소·인증 코드를 남기지 않는다 (접속 기록 좌표는 access_log.py가 가림)

import logging
from logging.handlers import RotatingFileHandler
from pathlib import Path

from app.config import LOG_FILE, LOG_LEVEL

FORMAT = "%(asctime)s %(levelname)s [%(name)s] %(message)s"
# 외부 라이브러리 중 요청 주소(쿼리에 좌표가 들어갈 수 있음)를 INFO로 찍는 것은 WARNING부터만 남긴다
QUIET_LIBRARIES = ("httpx", "httpcore", "urllib3")


def configure_logging() -> None:
    root = logging.getLogger()
    root.setLevel(LOG_LEVEL)
    for name in QUIET_LIBRARIES:
        logging.getLogger(name).setLevel(logging.WARNING)
    formatter = logging.Formatter(FORMAT)
    if not any(getattr(handler, "_routy", False) for handler in root.handlers):
        console = logging.StreamHandler()
        console.setFormatter(formatter)
        console._routy = True
        root.addHandler(console)
    if LOG_FILE:
        # 폴더가 없으면 만들고, 쓸 수 없는 경로면 LOG_LEVEL 오타처럼 이유를 알려주며 켜지지 않는다
        try:
            Path(LOG_FILE).parent.mkdir(parents=True, exist_ok=True)
            file_handler = RotatingFileHandler(LOG_FILE, maxBytes=5 * 1024 * 1024, backupCount=5, encoding="utf-8")
        except OSError as error:
            raise RuntimeError(f"LOG_FILE 경로에 쓸 수 없습니다: {LOG_FILE} ({error.strerror or error})") from None
        file_handler.setFormatter(formatter)
        # 서버 로그와 uvicorn 로그(접속 기록 포함, 좌표는 가린 상태)를 같은 파일에 모은다
        for name in ("", "uvicorn", "uvicorn.access"):
            logger = logging.getLogger(name)
            if not any(isinstance(handler, RotatingFileHandler) for handler in logger.handlers):
                logger.addHandler(file_handler)
