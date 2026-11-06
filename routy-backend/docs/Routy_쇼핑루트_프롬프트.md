# Routy 백엔드: 쇼핑 루트 API 구현

## 배경
사용자가 고른 제품(최대 10개)을 살 수 있는 매장 조합(최대 5곳)과 도보 방문 순서를 계산하고 저장하는 API를 만든다.
백엔드는 `C:\Routy_website\routy-backend` (FastAPI + SQLAlchemy 2 + SQLite + Pydantic v2 + pytest).

이미 있는 부품을 조립하는 작업이다.
- 매장·취급 정보: `Store`, `StoreProduct`. `active`인 것만 쓴다.
- 영업시간: `app/stores.py`의 `now_seoul`, `open_until`, `is_open`
- 추정 도보: `app/route_walks.py`의 `estimate_walk`, `estimate_between` (직선 × 1.3, 분당 67m, API 0건)
- 실제 경로 확인: `app/route_walks.py`의 `confirm_route` (루트 몫 사용량, 매장↔매장 23시간 캐시)
- 노트: `Note`, `NoteStatus`

## 정해진 결정
1. **루트를 저장한다.** 단, TMAP 약관("얻은 데이터는 저장 후 24시간 이상 사용할 수 없음")을 지키는 선에서만 저장한다. 자세한 규칙은 아래 "저장 규칙".
2. **도착지(숙소 복귀)는 받지 않는다.** 루트는 현재 위치 → 매장1 → … → 매장N에서 끝난다.
3. **매장 1곳당 머무는 시간은 20분**으로 잡는다 (`ROUTE_DWELL_MINUTES = 20`).
4. **꼭 사기(`MUST`) 제품 중 살 수 없는 것이 있으면 루트를 짜지 않는다.** 대신 어떤 제품이 왜 안 되는지 알려주고, 사용자에게 그 제품을 빼고 다시 요청하라고 안내한다.
   - 이유: 루트를 짜 준 뒤 사용자가 비슷한 제품으로 바꿔 다시 요청하면 길찾기 API 사용량만 늘어난다.
   - 이 검사는 **길찾기 API를 부르기 전**(추정 거리 단계)에 끝내서, 실패한 요청은 API 사용량이 0건이어야 한다.
   - **있으면 사기(`NICE`) 제품은 살 수 없어도 루트를 짠다.** 그 제품은 빼고 짜고, `skipped_products`에 이유와 함께 알려준다.

## 기존 코드 규칙 (반드시 지킬 것)
- 구조
  - 테이블: `app/models.py`
  - 요청·응답 형식: `app/route_schemas.py` (새 파일)
  - 루트 계산 로직: `app/routes_planner.py` (새 파일, DB·HTTP와 분리된 순수 함수 위주)
  - API: `app/routers/routes.py` (새 파일)
  - 에러: `app/errors.py`의 `ErrorCode` + `ERRORS` 표, `raise AppError(ErrorCode.XXX, extra={...})`
- 로그인 필수: `get_current_user`. 루트를 저장하기 때문이다.
- 언어: 이름 표시는 `request_lang`·`localized_name`·`product_name`을 쓴다.
- **`confirm_route` 규칙**: 요청 세션으로 DB에 쓰기 전에 `confirm_route`를 먼저 부른다. 먼저 flush하거나 쓰면 SQLite 잠금 때문에 실패한다.
- `confirm_route`의 `ValueError`(매장 수, 중복 매장)는 그대로 500이 되지 않게 미리 검사한다.
- 표현: "재고 있음", "실시간 재고" 같은 말을 쓰지 않는다. 응답에 `notice: "STOCK_NOT_GUARANTEED"`를 넣는다.
- 주석: 파일 맨 위에 역할 1~2줄, 큰 블록마다 한 줄. 한국어로, 촘촘하지 않게.
- 테스트: `tests/test_routes.py`를 새로 만들고, 기존 fixture(`client`, `signup`, `login`, `bearer`, `catalog`, `stores`, `fake_walking`, `set_now`)를 재사용한다. 기존 테스트는 모두 통과해야 한다.
- README 갱신: API 목록, 화면별 흐름, 에러 표, 요청 제한 표

## API
| API | 메서드 | 설명 |
|---|---|---|
| `/routes` | POST | 루트 만들기 (계산 + 실제 경로 확인 + 저장) |
| `/routes` | GET | 내 루트 목록 (최신순) |
| `/routes/{id}` | GET | 내 루트 상세 |
| `/routes/{id}/refresh` | POST | 출발 전 새로고침: 현재 위치·현재 시각 기준으로 영업 여부와 도보 시간을 다시 확인 |
| `/routes/{id}` | DELETE | 내 루트 삭제 |

남의 루트는 모두 `ROUTE_NOT_FOUND`(404)로 처리한다.

### `POST /routes` 요청
```json
{
  "lat": 37.5636,
  "lng": 126.9850,
  "products": [
    { "product_id": "P0001", "priority": "MUST" },
    { "product_id": "P0004", "priority": "NICE" }
  ],
  "departure_at": "2026-11-03T11:00:00+09:00"
}
```
- `lat`, `lng`: 현재 위치. **저장하지 않는다.** 계산과 `confirm_route`에만 쓴다.
- `products`: 1~10개, 중복 불가
  - `priority`: `MUST` 꼭 사기 / `NICE` 있으면 사기. 기본값 `MUST`
- `departure_at`: 선택. 없으면 지금(서울 시간). 지금부터 72시간 안만 허용 (여행 중 일정용)
- 노트에 없는 제품도 받는다. 루트를 만든 뒤 노트 상태를 바꾸지는 않는다.

### 계산 순서
1. **입력 검사**: 제품 존재, 중복, 개수, 출발 시각 범위
2. **후보 매장 찾기**
   - 조건: 요청 제품을 1개 이상 취급(`StoreProduct.active`), 매장 `active`, 현재 위치에서 직선 3km 이내 (`ROUTE_MAX_RADIUS_M = 3000`)
   - 계산량을 줄이기 위해 제품마다 가까운 매장 최대 3곳만 남긴다. 합쳐서 최대 12곳 (`ROUTE_MAX_CANDIDATES = 12`)
3. **살 수 없는 제품 검사 (API 0건)**: 제품마다 이유를 붙인다
   - `NO_STORE`: 취급 매장이 아예 없음
   - `TOO_FAR`: 취급 매장이 3km 밖에만 있음
   - `CLOSED`: 출발 시각 기준, 도착했을 때 영업 중이고 마감까지 20분 이상 남는 취급 매장이 없음
   - **`MUST` 제품이 하나라도 걸리면 루트를 짜지 않고** `ROUTE_PRODUCTS_UNAVAILABLE`(422)로 응답한다
     - `extra: {"products": [{"product_id", "name", "reason"}]}` (걸린 `MUST` 제품만)
     - 프론트는 "이 제품을 빼고 다시 찾아주세요"를 안내한다
   - **`NICE` 제품이 걸리면** 그 제품만 계산에서 빼고 계속 진행한다. `skipped_products`에 같은 이유 코드(`NO_STORE`·`TOO_FAR`·`CLOSED`)로 넣는다
   - `MUST` 제품이 하나도 없고 `NICE` 제품이 전부 걸리면 짤 루트가 없으므로 `ROUTE_PRODUCTS_UNAVAILABLE`
4. **매장 조합 + 순서 고르기 (API 0건)**
   - 후보 중 최대 5곳 조합 × 방문 순서를 전부 계산한다 (12곳이면 조합 1,585개 × 순서 최대 120개)
   - 걸리는 시간은 1초 안이어야 한다
   - 조건
     - `MUST` 제품은 모두 산다
     - 각 매장에 도착하는 예상 시각에 영업 중이고, 머무는 20분이 끝나기 전에 마감하지 않는다
     - 도착 시각 = 출발 시각 + 추정 도보 시간 + 앞 매장들에서 머문 시간(20분씩)
   - 고르는 기준 (앞에 있을수록 우선)
     1. `NICE` 제품을 많이 사는 것
     2. 총 소요 시간(추정 도보 + 머무는 시간)이 짧은 것
     3. 매장 수가 적은 것
     4. 매장 id 순 (결과가 매번 같게)
   - `MUST`를 5곳 안에서 다 못 사면 `ROUTE_TOO_MANY_STORES`(422)
     - `extra`에 필요한 최소 매장 수와, 같이 살 수 없는 제품 목록
   - 영업시간 때문에 순서가 안 나오면 `ROUTE_NO_OPEN_ORDER`(422)
5. **제품 배정**: 각 제품은 루트에서 그 제품을 취급하는 첫 매장에 배정한다. 매장 수 제한(5곳) 때문에 빠진 `NICE` 제품은 `skipped_products`에 `NOT_IN_ROUTE`로 넣는다.
6. **실제 경로 확인**: `confirm_route(db, (lat, lng), 순서대로 매장)`
   - 못 구한 구간은 추정값을 쓰고 `source: "estimate"`로 표시한다
   - 실제 도보 시간으로 도착 시각을 다시 계산한다. 그 결과 영업시간을 어기는 매장이 생기면 `warnings`에 `CLOSES_SOON`으로 알린다. 순서를 다시 짜지는 않는다 (사용량 절약)
7. **저장** (`confirm_route` 다음에)

### 응답 (POST, GET 상세, refresh 공통)
- `id`, `created_at`, `departure_at`
- `notice`: `"STOCK_NOT_GUARANTEED"`
- `total_minutes`, `total_walk_minutes`, `total_walk_m`
- `stops`: 순서대로
  - 매장 요약: `_store_summary`와 같은 형식 (이름, 주소, 전화, 국제전화, 링크, 영업시간, `is_stale` 등)
  - `arrive_at`, `leave_at`
  - `open_until`: 그 시각에 적용되는 마감
  - `products`: 이 매장에서 살 제품. `id`, 이름, `priority`, 취급 확인일
- `legs`: 구간마다
  - `from`(`"origin"` 또는 store_id), `to`(store_id)
  - `walk_m`, `walk_minutes`
  - `source`: `walking`(TMAP) 또는 `estimate`
  - `confirmed_at`: `walking`일 때만
- `skipped_products`: 빠진 `NICE` 제품과 이유 (`NO_STORE`·`TOO_FAR`·`CLOSED`·`NOT_IN_ROUTE`)
- `warnings`: 예: `CLOSES_SOON`, `STALE_INFO`(확인한 지 90일 넘은 매장·취급 정보)

## 저장 규칙 (TMAP 약관)
### 테이블 `Route`
- 칸: `id`, `user_id`, `created_at`, `departure_at`, `stop_store_ids`(JSON), `product_plan`(JSON: 제품별 배정 매장·priority), `skipped`(JSON)
- `legs`(JSON): 구간마다
  - 추정값 `est_m`, `est_minutes` (우리가 계산한 값이라 기간 제한 없음)
  - TMAP 값 `walk_m`, `walk_minutes`, `confirmed_at` (기간 제한 있음)
- **현재 위치 좌표는 저장하지 않는다.** 반올림한 좌표도 저장하지 않는다.

### TMAP 값의 기간 제한
- `confirmed_at`부터 23시간(`STORE_WALK_CACHE_HOURS`)이 지난 TMAP 값은 쓰지 않는다.
  - 조회할 때 그 구간은 추정값(`source: "estimate"`)으로 보여준다.
  - 서버가 켜질 때와 루트 조회·생성 때 DB에서도 그 값들을 지운다 (`walk_m`, `walk_minutes`, `confirmed_at`을 null로).
- 루트 자체(매장 순서, 제품 배정, 추정값)는 우리 데이터라 기간 제한 없이 둔다.

### 보관 개수와 삭제
- 사용자당 최근 10개만 보관한다 (`ROUTE_MAX_SAVED = 10`). 11번째를 만들면 가장 오래된 것을 지운다.
- 회원 탈퇴 시 루트도 삭제한다 (`users.py`의 `delete_me`).

### refresh
- 요청: `{ "lat", "lng" }`
- 지금 시각을 출발 시각으로 다시 잡는다.
- "현재 위치 → 첫 매장" 구간과 만료된 구간만 `confirm_route`로 다시 확인한다. 매장↔매장 캐시가 살아 있으면 0건.
- 영업 여부·마감 경고와 도착 시각을 다시 계산해서 저장하고 응답한다.
- 순서와 제품 배정은 바꾸지 않는다. 바꾸려면 새로 `POST /routes`를 한다.
- 매장이 폐점(`active=False`)했거나 취급이 중단됐으면 `warnings`에 `STORE_CLOSED_PERMANENTLY`, `NO_LONGER_CARRIED`를 넣는다.

## 하루 무료 횟수 (나중에 유료 추가 횟수를 붙일 수 있게)
- 로그인 사용자 계정 기준, 서울 날짜 기준
  - `POST /routes`: 하루 10번 (`ROUTE_FREE_DAILY_CREATES = 10`)
  - `POST /routes/{id}/refresh`: 하루 20번 (`ROUTE_FREE_DAILY_REFRESHES = 20`)
- 3번 검사(살 수 없는 꼭 사기 제품)에 걸린 요청도 횟수에 넣는다 (같은 실패를 반복하는 것 방지). 입력값 오류(422 VALIDATION_ERROR)는 넣지 않는다.
- **횟수는 서버 메모리가 아니라 DB에 센다.** 테이블 `RouteDailyUsage(user_id, day, creates, refreshes)`. 나중에 유료 횟수를 붙이려면 서버를 다시 켜도 숫자가 남아 있어야 하기 때문이다.
- 넘으면 `ROUTE_DAILY_LIMIT_REACHED`(429)
  - `extra: {"kind": "create" 또는 "refresh", "limit", "resets_at"}`. `resets_at`은 다음 날 00:00 서울 시간
  - 일반 `RATE_LIMITED`와 코드를 나눠서, 나중에 프론트가 이 코드일 때 "추가 횟수 구매" 화면을 띄울 수 있게 한다
- **유료 추가 횟수는 이번에 만들지 않는다.** 대신 붙이기 쉽게 횟수 검사를 함수 하나(`take_route_quota(db, user, kind)`)로 모아 둔다. 나중에 "무료 횟수를 다 쓰면 구매한 횟수에서 뺀다"만 이 함수에 추가하면 되게 한다.

## 새 에러 코드
| 코드 | 상태 | 설명 |
|---|---|---|
| `ROUTE_NOT_FOUND` | 404 | 없는 루트 또는 남의 루트 |
| `ROUTE_PRODUCTS_UNAVAILABLE` | 422 | 살 수 없는 제품이 있음. `extra.products`에 제품별 이유 |
| `ROUTE_TOO_MANY_STORES` | 422 | 꼭 사기 제품을 5곳 안에서 다 살 수 없음 |
| `ROUTE_NO_OPEN_ORDER` | 422 | 영업시간 안에 다 도는 순서가 없음 |
| `ROUTE_DAILY_LIMIT_REACHED` | 429 | 하루 무료 횟수(만들기 10번·새로고침 20번)를 다 씀. `extra.kind`, `extra.limit`, `extra.resets_at` |

## 테스트로 확인할 것
- 정상: 매장 2~3곳 루트
  - 순서가 총 소요 시간이 가장 짧은 것인지
  - 제품 배정
  - 도착·출발 시각에 20분 머무름이 반영됐는지
- 살 수 없는 `MUST` 제품: `NO_STORE`·`TOO_FAR`·`CLOSED` 각각 422, **`fake_walking` 호출 0건**
- 살 수 없는 `NICE` 제품: 루트는 정상으로 나오고 `skipped_products`에 이유가 들어감
- `NICE`만 요청했는데 전부 살 수 없음 → 422, API 0건
- `MUST`를 5곳으로 못 덮음 → `ROUTE_TOO_MANY_STORES`, API 0건
- `NICE` 제품이 매장 수 제한 때문에 빠지면 → `skipped_products`
- 영업시간
  - 마감 직전 매장 제외
  - 자정 넘김 영업
  - 휴무일
  - `departure_at` 미래 시각
  - 72시간 넘는 시각 → 거부
- 키가 없을 때: 모든 구간 `estimate`, 루트는 정상
- 실제 경로가 추정보다 길어서 마감에 걸리면 → `CLOSES_SOON` 경고
- 저장
  - 현재 위치 좌표가 DB 어디에도 없는지 (테이블 칸 목록 + 저장된 JSON 문자열 검사)
  - 23시간 지난 TMAP 값이 응답에서 `estimate`로 바뀌고 DB에서도 지워지는지
  - 사용자당 10개 제한 (11번째를 만들면 가장 오래된 것 삭제)
  - 남의 루트 404
  - 회원 탈퇴 시 삭제
- refresh
  - 매장↔매장 캐시가 있으면 "현재 위치 → 첫 매장" 1건만 호출하는지
  - 폐점·취급 중단 경고
- 하루 무료 횟수: 만들기 11번째·새로고침 21번째에 `ROUTE_DAILY_LIMIT_REACHED`, 서울 날짜가 바뀌면 초기화, 서버를 다시 켜도(DB) 유지, 입력값 오류는 세지 않음
- 같은 입력이면 항상 같은 루트가 나오는지
- 후보 12곳 × 5곳 조합 계산이 1초 안에 끝나는지

## 완료 기준
- 위 API, 테이블, 계산 로직, 테스트, README 갱신
- `pytest` 전체 통과
- 바뀐 파일 목록과 프론트에 전달할 변경사항(요청·응답 형식, 에러 코드별 화면 처리) 정리해서 보고
