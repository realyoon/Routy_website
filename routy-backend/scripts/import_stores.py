# 매장 엑셀(Routy_매장데이터셋_양식.xlsx)을 DB에 넣는다. 같은 id는 덮어쓴다. 제품 엑셀을 먼저 가져와야 한다.
# 실행 (routy-backend 폴더에서): python scripts/import_stores.py 엑셀파일.xlsx
# 엑셀 규칙: 1행 = 열 이름(영문), 2행 = 설명, 3행 = 작성 예시(건너뜀). '코드표'의 extra_link_domain 열 = 추가 허용 도메인.

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
sys.path.insert(0, str(Path(__file__).resolve().parent))

from openpyxl import load_workbook  # noqa: E402

from app.database import Base, SessionLocal, add_missing_columns, engine  # noqa: E402
from app.store_import import import_stores  # noqa: E402
from import_products import read_sheet  # noqa: E402

FIRST_ROW = 4   # 1행 열 이름, 2행 설명, 3행 예시


def read_extra_domains(workbook) -> list[str]:
    if "코드표" not in workbook.sheetnames:
        return []
    rows = list(workbook["코드표"].iter_rows(values_only=True))
    if not rows or "extra_link_domain" not in rows[0]:
        return []
    column = list(rows[0]).index("extra_link_domain")
    return [str(row[column]).strip() for row in rows[1:] if column < len(row) and row[column]]


def load(path: str):
    workbook = load_workbook(path, data_only=True, read_only=True)
    return (
        read_sheet(workbook, "매장", FIRST_ROW, "store_id"),
        read_sheet(workbook, "매장취급제품", FIRST_ROW, "store_id"),
        read_sheet(workbook, "판매처링크", FIRST_ROW, "product_id"),
        read_extra_domains(workbook),
    )


def main() -> None:
    if len(sys.argv) != 2:
        raise SystemExit("사용법: python scripts/import_stores.py 엑셀파일.xlsx")

    store_rows, carry_rows, link_rows, extra_domains = load(sys.argv[1])

    Base.metadata.create_all(bind=engine)
    if engine.url.get_backend_name() == "sqlite":
        add_missing_columns()
    with SessionLocal() as db:
        report = import_stores(db, store_rows, carry_rows, link_rows, extra_domains)

    print(f"매장 {report['stores']}개, 취급 정보 {report['store_products']}개, 판매처 링크 {report['links']}개를 넣었습니다")
    if report["extra_domains"]:
        print("추가 허용 도메인 (코드표):", ", ".join(report["extra_domains"]))
    if report["errors"]:
        print(f"\n건너뛴 줄 {len(report['errors'])}개:")
        for error in report["errors"]:
            print(" -", error)


if __name__ == "__main__":
    main()
