# Routy Backend

FastAPI + SQLite 백엔드

## 처음 설정 (Windows)

```bash
python -m venv venv
venv\Scripts\activate
pip install -r requirements.txt
copy .env.example .env
```

`.env`를 열어 값을 채운다. `SECRET_KEY`는 32자 이상이어야 하고(짧으면 서버가 켜지지 않음), 아래 명령으로 만든다.

```bash
python -c "import secrets; print(secrets.token_hex(32))"
```

`GMAIL_PASSWORD`에는 구글 계정의 **앱 비밀번호**를 넣는다.

메일 계정이 아직 없으면 `EMAIL_BACKEND=console`로 두면 된다. 메일을 실제로 보내지 않고 서버 창에 내용(인증 코드 포함)을 출력한다. **실제 서비스에서는 반드시 `smtp`로 바꿔야 한다.** `DATABASE_URL`을 비워두면 프로젝트 폴더에 `routy.db`가 생긴다.

`WALKING_API_KEY`에는 길찾기 API(TMAP 보행자 경로) 키를 넣는다. 서버에서만 쓰고 프론트에는 주지 않는다. 비워두면 매장 거리는 직선거리만 나온다. `WALKING_DAILY_LIMIT`은 하루 호출 수다. 운영 서버 `.env`에는 900을 넣고, `.env.example`은 개발 PC용으로 30이 들어 있다. 호출 수는 DB(`walking_daily_usage`)에 서울 날짜별로 세기 때문에 서버를 다시 켜도, 서버를 여러 개 띄워도 한 숫자로 합쳐진다.

**길찾기 키 쓰는 규칙 (TMAP 약관)**
- 같은 서비스에 프로젝트(키)를 여러 개 만들면 안 된다. 그래서 개발 PC와 운영 서버가 **같은 키**를 쓴다
- 개발 PC는 기본으로 키를 비워 두고 직선거리만 쓴다. 테스트도 가짜 응답을 써서 키가 필요 없다. 꼭 시험해야 할 때만 키를 넣고 `WALKING_DAILY_LIMIT=30`처럼 작게 둔다
- 개발 PC에서 쓴 만큼은 운영 서버 카운터가 모른다. 그래서 운영 한도는 TMAP 무료 1,000건이 아니라 **900**(여유 100건)으로 두고, 개발 시험은 그 여유 안(하루 30~50건)에서만 한다
- 그래도 어긋나서 TMAP이 "하루 사용량 초과"를 직접 알려주면 그날은 모든 서버가 직선거리로 넘어간다 (DB에 표시)
- 서버가 켜질 때 "길찾기 키 사용 중: 하루 한도 900 (목록 600 / 루트 300)" 또는 "길찾기 키 없음"을 한 줄 출력한다. 개발 PC에 키를 넣어 둔 채 잊지 않게 확인한다
- API로 얻은 결과는 **24시간 넘게 쓰지 않는다**: 현재 위치 결과는 서버 메모리에 20분, 매장↔매장 구간은 DB에 23시간 두고, 지난 것은 지운다
- 하루 몫: 쇼핑 루트 300, 매장 목록 600 (그중 비로그인은 70%인 420까지). 루트는 자기 몫을 다 쓰면 목록 몫을 빌려 쓰고, 목록은 루트 몫을 쓰지 못한다

## 서버 실행

`routy-backend` 폴더에서 실행한다.

```bash
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

API 문서: http://localhost:8000/docs

## 테스트

```bash
pip install -r requirements-dev.txt
pytest
```

테스트는 임시 DB를 따로 만들고 메일도 실제로 보내지 않는다. 코드를 고친 뒤에는 `pytest`로 기존 기능이 깨지지 않았는지 확인한다.

## 버전 고정

서버와 테스트가 잘 돌아가는 것을 확인했으면, 그때 설치된 정확한 버전을 기록해둔다.

```bash
pip freeze > requirements.lock
```

다른 PC에서 똑같이 설치할 때는 `pip install -r requirements.lock`을 쓴다.

## DB 초기화

서버를 끄고 `routy.db`를 삭제한 뒤 다시 실행하면 테이블이 새로 만들어진다. `app/models.py`를 바꿨을 때도 이렇게 해야 반영된다.

---

## API 목록

| API | 메서드 | 설명 | 로그인 |
|---|---|---|---|
| `/` | GET | 서버 상태 | |
| `/check-username` | POST | 아이디 중복확인 | |
| `/send-verification-email` | POST | 회원가입용 인증 코드 발송 | |
| `/verify-email` | POST | 회원가입용 인증 코드 확인 | |
| `/signup` | POST | 회원가입 | |
| `/login` | POST | 로그인 (아이디 + 비밀번호) | |
| `/find-username` | POST | 아이디를 이메일로 발송 | |
| `/password-reset/send-code` | POST | 비밀번호 재설정 인증 코드 발송 | |
| `/password-reset/verify-code` | POST | 인증 코드 확인 → `reset_token` 발급 | |
| `/password-reset/confirm` | POST | 새 비밀번호 저장 | |
| `/users/me` | GET | 내 정보 조회 | ✅ |
| `/users/me` | PATCH | 내 정보 수정 | ✅ |
| `/users/me/password` | PUT | 비밀번호 변경 → 새 `access_token` 발급 | ✅ |
| `/users/me/consents` | PUT | 마케팅·민감정보 동의 변경 | ✅ |
| `/users/me/email/send-code` | POST | 새 이메일로 이메일 변경 인증 코드 발송 | ✅ |
| `/users/me/email` | PUT | 이메일 변경 (코드 + 현재 비밀번호) | ✅ |
| `/users/me/logout-all` | POST | 모든 기기에서 로그아웃 | ✅ |
| `/users/me` | DELETE | 회원 탈퇴 (비밀번호 필요, 노트·후기도 삭제) | ✅ |
| `/products` | GET | 제품 목록 (검색·필터·정렬, 피하고 싶은 성분 제외) | 선택 |
| `/products/{id}` | GET | 제품 상세 (성분별 기능·자극·진정 표시) | 선택 |
| `/products/{id}/reviews` | GET | 제품 후기 목록 (필터 + 평점 요약) | 선택 |
| `/products/{id}/reviews` | POST | 후기 작성 (노트에서 구매함 이상만) | ✅ |
| `/reviews/{id}` | PATCH | 내 후기 수정 | ✅ |
| `/reviews/{id}` | DELETE | 내 후기 삭제 | ✅ |
| `/users/me/notes` | GET | 내 노트 목록 (`status`로 거르기) | ✅ |
| `/users/me/notes/{product_id}` | PUT | 노트에 저장·상태/메모 변경 | ✅ |
| `/users/me/notes/{product_id}` | DELETE | 노트에서 삭제 | ✅ |
| `/users/me/reviews` | GET | 내가 쓴 후기 목록 | ✅ |
| `/stores` | GET | 매장 목록 (상권·종류·취급 제품·영업 중·현재 위치 반경) | 선택 |
| `/stores/{id}` | GET | 매장 상세 (요일별 영업시간, 취급 제품 수, 내 노트 제품 중 취급 제품) | 선택 |
| `/products/{id}/stores` | GET | 이 제품의 취급 매장 목록 | 선택 |
| `/products/{id}/links` | GET | 판매처 상품 페이지 링크 (판매처에서 재고 확인) | 선택 |
| `/links/click` | POST | 외부 링크 클릭 기록 (집계용) → 204 | 선택 |

로그인이 필요한 API는 헤더에 `Authorization: Bearer <access_token>`을 넣는다. "선택"은 로그인 없이도 되지만, 토큰을 넣으면 내 언어·피하고 싶은 성분·민감도가 반영된다 (틀린 토큰을 넣으면 `INVALID_TOKEN`).

## 제품 데이터 넣기

`Routy_제품데이터셋_양식.xlsx`(제품·성분사전 시트)를 채운 뒤 `routy-backend` 폴더에서 실행한다.

```bash
python scripts/import_products.py 엑셀파일.xlsx
```

- 같은 `product_id`·`ingredient_id`는 덮어쓰므로 엑셀을 고친 뒤 다시 실행하면 된다. 제품 시트 3행(작성 예시)은 건너뛴다.
- 필수칸이 비었거나 코드표에 없는 값이 있는 줄은 건너뛰고 행 번호와 이유를 출력한다.
- 성분사전에 없는 성분을 많이 나온 순으로 출력한다. 성분사전에 추가하고 다시 실행하면 분석이 정확해진다.
- 성분 분석(피하고 싶은 성분 코드, 자극 점수, 진정 성분 수)은 가져올 때 미리 계산해 둔다. 성분사전을 바꾸면 모든 제품을 다시 계산한다.

## 매장 데이터 넣기

`docs/Routy_매장데이터셋_양식.xlsx`(사용법·매장·매장취급제품·판매처링크·코드표 시트)를 채운 뒤 실행한다. **제품 엑셀을 먼저 가져와야** `product_id`를 찾을 수 있다.

```bash
python scripts/import_stores.py 엑셀파일.xlsx
```

- 형식은 제품 양식과 같다: 1행 열 이름, 2행 설명, 3행 작성 예시(건너뜀), 4행부터 노란 칸에 입력. 빨간 열 이름은 필수칸이다.
- 같은 `store_id`(매장), `store_id`+`product_id`(취급), `product_id`+`seller`(판매처 링크)는 덮어쓴다. 엑셀에서 줄을 지워도 DB에서는 지워지지 않는다.
- **폐점·취급 중단**: 줄을 지우지 말고 `active` 칸을 `N`으로 바꿔 다시 가져온다. 기록은 DB에 남고 앱의 목록·상세·제품별 취급 매장에서는 빠진다. 비우면 `Y`. 다시 `Y`로 바꾸면 돌아온다
  - 폐점 매장(`매장` 시트 `active=N`)은 상세 조회와 클릭 기록에서도 `STORE_NOT_FOUND`
  - 취급 중단(`매장취급제품` 시트 `active=N`)은 그 매장의 취급 제품 수와 내 노트 제품에서도 빠진다
- 잘못된 줄은 건너뛰고 행 번호와 이유를 모두 출력한다: 없는 매장·제품 번호, 허용되지 않은 링크, 영업시간 형식, 서울 밖 좌표(위도·경도를 바꿔 적은 경우 포함), 코드표에 없는 값, 중복 id, 오늘(서울)보다 뒤인 `verified_at`(미래 날짜 오타)
- 영업시간: 요일별 `10:00-22:00`. 자정을 넘기면 `10:00-02:00`, 하루 종일은 `00:00-24:00`, 쉬는 날은 `휴무`
- 링크(매장 페이지·지도·판매처 상품 페이지)는 **https 주소이면서 허용 도메인**(하위 도메인 포함)일 때만 받는다. 기본 목록은 `app/config.py`의 `ALLOWED_LINK_DOMAINS`(올리브영, 네이버 지도, 구글 지도). 브랜드 공식몰 도메인은 엑셀 `코드표`의 `extra_link_domain` 열에 적으면 그 파일을 가져올 때 허용된다
- 매장취급제품에는 "이 매장이 이 제품을 취급한다"와 확인 날짜·방법만 적는다. 수량이나 남은 개수는 다루지 않는다
- 매장 가져오기는 길찾기 API를 부르지 않는다. 매장↔매장 도보 거리는 쇼핑 루트를 확인할 때 필요한 구간만 부른다 (TMAP 약관상 결과를 영구 저장할 수 없음)
- 양식의 열을 바꾸려면 `scripts/make_store_template.py`를 고치고 `python scripts/make_store_template.py`로 다시 만든다

## 화면별 흐름

### 회원가입

1. `POST /check-username` `{ "username": "routy01" }`
2. `POST /send-verification-email` `{ "email": "a@b.com", "lang": "ja" }`
3. `POST /verify-email` `{ "email": "a@b.com", "code": "123456" }`
4. `POST /signup`

```json
{
  "username": "routy01",
  "email": "a@b.com",
  "password": "Abcd1234!",
  "country": "TW",
  "language": "ja",
  "age_group": "20s",
  "skin_type": "COMBINATION",
  "sensitivity": "SOMETIMES",
  "avoided_ingredients": ["fragrance", "paraben", "직접 입력한 성분"],
  "agreements": {
    "terms": true,
    "privacy": true,
    "age_over_14": true,
    "sensitive_info": true,
    "marketing": false
  }
}
```

`skin_type`, `sensitivity`, `avoided_ingredients`는 "건너뛰기"를 누르면 보내지 않아도 된다. 이메일 인증 후 30분 안에 가입을 끝내야 한다. 30분이 지나면 `EMAIL_NOT_VERIFIED`가 오니, 프론트는 인증 상태를 초기화하고 다시 인증하게 한다.

가입이 성공하면 **바로 로그인된 상태의 토큰**이 같이 온다 (24시간 유지). 따로 `/login`을 부를 필요가 없다.

```json
{
  "access_token": "...",
  "token_type": "bearer",
  "expires_in": 86400,
  "user": { "id": 1, "username": "routy01", "email": "a@b.com", "country": "TW", "language": "ja", "...": "..." }
}
```

**동의 항목 (`agreements`)**

| 항목 | 필수 여부 | 화면 문구 예시 |
|---|---|---|
| `terms` | 필수 | 이용약관 동의 |
| `privacy` | 필수 | 개인정보 수집·이용 동의 |
| `age_over_14` | 필수 | 만 14세 이상입니다 |
| `sensitive_info` | 조건부 필수 | 민감정보(피부 민감도·피하고 싶은 성분) 수집·이용 동의 |
| `marketing` | 선택 | 이벤트·할인 정보 수신 동의 |

- `sensitive_info`는 `avoided_ingredients`를 보내거나 `sensitivity`를 `NONE`이 아닌 값으로 보낼 때만 필수다. "건너뛰기"를 눌렀다면 `false`여도 가입된다.
- 필수 항목이 빠지면 `CONSENT_REQUIRED`와 함께 빠진 항목 목록(`missing`)이 온다. 예: `{ "code": "CONSENT_REQUIRED", "missing": ["privacy"] }`
- 서버는 동의한 시각과 약관 버전(`app/config.py`의 `TERMS_VERSION`, `PRIVACY_VERSION`)을 저장한다. 약관 내용을 바꾸면 이 버전 값을 올린다.

### 로그인

`POST /login` `{ "username": "routy01", "password": "Abcd1234!", "remember_me": true }`

응답의 `expires_in`(초)은 토큰 유효 시간이다. `remember_me`가 `true`면 30일, 아니면 24시간이다.

로그인 실패 제한은 두 단계다.

- **같은 기기(IP)에서 한 아이디로 5번 틀리면** 그 기기에서만 15분 동안 그 아이디로 로그인할 수 없다 (`TOO_MANY_LOGIN_ATTEMPTS`). 다른 기기에서는 정상적으로 로그인된다. 그래서 남이 내 아이디로 일부러 틀려도 내 계정이 잠기지 않는다.
- **여러 기기에서 합쳐서 20번 틀리면** 계정 전체가 15분 동안 잠긴다 (`ACCOUNT_LOCKED`).

두 경우 모두 비밀번호 찾기로 새 비밀번호를 설정하면 바로 풀린다.

### 비밀번호 찾기

1. `POST /password-reset/send-code` `{ "username": "routy01", "email": "a@b.com", "lang": "ja" }`
2. `POST /password-reset/verify-code` `{ "email": "a@b.com", "code": "123456" }` → `{ "reset_token": "...", "expires_in": 900 }`
3. `POST /password-reset/confirm` `{ "reset_token": "...", "new_password": "newpass123" }`

`reset_token`은 15분 동안, 한 번만 쓸 수 있다. 비밀번호가 바뀌면 **모든 기기의 로그인이 풀린다** (기존 `access_token`이 `INVALID_TOKEN`이 됨).

### 내정보

- 수정: `PATCH /users/me`에 바꿀 항목만 보낸다. 예: `{ "skin_type": "DRY", "avoided_ingredients": ["ethanol"] }`
- `skin_type`은 `null`을 보내면 지워진다. 나머지 항목에는 `null`을 보낼 수 없다.
- 이메일 변경:
  1. `POST /users/me/email/send-code` `{ "new_email": "new@b.com", "lang": "ja" }` → 새 이메일로 코드 발송
  2. `PUT /users/me/email` `{ "new_email": "new@b.com", "code": "123456", "password": "현재 비밀번호" }` → 바뀐 내 정보 + **새 `access_token`**이 온다
  - 이메일이 바뀌면 **다른 기기 로그인은 모두 풀린다.** 프론트는 응답의 `access_token`으로 바꿔 저장한다 (`expires_in`, `token_type`도 같이 옴)
  - 예전 이메일로 "이메일이 변경되었습니다" 알림이 간다 (새 이메일은 `ne*@gmail.com`처럼 가려서 표시, 가입 언어로 발송). 알림 발송이 실패해도 변경은 완료된다
  - 인증 코드는 요청한 계정에만 묶인다. 다른 계정이 같은 새 이메일로 요청해도 코드가 섞이지 않고, 먼저 변경을 끝낸 계정이 이메일을 가져간다 (나머지는 `EMAIL_TAKEN`)
  - 지금 이메일과 같으면 `SAME_AS_CURRENT_EMAIL`, 다른 사람이 쓰는 이메일이면 `EMAIL_TAKEN`
- 모든 기기에서 로그아웃: `POST /users/me/logout-all` → 지금 기기를 포함해 모든 토큰이 무효가 된다. 프론트는 토큰을 지우고 로그인 화면으로 보낸다.
- 비밀번호 변경: `PUT /users/me/password` `{ "current_password": "...", "new_password": "..." }`
  - 응답으로 새 `access_token`이 온다. 기존 토큰은 모든 기기에서 무효가 되므로, 프론트는 받은 새 토큰으로 바꿔 저장한다.
- 피하고 싶은 성분을 추가하거나 `sensitivity`를 `SOMETIMES`·`OFTEN`으로 바꾸려면 민감정보 동의가 있어야 한다. 없으면 `CONSENT_REQUIRED`가 온다.

### 동의 변경

`PUT /users/me/consents`에 바꿀 항목만 보낸다.

- 마케팅 수신: `{ "marketing": true }` 또는 `{ "marketing": false }`
- 민감정보 동의: `{ "sensitive_info": true }`
- 민감정보 동의 철회: `{ "sensitive_info": false }` → **저장된 피하고 싶은 성분이 비워지고 민감도는 `NONE`으로 돌아간다.** 화면에서 한 번 더 확인을 받는 게 좋다.

`GET /users/me` 응답의 `sensitive_info_agreed`, `marketing_agreed`로 현재 동의 상태를 보여줄 수 있다.

### 제품 목록

`GET /products?category=toner&skin_type=DRY&q=시카&sort=recommended&page=1&size=20&lang=ja`

- 응답: `{ "items": [...], "total": 32, "page": 1, "size": 20 }`
- 이름(`name`)은 `lang` → 영어 → 한국어 순으로 있는 것을 보여준다. `lang`을 안 보내면 로그인한 사용자의 언어, 비로그인은 한국어. 간체·번체끼리는 섞지 않는다.
- `skin_type`: 브랜드 권장 피부타입이 그 값인 제품 + 권장 피부타입이 없는 제품
- 피하고 싶은 성분: 로그인했으면 내 `avoided_ingredients`가 자동 적용된다 (`use_my_profile=false`로 끌 수 있음). `avoid=fragrance&avoid=시카`처럼 더 보낼 수도 있다 (최대 20개)
  - 기본(`exclude_avoided=true`): 해당 성분이 든 제품과 **전성분 미확인 제품**을 목록에서 뺀다
  - `exclude_avoided=false`: 빼지 않고 `contains_avoided`에 걸린 성분을 넣어 준다 (경고 표시용)
  - 버튼 코드(`fragrance` 등)는 성분사전의 `avoid_code`로, 직접 입력한 성분은 **이름이 정확히 같은 성분**(다른 표기 포함)으로 찾는다. 글자 포함 검색이 아니라서 '에탄올'을 피해도 '페녹시에탄올'은 걸리지 않는다
- `sort`: `recommended`(기본) / `rating` / `reviews` / `price_asc` / `price_desc` / `newest`
  - `recommended`: 민감도가 `SOMETIMES`·`OFTEN`이면 자극 점수가 낮고 진정 성분이 많은 제품이 위로 온다. 그다음 후기 많은 순, 평점 순
- 각 제품의 `rating_average`, `review_count`, `ingredients_verified`도 같이 온다

### 제품 상세

`GET /products/P0001?lang=ja`

- 목록 항목 + 언어별 이름 전부, 전성분 원문(`full_ingredients`), 평점 요약(`rating`), 출처(`source`, `collected_at`)
- `ingredients`: 전성분 순서대로 `{ name, display_name, function, avoid_code, irritation, soothing, in_dictionary, avoided }`. `avoided: true`인 성분은 빨간색 등으로 강조한다. 사전에 없는 성분은 `in_dictionary: false`, `irritation: null`
- 로그인했으면 `my_note_status`(내 노트 상태)와 `my_review_id`(내 후기 번호)가 온다

### 노트

- 저장·변경: `PUT /users/me/notes/P0001` `{ "status": "PURCHASED", "memo": "명동에서 사기" }`
  - `status`: `INTERESTED` 관심 / `PURCHASED` 구매함 / `USING` 사용 중 / `FINISHED` 사용 종료
  - 처음 저장하면 `INTERESTED`. 안 보낸 항목은 그대로 둔다 (메모만 바꾸려면 `{ "memo": "..." }`)
  - 메모 최대 500자
- 목록: `GET /users/me/notes?status=PURCHASED` → 최근 수정 순. 각 항목에 `has_review`(후기 작성 여부)
- 삭제: `DELETE /users/me/notes/P0001` (이미 쓴 후기는 남는다)

### 후기

- 작성: `POST /products/P0001/reviews` `{ "rating": 5, "content": "10~1000자" }` → 201
  - 노트에서 `PURCHASED`·`USING`·`FINISHED`로 표시한 제품만 쓸 수 있다. 아니면 `PURCHASE_REQUIRED`(403) → 프론트는 "구매함으로 표시하기" 버튼을 보여준다
  - 제품당 1개. 이미 있으면 `REVIEW_ALREADY_EXISTS`(409) → 기존 후기 수정으로 안내
  - 작성 당시의 언어·국가/지역·나이대·피부타입이 같이 저장된다 (필터용)
  - `purchase_status`는 항상 `SELF_REPORTED`: 영수증 인증이 아니라 본인이 구매함으로 표시했다는 뜻. 화면에 "구매 인증"이라고 쓰면 안 된다
  - 작성자 이름(`author`)은 아이디 일부를 가린 값 (`routy01` → `ro***01`). 아이디 전체는 공개하지 않는다
- 목록: `GET /products/P0001/reviews?language=ja&country=JP&skin_type=DRY&age_group=20s&rating=5&sort=newest`
  - 필터는 모두 선택. 기본은 전체 후기
  - `sort`: `newest`(기본) / `rating_high` / `rating_low`
  - `summary`는 **필터를 적용한 후기들**의 평균·개수·점수별 분포 → "나와 비슷한 피부타입의 평균 평점" 표시에 쓴다
  - 내가 쓴 후기는 `is_mine: true`
- 수정: `PATCH /reviews/12` `{ "rating": 4 }` (보낸 항목만 바뀜) / 삭제: `DELETE /reviews/12`. 남의 후기는 `REVIEW_NOT_FOUND`
- 내 후기 목록: `GET /users/me/reviews`

### 매장 찾기

Routy는 매장의 남은 수량을 알려주지 않는다. **"취급 매장"**(직접 확인한 정보, 확인 날짜 포함)과 **"판매처에서 재고 확인"** 링크, 전화·길찾기만 제공한다. 화면 문구도 이 두 표현만 쓴다.

`GET /stores?area=myeongdong&store_type=hnb&open_now=true&lang=ja&page=1&size=20`

- 현재 위치로 찾기: `lat`, `lng`와 `radius_m`(`500` / `1000` / `3000`, 기본 `1000`)을 보내면 반경 안의 매장만 **가까운 순**으로 오고, 각 매장에 `distance_m`(직선거리)이 붙는다
  - 반경 검사와 정렬은 직선거리로 한다. 단, 도보 값을 구한 매장끼리는 **도보 시간 순**으로 다시 놓는다 (그 매장들이 있던 자리 안에서만, 이 페이지 안에서만). 그래서 "도보 9분"이 "도보 6분"보다 위에 오지 않는다. 이때 `distance_m`(직선거리)은 순서대로가 아닐 수 있다
  - 이 페이지 앞쪽 10곳 중 직선 1.5km 이내 매장은 서버가 길찾기 API로(동시에 3개씩) 도보 거리·시간을 구해 `distance_source: "walking"`, `walking_distance_m`, `walking_minutes`를 붙인다 → "도보 5분"
  - 도보 값을 못 구하면 `distance_source: "straight"`이고 `walking_*`는 `null` → "직선 300m". **에러는 내지 않는다.** 아래 경우가 모두 여기에 해당한다
    - 직선 1.5km보다 먼 매장 (걸어가기 멀어서 계산하지 않음)
    - API 키가 없을 때, 호출이 실패했을 때 (60초 동안 API를 부르지 않음. 429도 초당 호출 제한일 수 있어 60초만 멈춘다)
    - 오늘(서울 날짜) 목록 몫(600)을 다 썼을 때, 또는 TMAP이 응답에 "하루 사용량 초과"를 직접 적어 보냈을 때 (그날은 부르지 않음)
    - 도보 계산 요청 제한을 넘었을 때 (아래 요청 횟수 제한 표). 비로그인은 IP당, 로그인은 계정당 센다. 호텔 Wi-Fi처럼 IP를 나눠 쓰는 관광객을 위해 로그인 사용자는 IP 제한 대신 계정 제한을 받는다
    - 목록 몫(600)의 70%를 넘었는데 로그인하지 않았을 때. 나머지 30%는 로그인 사용자 몫으로 남긴다 (계정은 이메일 인증이 필요해 대량으로 만들기 어렵다)
  - 같은 자리(약 50m 안)에서 다시 찾으면 서버 메모리에 20분 동안 둔 결과를 쓴다. API 사용량과 요청 제한 횟수를 쓰지 않는다
  - 좌표를 보내지 않으면 `distance_source`도 `null`
  - 좌표는 거리 계산에만 쓰고 **DB와 로그에 저장하지 않는다**. 서버 접속 기록에도 `lat=***`로 가려서 남는다
  - 도보 거리를 구할 때는 좌표를 **약 50m 단위로 반올림해서** 길찾기 API에 보낸다. 반올림한 좌표와 결과만 서버 메모리에 20분 동안 둔다 (서버를 다시 켜면 사라짐)
  - 길찾기 API 호출 코드는 `app/walking.py` 한 파일에 있다. 다른 API로 바꾸려면 그 파일의 `request_route`만 바꾼다
  - 위치 권한이 없으면 `area`(상권)로 찾게 한다. 좌표가 없으면 매장 번호 순
  - `lat`만 보내거나, 좌표 없이 `radius_m`만 보내거나, 반경이 정해진 값이 아니면 `VALIDATION_ERROR`
- `product_id=P0001`: 그 제품의 취급 매장만 (아래 제품별 취급 매장과 같음)
- `open_now=true`: 지금 **서울 시간** 기준으로 영업 중인 매장만. 자정을 넘기는 영업(전날 밤부터 이어지는 새벽 영업 포함)과 휴무일을 처리한다
- 응답: `{ "notice": null, "items": [...], "total": 3, "page": 1, "size": 20 }`
- 각 매장: `name`(언어별, 없으면 영어 → 한국어), `store_type`, `chain`, `area`, `address`(한국어 화면이면 한국어 주소, 그 외는 영어 주소), `latitude`, `longitude`, `distance_m`, `distance_source`, `walking_distance_m`, `walking_minutes`, `is_open_now`, `open_until`, `today_hours`(오늘 요일의 영업시간, 휴무면 `null`), `phone`, `phone_international`, `links`, `in_store_stock_check`, `tax_refund`, `languages_supported`, `source`, `verified_at`, `is_stale`
  - `links`: `[{ "type": "store_page" | "map", "url": "https://...", "external": true }]` (있는 것만). **새 탭으로 열고 "외부 사이트로 이동합니다"를 안내한다**
  - `in_store_stock_check`: 매장 안 다국어 키오스크 등으로 손님이 직접 재고를 확인할 수 있는지
  - `verified_at`: 매장 정보를 직접 확인한 날짜. 화면에 "○월 ○일 확인"으로 보여준다
  - `is_stale`: `verified_at`이 90일 넘게 지났으면 `true` → "확인한 지 오래됨"을 같이 보여준다 (기준 일수는 `app/config.py`의 `STALE_AFTER_DAYS`)
  - `open_until`: **지금 적용되는 영업**의 마감 시각 → "02:00까지". 닫혀 있으면 `null`. 화요일 01:30에 월요일 영업(`10:00-02:00`)이 이어지고 있으면 `today_hours`는 화요일 영업시간이지만 `open_until`은 `"02:00"`이다. 영업 중 표시는 `open_until`을 쓴다
  - `phone_international`: 외국 유심 폰에서 바로 걸 수 있는 형식 `"+82-2-000-0001"`. 외국어 화면의 전화 버튼은 이 값으로 건다 (`tel:+8220000001`). 1588 같은 전국대표번호는 해외에서 걸 수 없어 `null`

### 매장 상세

`GET /stores/S0001?lang=ja`

- 목록 항목 + `opening_hours`(요일별 `{ "mon": "10:00-22:00", ..., "sun": null }`, `null`은 휴무) + `product_count`(취급 제품 수)
- `my_note_products`: 로그인했으면 **내 노트의 '관심'(`INTERESTED`, 아직 안 산) 제품 중 이 매장에서 취급하는 제품** `[{ product_id, product_name, brand, status }]` (쇼핑 루트 미리보기용). 비로그인은 `null` → "로그인하면 내 노트 제품을 볼 수 있어요" 안내

### 제품별 취급 매장·판매처 링크

- `GET /products/P0001/stores?lat=37.56&lng=126.98&radius_m=1000&open_now=true`
  - 매장 목록과 같은 필터·응답 형식. `notice`가 `"STOCK_NOT_GUARANTEED"`로 오면 목록 맨 위에 안내 문구를 언어별로 보여준다 (예: "취급 매장입니다. 방문 전 판매처에서 재고 확인을 권장합니다")
  - 각 매장에 `carry_verified_at`(이 제품 취급을 확인한 날짜), `carry_source`(확인 방법), `carry_is_stale`(취급 확인이 90일 넘게 지남)이 붙는다. 매장 정보의 `is_stale`과 따로 본다
- `GET /products/P0001/links` → `[{ "id": 3, "seller": "oliveyoung", "url": "https://...", "verified_at": "2026-10-30", "is_stale": false, "external": true }]` → "판매처에서 재고 확인" 버튼으로 보여준다

### 외부 링크 클릭 기록

외부 링크·전화·길찾기를 누를 때 프론트가 보낸다 (B2B 리포트 집계용). 기록이 실패해도 링크 이동은 막지 않는다.

`POST /links/click` `{ "link_type": "map", "target_id": "S0001", "product_id": "P0001" }` → 204

- `link_type`: `store_page`, `map`, `phone`이면 `target_id`는 매장 번호, `product_link`면 판매처 링크의 `id` (`/products/{id}/links` 응답의 `id`)
- `product_id`는 선택 (제품 화면에서 들어온 경우). `product_link`는 링크의 제품으로 자동 기록
- 없는 매장 `STORE_NOT_FOUND`, 매장에 그 링크가 없거나 없는 판매처 링크 `LINK_NOT_FOUND`, 없는 제품 `PRODUCT_NOT_FOUND`
- **회원 번호와 IP는 저장하지 않는다.** 로그인했으면 언어·국가/지역만 같이 남는다. 그래서 회원 탈퇴 후에도 집계는 남는다

### 회원 탈퇴

`DELETE /users/me` `{ "password": "현재 비밀번호" }`

- 비밀번호가 맞으면 회원 정보·인증 기록·노트·후기가 **즉시, 완전히 삭제**된다. 되돌릴 수 없으니 화면에서 한 번 더 확인을 받는다.
- 탈퇴 후 기존 토큰은 `INVALID_TOKEN`이 되고, 같은 아이디·이메일로 다시 가입할 수 있다.
- 비밀번호가 틀리면 `WRONG_CURRENT_PASSWORD`가 온다.

비밀번호 변경과 회원 탈퇴에서 현재 비밀번호를 **합쳐서 5번 틀리면 15분 동안** 두 기능 모두 막힌다 (`TOO_MANY_PASSWORD_ATTEMPTS`). 로그인 토큰을 도둑맞았을 때 비밀번호를 계속 맞혀보는 것을 막기 위해서다.

## 쇼핑 루트용 도보 거리 (다음 단계 준비, `app/route_walks.py`)

루트 API는 아직 없고, 루트를 만들 때 쓸 함수만 있다.

- 매장 조합 고르기: `estimate_walk` / `estimate_between`으로 **추정 도보 거리**(직선 × 1.3, 시속 4km)를 쓴다. 길찾기 API 0건. 화면에는 "약 ○분"
- 정해진 순서 확인: `confirm_route(db, 현재 위치, 매장 최대 5곳, 도착지)` → 구간마다 실제 도보 경로 (최대 6구간). 못 구한 구간은 `None` → 추정값을 쓴다
  - 현재 위치·도착지가 들어간 구간: 반올림 좌표로 서버 메모리에 20분
  - 매장↔매장 구간: 사용자와 상관없는 값이라 DB(`store_walks`)에 **23시간** 두고 다른 사용자도 같이 쓴다. 23시간이 지난 줄은 쓰지 않고 지운다(서버가 켜질 때와 루트를 확인할 때). 매장 좌표가 바뀌면 다시 부른다
  - 그래서 루트 1번에 드는 호출은 하루 시작 직후 4~6건, 캐시가 차면 1~3건 정도
  - 호출 수는 루트 몫(300)에서 떼고, 다 쓰면 목록 몫을 빌린다

## 정해진 값

| 항목 | 값 |
|---|---|
| `country` | **국가/지역 (필수)**. 화면 라벨은 "국가/지역 (Country/Region)". `JP` 일본, `CN` 중국, `TW` 대만, `HK` 홍콩, `KR` 한국, `US` 미국, `OTHER` 기타. 언어와 별개라서 대만 + 일본어처럼 따로 고를 수 있다. 내 정보 수정(`PATCH /users/me`)으로 바꿀 수 있고 비울 수는 없다 |
| `language` | 화면·메일 언어 (필수): `ko` 한국어, `en` English, `ja` 日本語, `zh-CN` 简体中文, `zh-TW` 繁體中文 |
| `lang` | 메일 보내는 API에서 쓰는 메일 언어. 값은 `language`와 같음 (기본값 `ko`) |
| `age_group` | `teens`, `20s`, `30s`, `40s`, `50plus` |
| `skin_type` | `DRY` 건성, `OILY` 지성, `COMBINATION` 복합성, `NORMAL` 중성 |
| `sensitivity` | 피부 민감도. "새 화장품을 쓰면 따갑거나 붉어지나요?" → `NONE` 거의 없음(기본값), `SOMETIMES` 가끔, `OFTEN` 자주. 추천 순위 조정에 쓴다 |
| `store_type` | 매장 종류: `hnb` H&B 스토어, `brand` 브랜드 단독 매장, `duty_free` 면세점, `other` 기타 |
| `area` | 상권: `myeongdong` 명동, `hongdae` 홍대, `seongsu` 성수, `gangnam` 강남역, `sinsa` 신사·가로수길, `itaewon` 이태원, `dongdaemun` 동대문, `insadong` 인사동, `jamsil` 잠실, `yeouido` 여의도, `other` 기타 |
| `seller` | 판매처: `oliveyoung` 올리브영 온라인몰, `brand_official` 브랜드 공식몰, `other` 기타 |
| `avoided_ingredients` 추천값 | 피하고 싶은 성분. 추천에서 제외한다. `fragrance` 향료, `essentialOil` 에센셜 오일, `paraben` 파라벤류, `ethanol` 에탄올, `silicone` 실리콘 |

`avoided_ingredients`에는 "기타"로 직접 입력한 글자도 넣을 수 있다 (항목당 30자, 최대 20개).

## 입력 규칙

- 아이디: 영문과 숫자만 4~20자 (밑줄·띄어쓰기·한글·특수문자 불가). 대소문자를 구분하지 않는다. `Routy01`로 입력해도 `routy01`로 저장되고, 로그인·중복확인·비밀번호 찾기에서도 대소문자 상관없이 같은 아이디로 처리한다.
- 비밀번호: 8~64자, 영문·숫자·특수문자만 사용 가능 (띄어쓰기 불가), 영문·숫자·특수문자를 각각 1자 이상 포함 (대소문자는 상관없음)
  - `qwer1234!`, `password1!`처럼 너무 흔한 비밀번호는 막는다 (목록: `app/schemas.py`의 `COMMON_PASSWORDS`)
  - 회원가입 때 비밀번호 안에 아이디를 넣을 수 없다
- 인증 코드: 숫자 6자리, 10분 동안 유효, 5번 틀리면 다시 요청
- 인증 코드 재요청: 60초 뒤부터 가능

## 개인정보 정리

인증 코드만 요청하고 가입하지 않은 이메일 기록은 만료되면 자동으로 지워진다. 서버가 켜질 때와 인증 코드를 새로 보낼 때 만료된 기록을 정리한다.

## 요청 횟수 제한 (IP 기준)

| 대상 | 제한 |
|---|---|
| 메일 발송 (`/send-verification-email`, `/password-reset/send-code`, `/find-username`, `/users/me/email/send-code` 합산) | 10분에 5번, 하루 30번 |
| 인증 코드 확인 (`/verify-email`, `/password-reset/verify-code`, `/password-reset/confirm`, `/users/me/email` 합산) | 10분에 30번 |
| 로그인 | 10분에 30번 |
| 아이디 중복확인 | 10분에 60번 |
| 후기 작성·수정 | 10분에 20번 |
| 외부 링크 클릭 기록 | 1분에 60번 |
| 도보 계산 (좌표를 넣은 매장 목록, 같은 자리 다시 찾기는 세지 않음) | 비로그인: IP당 10분에 30번, 하루 200번 / 로그인: 계정당 하루 100번 |

넘으면 `RATE_LIMITED`(429)와 함께 `retry_after`(초)가 온다. 단, 도보 계산은 에러 없이 직선거리만 준다. 숫자는 `app/config.py`에서 바꾼다.

이 제한은 서버 메모리에 기록되기 때문에 서버를 다시 켜면 초기화된다. 지금처럼 서버를 하나만 띄울 때만 정확하게 동작한다. 나중에 Nginx 같은 프록시 뒤에서 서버를 돌리면 모든 요청이 프록시 IP로 보이므로, uvicorn을 `--proxy-headers --forwarded-allow-ips=<프록시 IP>` 옵션으로 실행해야 한다.

## 에러 응답

모든 에러는 아래 형식으로 온다. 화면에 보여줄 문구는 `code`를 보고 프론트에서 언어별로 정한다. `message`는 한국어 참고용이다.

```json
{ "code": "CODE_MISMATCH", "message": "인증 코드가 일치하지 않습니다 (남은 시도 3회)", "remaining_attempts": 3 }
```

| code | 상태 | 의미 | 추가 값 |
|---|---|---|---|
| `VALIDATION_ERROR` | 422 | 입력값 규칙 위반 (너무 긴 입력 포함) | `errors: [{field, reason}]` |
| `NOT_FOUND` | 404 | 없는 주소로 요청 | |
| `METHOD_NOT_ALLOWED` | 405 | 잘못된 요청 방식 (예: POST API에 GET) | |
| `USERNAME_TAKEN` | 400 | 이미 있는 아이디 | |
| `EMAIL_TAKEN` | 400 | 이미 가입된 이메일 | |
| `USERNAME_OR_EMAIL_TAKEN` | 400 | 가입 순간 다른 사람이 먼저 가입함 | |
| `EMAIL_NOT_VERIFIED` | 400 | 이메일 인증 안 됨 (또는 인증 후 30분 지남) | |
| `CONSENT_REQUIRED` | 400 | 필수 동의 항목 누락 | `missing` (빠진 항목 목록) |
| `CODE_RESEND_TOO_SOON` | 429 | 60초 안에 재요청 | `retry_after` (초) |
| `VERIFICATION_NOT_FOUND` | 404 | 코드를 요청한 적 없음 | |
| `CODE_EXPIRED` | 400 | 코드 만료 | |
| `CODE_MISMATCH` | 400 | 코드 틀림 | `remaining_attempts` |
| `TOO_MANY_ATTEMPTS` | 429 | 5번 틀림, 코드 폐기 | |
| `INVALID_CREDENTIALS` | 401 | 아이디 또는 비밀번호 틀림 | |
| `TOO_MANY_LOGIN_ATTEMPTS` | 429 | 이 기기에서 5번 실패, 15분 차단 | `retry_after` (초) |
| `ACCOUNT_LOCKED` | 429 | 여러 기기 합쳐 20번 실패, 계정 15분 잠김 | `retry_after` (초) |
| `RATE_LIMITED` | 429 | 같은 IP에서 요청이 너무 많음 | `retry_after` (초) |
| `USER_NOT_FOUND` | 404 | 일치하는 계정 없음 | |
| `INVALID_RESET_TOKEN` | 400 | 재설정 시간 만료 또는 이미 사용함 | |
| `UNAUTHORIZED` | 401 | 토큰 없음 | |
| `INVALID_TOKEN` | 401 | 토큰 만료, 잘못됨, 또는 비밀번호 변경으로 무효 → 다시 로그인 | |
| `WRONG_CURRENT_PASSWORD` | 400 | 현재 비밀번호 틀림 | |
| `TOO_MANY_PASSWORD_ATTEMPTS` | 429 | 비밀번호 변경·탈퇴에서 5번 틀림, 15분 차단 | `retry_after` (초) |
| `SAME_AS_CURRENT_PASSWORD` | 400 | 새 비밀번호가 현재와 같음 | |
| `SAME_AS_CURRENT_EMAIL` | 400 | 바꾸려는 이메일이 지금 이메일과 같음 | |
| `EMAIL_SEND_FAILED` | 503 | 메일 발송 실패 (Gmail 설정 문제 등). 바로 다시 요청할 수 있음 | |
| `PRODUCT_NOT_FOUND` | 404 | 없는 제품 번호 | |
| `NOTE_NOT_FOUND` | 404 | 노트에 없는 제품을 삭제하려 함 | |
| `REVIEW_NOT_FOUND` | 404 | 없는 후기이거나 남의 후기를 수정·삭제하려 함 | |
| `PURCHASE_REQUIRED` | 403 | 노트에서 구매함 이상으로 표시하지 않은 제품에 후기 작성 | |
| `REVIEW_ALREADY_EXISTS` | 409 | 이 제품에 이미 후기를 씀 → 수정으로 안내 | |
| `STORE_NOT_FOUND` | 404 | 없는 매장 번호 | |
| `LINK_NOT_FOUND` | 404 | 클릭 기록: 매장에 그 링크(매장 페이지·지도·전화)가 없거나 없는 판매처 링크 | |
