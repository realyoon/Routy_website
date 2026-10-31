# Routy 백엔드: 매장·취급 정보·재고 확인 링크 기능 구현

## 배경
Routy는 방한 일본·중국 관광객에게 화장품을 추천하고 쇼핑 동선을 안내하는 서비스다.
백엔드는 `C:\Routy_website\routy-backend` (FastAPI + SQLAlchemy 2 + SQLite + Pydantic v2 + pytest).
회원, 제품, 성분사전, 노트, 후기 API가 이미 있다.

**실시간 재고 데이터는 다루지 않는다.** 공개 API가 없고, 다른 플랫폼의 재고·상품 정보를 크롤링하면 DB 무단 복제 문제가 생긴다.
대신 아래 세 가지를 제공한다.
1. 어느 매장이 어떤 제품을 **취급하는지** (직접 확인한 정보, 확인 날짜 포함)
2. 사용자가 재고를 **직접 확인할 수 있는 외부 링크** (매장 페이지, 판매처 상품 페이지)
3. **전화번호와 길찾기**

이 기능은 다음 단계인 쇼핑 루트(최대 5개 매장 도보 순서 계산)의 기반이 된다.

## 기존 코드 규칙 (반드시 지킬 것)
- 구조
  - 테이블: `app/models.py`
  - 요청·응답 형식: `app/product_schemas.py` (또는 새 `app/store_schemas.py`)
  - API: `app/routers/`
  - 에러: `app/errors.py`의 `ErrorCode` + `ERRORS` 표, `raise AppError(ErrorCode.XXX)`. 응답 형식은 `{code, message}`
- 로그인
  - 필수: `get_current_user`
  - 선택: `get_optional_user` (토큰이 없으면 비로그인, 토큰이 틀리면 INVALID_TOKEN)
- 언어
  - 코드: `ko`, `en`, `ja`, `zh-CN`, `zh-TW`
  - 이름 표시 순서: 요청 언어 → 영어 → 한국어 (`app/catalog.py`의 `product_name` 방식). 간체와 번체는 섞지 않는다.
- 데이터 입력
  - 엑셀 → `scripts/` 가져오기 스크립트 → `app/*_import.py`의 순수 함수(dict 목록을 받음)
  - 같은 id는 덮어쓴다. 잘못된 줄은 행 번호와 이유를 리포트하고 건너뛴다.
  - 제품 시트와 같은 규칙: 1행 열 이름, 2행 설명, 3행 예시
- 주석: 파일 맨 위에 역할 1~2줄, 큰 블록마다 한 줄. 한국어로, 촘촘하지 않게.
- 테스트
  - `tests/test_stores.py`를 새로 만든다. 기존 fixture(`client`, `signup`, `login`, `bearer`, `catalog`)를 재사용한다.
  - 기존 테스트는 모두 계속 통과해야 한다.
- 문서: README의 API 목록, 화면별 흐름, 에러 표, 요청 제한 표를 갱신한다.
- 비밀값(`.env`), `routy.db`, `venv`는 건드리지 않는다.

## 데이터 모델
### Store (매장)
- `id`: 문자열 기본키, 예: S0001
- `name_ko`, `name_en`, `name_ja`, `name_zh_cn`, `name_zh_tw`: 한국어 필수, 나머지 선택
- `store_type`: `hnb` H&B 스토어 / `brand` 브랜드 단독 매장 / `duty_free` 면세점 / `other`
- `chain`: 예: 올리브영, 브랜드명 (선택)
- `area`: 상권 코드. 예: `myeongdong`, `seongsu`, `hongdae`
- 주소: `address_ko`, `address_en`
- `latitude`, `longitude`: 필수. 서울 범위 검사 정도만
- `opening_hours`: JSON. 요일별 `{"mon": "10:00-22:00", ...}`. 휴무는 `null`
- `phone`
- `store_page_url`: 매장 페이지 또는 재고 확인 페이지
- `map_url`: 지도 링크
- `in_store_stock_check`: bool. 매장 안에서 다국어 키오스크 등으로 재고 확인이 가능한지
- 외국인 지원: `tax_refund` (bool), `languages_supported` (JSON 목록, 예: `["ja", "zh-CN"]`)
- 출처: `source`, `verified_at` (직접 확인한 날짜)
- `created_at`, `updated_at`

### StoreProduct (매장–제품 취급 정보)
- `store_id` + `product_id` 조합이 유일
- `verified_at`: 취급을 확인한 날짜
- `source`: 예: 매장 방문, 브랜드 공식몰 매장 안내, 매장 문의
- **재고 수량이나 재고 상태 칸은 만들지 않는다.** "취급한다"만 저장한다.

### ProductLink (제품별 판매처 상품 페이지)
- `product_id`, `seller` (예: oliveyoung, brand_official), `url`, `verified_at`
- `product_id` + `seller` 조합이 유일

### LinkClick (외부 링크 클릭 기록, B2B 리포트용)
- `link_type`: `store_page` / `map` / `phone` / `product_link`
- `target_id`: store_id 또는 product_link id
- `product_id`: 선택
- `language`, `country`: 로그인 사용자면 기록, 아니면 null
- `clicked_at`
- **user_id나 IP는 저장하지 않는다.** 집계 목적이므로 개인을 특정할 수 없게 한다.

## 링크 안전 규칙
- `app/config.py`에 `ALLOWED_LINK_DOMAINS` 목록을 둔다. 예:
  - `oliveyoung.co.kr`, `m.oliveyoung.co.kr`
  - `map.naver.com`, `naver.me`
  - `maps.google.com`, `google.com/maps`, `maps.app.goo.gl`
  - 각 브랜드 공식몰은 엑셀로 추가할 수 있게 한다.
- URL은 `https`만 허용한다. 허용 도메인(하위 도메인 포함)이 아니면 가져오기 단계에서 거부하고 리포트에 남긴다.
- 응답에는 `external: true`를 같이 준다. 프론트는 새 탭으로 열고 "외부 사이트로 이동합니다"를 안내한다.

## API
| API | 메서드 | 설명 | 로그인 |
|---|---|---|---|
| `/stores` | GET | 매장 목록 | 선택 |
| `/stores/{id}` | GET | 매장 상세 | 선택 |
| `/products/{id}/stores` | GET | 이 제품을 취급하는 매장 목록 | 선택 |
| `/products/{id}/links` | GET | 판매처 상품 페이지 링크 목록 | 선택 |
| `/links/click` | POST | 외부 링크 클릭 기록 | 선택 |

### `GET /stores`
- 필터: `area`, `store_type`, `product_id` (그 제품 취급 매장만), `open_now` (현재 서울 시간 기준 영업 중)
- 위치: `lat`/`lng` + `radius_m`(500, 1000, 3000 중 하나)를 받으면 거리(m)를 계산해 반경 안만 보여주고 가까운 순으로 정렬한다.
- 좌표는 **조회에만 쓰고 저장하지 않는다.** 로그에도 남기지 않는다.
- 좌표가 없으면 `area`로 찾게 한다 (위치 권한 없이도 쓸 수 있게).
- 응답 항목
  - 이름(언어별), 종류, 주소, 좌표, 거리(좌표를 줬을 때)
  - `is_open_now`, 오늘 영업시간
  - 전화, 링크들, `in_store_stock_check`, 외국인 지원 정보, `verified_at`
- 페이지 나누기: `page`, `size` (최대 50)

### `GET /stores/{id}`
목록 항목에 더해 다음을 준다.
- 요일별 영업시간 전체
- 취급 제품 수
- 로그인 사용자의 노트 제품 중 이 매장에서 취급하는 제품 목록 (쇼핑 루트 미리보기용)

### `GET /products/{id}/stores`
- 위 `/stores`와 같은 위치·영업 필터를 쓴다.
- 각 매장에 `verified_at`(취급 확인일)을 표시한다.
- 매장 목록 맨 위에 안내 문구 코드 `STOCK_NOT_GUARANTEED`를 같이 준다. 문구 자체는 프론트가 언어별로 만든다.

### `GET /products/{id}/links`
판매처별 `{seller, url, verified_at, external: true}`

### `POST /links/click`
- 요청: `{ "link_type", "target_id", "product_id"? }`
- 존재하는 대상인지 확인한다.
- IP 기준 요청 제한: 분당 60회
- 응답: 204

## 영업시간 계산
- 서울 시간대(Asia/Seoul) 기준이다. 서버 시간대에 의존하지 않는다.
- 자정을 넘기는 영업시간(예: `10:00-02:00`)도 처리한다. 전날 영업이 새벽까지 이어지는 경우를 포함한다.
- 테스트에서 시간을 고정할 수 있게, 현재 시각은 함수 하나(`now_seoul()`)로만 얻는다.

## 엑셀 양식과 가져오기
- 새 엑셀 `Routy_매장데이터셋_양식.xlsx`의 시트 구성
  - `사용법`
  - `매장`
  - `매장취급제품` (store_id, product_id, verified_at, source)
  - `판매처링크` (product_id, seller, url, verified_at)
  - `코드표` (store_type, area, seller, 요일 형식)
- 형식은 기존 제품 양식과 같게 한다: 노란 입력칸, 드롭다운, 필수칸 검사.
- 실행: `python scripts/import_stores.py 파일.xlsx`
- 검사 항목
  - 없는 product_id나 store_id
  - 허용되지 않은 링크 도메인
  - 영업시간 형식 오류
  - 좌표 범위 오류
  - 중복 id

## 개인정보·표현 원칙
- 현재 위치 좌표는 저장하지 않는다.
- 응답과 문서 어디에도 "재고 있음", "실시간 재고" 같은 표현을 쓰지 않는다. 쓸 수 있는 표현은 "취급 매장"과 "판매처에서 재고 확인"뿐이다.
- 클릭 기록은 개인을 특정할 수 없게 집계용으로만 남긴다.

## 테스트로 확인할 것
- 반경 필터와 거리순 정렬
- 상권 필터
- 좌표 없이 조회
- 영업 중 판정: 일반, 자정 넘김, 휴무일
- 제품별 취급 매장 목록
- 없는 제품·매장 → 404
- 링크 도메인 검사
  - 허용 도메인 통과, 하위 도메인 통과
  - `http` 거부
  - 비슷하게 생긴 도메인 거부 (예: `oliveyoung.co.kr.evil.com`)
- 가져오기
  - 잘못된 줄 리포트
  - 다시 가져오면 덮어쓰기
- 클릭 기록
  - 저장되는지
  - user_id와 IP가 저장되지 않는지
  - 없는 대상 → 404
- 로그인 사용자의 매장 상세에서 노트 제품 교집합
- 회원 탈퇴 후에도 클릭 집계는 남는지 (개인 정보가 없으므로)

## 완료 기준
- 위 API, 엑셀 양식, 가져오기 스크립트, 테스트, README 갱신
- `pytest` 전체 통과
- 바뀐 파일 목록과 프론트에 전달할 변경사항을 정리해서 보고
