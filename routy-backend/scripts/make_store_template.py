# 매장 엑셀 양식(Routy_매장데이터셋_양식.xlsx)을 만든다. 열을 바꾸면 이 파일을 고치고 다시 실행한다.
# 실행 (routy-backend 폴더에서): python scripts/make_store_template.py [저장할 경로]
# 규칙: 1행 = 열 이름(영문, 가져오기에 쓰임), 2행 = 설명, 3행 = 작성 예시, 4행부터 노란 칸에 입력.

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from openpyxl import Workbook  # noqa: E402
from openpyxl.styles import Alignment, Font, PatternFill  # noqa: E402
from openpyxl.worksheet.datavalidation import DataValidation  # noqa: E402

from app.store_schemas import Area, Seller, StoreType  # noqa: E402
from app.stores import WEEKDAYS  # noqa: E402

DEFAULT_PATH = Path(__file__).resolve().parent.parent / "docs" / "Routy_매장데이터셋_양식.xlsx"
FIRST_INPUT_ROW, LAST_INPUT_ROW = 4, 503

INPUT_FILL = PatternFill("solid", fgColor="FFF2CC")       # 노란 입력칸
REQUIRED_FILL = PatternFill("solid", fgColor="F4CCCC")    # 필수 열 이름
HEADER_FILL = PatternFill("solid", fgColor="D9D9D9")
NOTE_FONT = Font(italic=True, color="666666")

DAY_NAMES = {"mon": "월", "tue": "화", "wed": "수", "thu": "목", "fri": "금", "sat": "토", "sun": "일"}

# 코드표 (드롭다운 목록의 원본)
STORE_TYPE_LABELS = {"hnb": "H&B 스토어 (올리브영 등)", "brand": "브랜드 단독 매장", "duty_free": "면세점", "other": "기타"}
AREA_LABELS = {
    "myeongdong": "명동", "hongdae": "홍대", "seongsu": "성수", "gangnam": "강남역", "sinsa": "신사·가로수길",
    "itaewon": "이태원", "dongdaemun": "동대문", "insadong": "인사동", "jamsil": "잠실", "yeouido": "여의도",
    "other": "기타",
}
SELLER_LABELS = {"oliveyoung": "올리브영 온라인몰", "brand_official": "브랜드 공식몰", "other": "기타 판매처"}

# (열 이름, 설명, 예시, 필수, 드롭다운 목록 수식 또는 None, 칸 서식)
STORE_COLUMNS = [
    ("store_id", "매장 번호. S0001부터", "S0001", True, None, "@"),
    ("name_ko", "매장명 (한국어)", "(예시) 올리브영 명동점", True, None, "@"),
    ("name_en", "매장명 (영어)", "(Example) Olive Young Myeongdong", False, None, "@"),
    ("name_ja", "매장명 (일본어)", "(例) オリーブヤング明洞店", False, None, "@"),
    ("name_zh_cn", "매장명 (간체)", "(示例) 明洞店", False, None, "@"),
    ("name_zh_tw", "매장명 (번체)", "(範例) 明洞店", False, None, "@"),
    ("store_type", "매장 종류 (코드표)", "hnb", True, "store_type", "@"),
    ("chain", "체인·브랜드명", "올리브영", False, None, "@"),
    ("area", "상권 (코드표)", "myeongdong", True, "area", "@"),
    ("address_ko", "주소 (한국어)", "서울 중구 명동길 00", True, None, "@"),
    ("address_en", "주소 (영어)", "00 Myeongdong-gil, Jung-gu, Seoul", False, None, "@"),
    ("latitude", "위도 (서울 37.41~37.72). 지도 앱에서 복사", 37.5636, True, None, "0.000000"),
    ("longitude", "경도 (서울 126.76~127.19)", 126.985, True, None, "0.000000"),
    *[
        (f"hours_{day}", f"{DAY_NAMES[day]}요일 영업시간 HH:MM-HH:MM. 쉬는 날은 '휴무'",
         "10:00-22:00" if day != "sun" else "휴무", True, None, "@")
        for day in WEEKDAYS
    ],
    ("phone", "전화번호 (숫자와 하이픈)", "02-000-0000", False, None, "@"),
    ("store_page_url", "매장 페이지 주소 (https, 허용 도메인만)",
     "https://www.oliveyoung.co.kr/store/main/main.do", False, None, "@"),
    ("map_url", "지도 링크 (네이버·구글 지도)", "https://map.naver.com/p/entry/place/0000000", False, None, "@"),
    ("in_store_stock_check", "매장 안 다국어 키오스크 등으로 직접 재고 확인 가능 (Y/N)", "N", False, "yes_no", "@"),
    ("tax_refund", "즉시 세금 환급 가능 (Y/N)", "Y", False, "yes_no", "@"),
    ("languages_supported", "외국어 응대 (ko|en|ja|zh-CN|zh-TW 를 | 로 구분)", "ja|zh-CN", False, None, "@"),
    ("active", "운영 중이면 Y, 폐점이면 N (비우면 Y). N이면 앱에서 빠지고 기록은 남음", "Y", False, "yes_no", "@"),
    ("source", "정보 출처 (예: 매장 방문, 매장 공식 페이지)", "매장 방문", True, None, "@"),
    ("verified_at", "직접 확인한 날짜 YYYY-MM-DD", "2026-10-31", True, None, "yyyy-mm-dd"),
]
CARRY_COLUMNS = [
    ("store_id", "매장 번호 ('매장' 시트에 있는 값)", "S0001", True, "store_ids", "@"),
    ("product_id", "제품 번호 (제품 엑셀에 있는 값)", "P0001", True, None, "@"),
    ("verified_at", "취급을 확인한 날짜 YYYY-MM-DD", "2026-10-31", True, None, "yyyy-mm-dd"),
    ("source", "확인 방법 (예: 매장 방문, 브랜드 공식몰 매장 안내, 매장 문의)", "매장 방문", True, "carry_sources", "@"),
    ("active", "취급 중이면 Y, 취급 중단이면 N (비우면 Y). N이면 앱에서 빠지고 기록은 남음", "Y", False, "yes_no", "@"),
]
LINK_COLUMNS = [
    ("product_id", "제품 번호 (제품 엑셀에 있는 값)", "P0001", True, None, "@"),
    ("seller", "판매처 (코드표). 제품당 판매처 1개", "oliveyoung", True, "seller", "@"),
    ("url", "판매처 상품 페이지 주소 (https, 허용 도메인만)",
     "https://www.oliveyoung.co.kr/store/goods/getGoodsDetail.do?goodsNo=A000000000000", True, None, "@"),
    ("verified_at", "링크를 확인한 날짜 YYYY-MM-DD", "2026-10-31", True, None, "yyyy-mm-dd"),
]
CARRY_SOURCES = ("매장 방문", "브랜드 공식몰 매장 안내", "매장 문의")

USAGE = [
    "Routy 매장 데이터 양식",
    "",
    "1. '매장' → '매장취급제품' → '판매처링크' 순서로 채운다. 노란 칸에만 입력한다.",
    "2. 1행(열 이름)은 바꾸지 않는다. 2행은 설명, 3행은 작성 예시라서 가져올 때 건너뛴다.",
    "3. 빨간 열 이름은 필수칸이다. 비어 있으면 그 줄은 건너뛰고 행 번호와 이유를 알려준다.",
    "4. 같은 store_id(매장), 같은 store_id+product_id(취급), 같은 product_id+seller(링크)는 덮어쓴다.",
    "5. 영업시간: 10:00-22:00 형식. 자정을 넘기면 10:00-02:00처럼 적는다. 하루 종일은 00:00-24:00, 쉬는 날은 '휴무'.",
    "6. 링크는 https 주소만, 허용 도메인(올리브영, 네이버 지도, 구글 지도)과 '코드표' extra_link_domain에 적은 도메인만 받는다.",
    "7. 매장취급제품에는 '이 매장이 이 제품을 취급한다'만 적는다. 수량이나 남은 개수는 적지 않는다.",
    "8. 가져오기 (routy-backend 폴더): python scripts/import_stores.py 이파일.xlsx",
    "   제품 엑셀을 먼저 가져와야 product_id를 찾을 수 있다.",
]


def _code_sheet(workbook) -> dict[str, str]:
    sheet = workbook.create_sheet("코드표")
    columns = [
        ("store_type", list(STORE_TYPE_LABELS)), ("store_type_설명", list(STORE_TYPE_LABELS.values())),
        ("area", list(AREA_LABELS)), ("area_설명", list(AREA_LABELS.values())),
        ("seller", list(SELLER_LABELS)), ("seller_설명", list(SELLER_LABELS.values())),
        ("Y/N", ["Y", "N"]),
        ("요일_형식", ["10:00-22:00", "10:00-02:00 (자정 넘김)", "00:00-24:00 (하루 종일)", "휴무"]),
        ("extra_link_domain", []),
        ("extra_link_domain_설명", ["브랜드 공식몰 도메인을 위 칸에 하나씩 (예: brand.co.kr, https:// 없이)"]),
    ]
    ranges = {}
    for column_no, (header, values) in enumerate(columns, 1):
        sheet.cell(1, column_no, header).font = Font(bold=True)
        sheet.cell(1, column_no).fill = HEADER_FILL
        for row_no, value in enumerate(values, 2):
            sheet.cell(row_no, column_no, value)
        letter = sheet.cell(1, column_no).column_letter
        sheet.column_dimensions[letter].width = 26
        ranges[header] = f"'코드표'!${letter}$2:${letter}${len(values) + 1}"
    for row_no in range(2, 22):
        sheet.cell(row_no, 9).fill = INPUT_FILL   # extra_link_domain 입력칸
    # 코드표 값이 Enum과 같은지 (코드 쪽 값이 바뀌면 양식도 같이 바뀌어야 함)
    assert set(STORE_TYPE_LABELS) == {item.value for item in StoreType}
    assert set(AREA_LABELS) == {item.value for item in Area}
    assert set(SELLER_LABELS) == {item.value for item in Seller}
    return {"store_type": ranges["store_type"], "area": ranges["area"], "seller": ranges["seller"],
            "yes_no": ranges["Y/N"]}


def _data_sheet(workbook, title: str, columns: list[tuple], lists: dict[str, str]) -> None:
    sheet = workbook.create_sheet(title)
    for column_no, (name, description, example, required, dropdown, number_format) in enumerate(columns, 1):
        header = sheet.cell(1, column_no, name)
        header.font = Font(bold=True)
        header.fill = REQUIRED_FILL if required else HEADER_FILL
        note = sheet.cell(2, column_no, f"(필수) {description}" if required else description)
        note.font = NOTE_FONT
        note.alignment = Alignment(wrap_text=True, vertical="top")
        sheet.cell(3, column_no, example).font = NOTE_FONT
        for row_no in range(FIRST_INPUT_ROW, LAST_INPUT_ROW + 1):
            cell = sheet.cell(row_no, column_no)
            cell.fill = INPUT_FILL
            cell.number_format = number_format
        letter = header.column_letter
        sheet.column_dimensions[letter].width = max(14, min(40, len(description) + 4))
        if dropdown:
            validation = DataValidation(type="list", formula1=lists[dropdown], allow_blank=True)
            validation.error = "목록에 있는 값만 고를 수 있습니다"
            validation.showErrorMessage = dropdown != "carry_sources"   # 확인 방법은 직접 입력도 허용
            sheet.add_data_validation(validation)
            validation.add(f"{letter}{FIRST_INPUT_ROW}:{letter}{LAST_INPUT_ROW}")
    sheet.row_dimensions[2].height = 45
    sheet.freeze_panes = "B4"


def build_template(path: Path = DEFAULT_PATH) -> Path:
    workbook = Workbook()
    usage = workbook.active
    usage.title = "사용법"
    for row_no, text in enumerate(USAGE, 1):
        usage.cell(row_no, 1, text).font = Font(bold=row_no == 1, size=14 if row_no == 1 else 11)
    usage.column_dimensions["A"].width = 120

    lists = _code_sheet(workbook)
    lists["store_ids"] = f"'매장'!$A${FIRST_INPUT_ROW}:$A${LAST_INPUT_ROW}"
    lists["carry_sources"] = '"' + ",".join(CARRY_SOURCES) + '"'
    _data_sheet(workbook, "매장", STORE_COLUMNS, lists)
    _data_sheet(workbook, "매장취급제품", CARRY_COLUMNS, lists)
    _data_sheet(workbook, "판매처링크", LINK_COLUMNS, lists)
    workbook.move_sheet("코드표", offset=3)   # 사용법 · 매장 · 매장취급제품 · 판매처링크 · 코드표

    path.parent.mkdir(parents=True, exist_ok=True)
    workbook.save(path)
    return path


if __name__ == "__main__":
    saved = build_template(Path(sys.argv[1]) if len(sys.argv) > 1 else DEFAULT_PATH)
    print(f"양식을 만들었습니다: {saved}")
