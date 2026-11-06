# Python 버전 검사: 코드가 str | None 같은 3.10 문법을 쓰므로 그 전 버전이면 알아보기 쉬운 메시지로 바로 멈춘다.
# (app 안의 어떤 모듈을 불러와도 이 파일이 가장 먼저 실행된다. 개발·테스트한 버전은 3.13)

import sys

if tuple(sys.version_info[:2]) < (3, 10):
    raise RuntimeError(
        f"Python 3.10 이상이 필요합니다 (지금: {sys.version_info[0]}.{sys.version_info[1]}). "
        "README의 '처음 설정'대로 py -3.13 -m venv venv 로 가상환경을 다시 만드세요"
    )
