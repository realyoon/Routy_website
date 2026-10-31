# 제품 엑셀(Routy_제품데이터셋_양식.xlsx)을 DB에 넣는다. 같은 id는 덮어쓴다.
# 실행 (routy-backend 폴더에서): python scripts/import_products.py 엑셀파일.xlsx
# 엑셀 규칙: 1행 = 열 이름(영문), 2행 = 설명. 제품 시트 3행은 작성 예시라 건너뛴다.

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from openpyxl import load_workbook  # noqa: E402

from app.database import Base, SessionLocal, add_missing_columns, engine  # noqa: E402
from app.product_import import import_catalog  # noqa: E402

PRODUCT_FIRST_ROW = 4      # 1행 열 이름, 2행 설명, 3행 예시
INGREDIENT_FIRST_ROW = 3   # 1행 열 이름, 2행 설명 (성분사전은 예시 줄 없음)


def read_sheet(workbook, name: str, first_row: int, id_column: str) -> list[tuple[int, dict]]:
    if name not in workbook.sheetnames:
        raise SystemExit(f"'{name}' 시트가 없습니다")
    sheet = workbook[name]
    first = next(sheet.iter_rows(min_row=1, max_row=1, values_only=True), ())
    headers = [str(value).strip() if value else "" for value in first]
    rows = []
    for line_no, values in enumerate(sheet.iter_rows(min_row=first_row, values_only=True), first_row):
        row = {header: value for header, value in zip(headers, values) if header}
        if row.get(id_column) in (None, ""):
            continue
        rows.append((line_no, row))
    return rows


def main() -> None:
    if len(sys.argv) != 2:
        raise SystemExit("사용법: python scripts/import_products.py 엑셀파일.xlsx")

    workbook = load_workbook(sys.argv[1], data_only=True, read_only=True)
    ingredient_rows = read_sheet(workbook, "성분사전", INGREDIENT_FIRST_ROW, "ingredient_id")
    product_rows = read_sheet(workbook, "제품", PRODUCT_FIRST_ROW, "product_id")

    Base.metadata.create_all(bind=engine)
    if engine.url.get_backend_name() == "sqlite":
        add_missing_columns()
    with SessionLocal() as db:
        report = import_catalog(db, ingredient_rows, product_rows)

    print(f"성분사전 {report['ingredients']}개, 제품 {report['products']}개를 넣었습니다")
    if report["errors"]:
        print(f"\n건너뛴 줄 {len(report['errors'])}개:")
        for error in report["errors"]:
            print(" -", error)
    if report["unknown_ingredients"]:
        print(f"\n성분사전에 없는 성분 {len(report['unknown_ingredients'])}개 (성분사전에 추가하면 분석이 정확해짐):")
        for name, count in report["unknown_ingredients"][:50]:
            print(f" - {name} (제품 {count}개)")


if __name__ == "__main__":
    main()
