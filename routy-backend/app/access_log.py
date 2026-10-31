# 접속 기록 가리기: uvicorn 접속 기록의 주소에서 위치 좌표(lat, lng) 값을 ***로 바꾼다.
# 매장 찾기에서 받은 현재 위치는 조회에만 쓰고 어디에도 남기지 않기 위해서다.

import logging
import re

COORDINATE_PARAM = re.compile(r"(?<=[?&])(lat|lng)=[^&]*", re.IGNORECASE)


class HideCoordinates(logging.Filter):
    def filter(self, record: logging.LogRecord) -> bool:
        # uvicorn 접속 기록의 args: (클라이언트, 메서드, 주소+쿼리, HTTP 버전, 상태 코드)
        if isinstance(record.args, tuple) and len(record.args) >= 3 and isinstance(record.args[2], str):
            args = list(record.args)
            args[2] = COORDINATE_PARAM.sub(r"\1=***", args[2])
            record.args = tuple(args)
        return True


def hide_coordinates_in_access_log() -> None:
    access_logger = logging.getLogger("uvicorn.access")
    if not any(isinstance(item, HideCoordinates) for item in access_logger.filters):
        access_logger.addFilter(HideCoordinates())
