# Routy Backend

FastAPI + SQLite 백엔드

## 처음 설정 (Windows)

**Python 3.13**으로 개발·테스트했다 (3.10 미만이면 서버가 이유를 알려주며 켜지지 않는다). PC에 여러 버전이 깔려 있으면 기본 `python`이 다른 버전일 수 있으니 `py -3.13`으로 버전을 지정한다.

```bash
py -3.13 -m venv venv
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

### 로그

- 형식: `2026-11-01 20:51:59 WARNING [routy.email] ...` (시각·수준·위치). `.env`의 `LOG_LEVEL`(기본 `INFO`)로 수준을 바꾼다. `DEBUG`·`INFO`·`WARNING`·`ERROR`·`CRITICAL`만 되고, 잘못 쓰면 서버가 그 이유를 알려주며 켜지지 않는다
- `LOG_FILE`에 경로를 넣으면 화면과 함께 파일에도 남는다 (5MB씩 최대 5개 돌려 씀, 접속 기록 포함). 폴더가 없으면 만들고, 쓸 수 없는 경로면 이유를 알려주며 서버가 켜지지 않는다. 운영 서버는 꼭 넣는다
- 로그에는 위치 좌표·이메일 주소·인증 코드를 남기지 않는다
  - 접속 기록의 `lat`·`lng`는 `***`로 가린다
  - 서버 오류 로그에는 방식과 경로만 남긴다 (쿼리 제외)
  - 메일 발송 실패는 가린 주소(`ab***@gmail.com`)와 오류 종류만 남긴다
  - DB 오류 메시지에는 SQL 구조만 남고 넣은 값(이메일·아이디·메모 등)은 빠진다 (`database.py`의 `hide_parameters=True`)
- `EMAIL_BACKEND=console`이면 서버가 켜질 때 경고가 찍힌다 (이 방식은 인증 코드를 서버 화면에 찍기 때문에 운영에서 쓰면 안 됨)
- 예상 못 한 오류(버그)는 `INTERNAL_ERROR`(500)로 응답하고 `[routy.errors] 처리 중 오류: GET /경로`와 상세 내용을 로그에 남긴다. 이 응답에도 CORS 헤더가 붙어서 브라우저에 "CORS 에러"가 아닌 실제 500으로 보인다

## Google 로그인 설정

1. Google Cloud 콘솔 > API 및 서비스 > 사용자 인증 정보에서 **OAuth 클라이언트 ID**(웹 애플리케이션)를 만든다
2. 승인된 리디렉션 URI에 언어별 주소 4개를 넣는다: `http://localhost:3000/ko/auth/google/callback`, `/en/…`, `/ja/…`, `/zh-CN/…` (운영 도메인도 같은 모양으로)
3. 백엔드 `.env`에 `GOOGLE_CLIENT_ID`·`GOOGLE_CLIENT_SECRET`, 프론트 `.env.local`에 같은 ID를 `NEXT_PUBLIC_GOOGLE_CLIENT_ID`로 넣는다. 시크릿은 백엔드에만 둔다
4. 돌아올 주소는 `CORS_ORIGINS`에 있는 주소 + `/{언어}/auth/google/callback`만 받는다

Google로 처음 가입한 계정은 비밀번호가 없다(아무도 모르는 값). 아이디·비밀번호 로그인이 필요하면 비밀번호 찾기로 정한다.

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
| `/auth/google` | POST | Google 로그인 (인가 코드) → 가입한 이메일이면 `access_token`, 처음이면 `signup_token` | |
| `/auth/google/signup` | POST | Google 가입 마무리 (`signup_token` + 아이디·국가·나이대·동의) | |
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
| `/users/me` | DELETE | 회원 탈퇴 (비밀번호 필요, 노트·후기·후기 사진·쇼핑 루트도 삭제) | ✅ |
| `/products` | GET | 제품 목록 (검색·필터·정렬, 피하고 싶은 성분 제외) | 선택 |
| `/products/{id}` | GET | 제품 상세 (성분별 기능·자극·진정 표시) | 선택 |
| `/products/{id}/reviews` | GET | 제품 후기 목록 (필터 + 평점 요약) | 선택 |
| `/products/{id}/reviews` | POST | 후기 작성 (로그인한 누구나, 사진 5장까지) | ✅ |
| `/reviews/{id}` | PATCH | 내 후기 수정 | ✅ |
| `/reviews/{id}` | DELETE | 내 후기 삭제 (사진도 삭제) | ✅ |
| `/review-photos` | POST | 후기 사진 1장 올리기 (JPG·PNG·WEBP, 10MB) | ✅ |
| `/review-photos/{id}` | GET | 후기 사진 보기 | - |
| `/review-photos/{id}` | DELETE | 아직 후기에 안 붙인 내 사진 지우기 | ✅ |
| `/users/me/notes` | GET | 내 노트 목록 (`status`로 거르기, `lang`) | ✅ |
| `/users/me/notes/{product_id}` | PUT | 노트에 저장·상태/메모 변경 | ✅ |
| `/users/me/notes/{product_id}` | DELETE | 노트에서 삭제 | ✅ |
| `/users/me/reviews` | GET | 내가 쓴 후기 목록 | ✅ |
| `/stores` | GET | 매장 목록 (상권·종류·취급 제품·영업 중·현재 위치 반경) | 선택 |
| `/stores/{id}` | GET | 매장 상세 (요일별 영업시간, 취급 제품 수, 내 노트 제품 중 취급 제품) | 선택 |
| `/products/{id}/stores` | GET | 이 제품의 취급 매장 목록 | 선택 |
| `/products/{id}/links` | GET | 판매처 상품 페이지 링크 (판매처에서 재고 확인) | 선택 |
| `/links/click` | POST | 외부 링크 클릭 기록 (집계용) → 204 | 선택 |
| `/routes` | POST | 쇼핑 루트 만들기 (매장 조합·순서 계산 + 실제 도보 확인 + 저장) → 201 | ✅ |
| `/routes` | GET | 내 루트 목록 (최신순, 최대 10개) | ✅ |
| `/routes/{id}` | GET | 내 루트 상세 | ✅ |
| `/routes/{id}/refresh` | POST | 출발 전 새로고침 (지금 위치·시각으로 영업 여부·도보 시간 다시 확인) | ✅ |
| `/routes/{id}` | DELETE | 내 루트 삭제 | ✅ |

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
  "country": "tw",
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
  "user": { "id": 1, "username": "routy01", "email": "a@b.com", "country": "tw", "language": "ja", "...": "..." }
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
- 이름(`name`)은 `lang` → 영어 → 한국어 순으로 있는 것을 보여준다. `lang`을 안 보내면 로그인한 사용자의 언어, 비로그인은 영어. 간체·번체끼리는 섞지 않는다.
- `q`: 브랜드·제품 이름(모든 언어)에 그 글자가 들어간 제품. `%`, `_`도 글자 그대로 찾는다
- `skin_type`: 브랜드 권장 피부타입이 그 값인 제품 + 권장 피부타입이 없는 제품
- 피하고 싶은 성분: 로그인했으면 내 `avoided_ingredients`가 자동 적용된다 (`use_my_profile=false`로 끌 수 있음). `avoid=fragrance&avoid=시카`처럼 더 보낼 수도 있다 (최대 20개)
  - 기본(`exclude_avoided=true`): 해당 성분이 든 제품과 **전성분 미확인 제품**을 목록에서 뺀다
  - `exclude_avoided=false`: 빼지 않고 `contains_avoided`에 걸린 성분을 넣어 준다 (경고 표시용)
  - 버튼 코드(`fragrance` 등)는 성분사전의 `avoid_code`로, 직접 입력한 성분은 **이름이 정확히 같은 성분**(다른 표기 포함)으로 찾는다. 글자 포함 검색이 아니라서 '에탄올'을 피해도 '페녹시에탄올'은 걸리지 않는다
- `sort`: `recommended`(기본) / `rating` / `reviews` / `price_asc` / `price_desc` / `newest`
  - `recommended`: 민감도가 `SOMETIMES`·`OFTEN`이면 자극 점수가 낮고 진정 성분이 많은 제품이 위로 온다. 그다음 후기 많은 순, 평점 순
- 각 제품의 `rating_average`, `review_count`, `store_count`, `ingredients_verified`도 같이 온다
  - `store_count`: 이 제품을 **취급하는** 매장 수 (운영 중인 매장만). 재고가 아니므로 화면에는 "취급 매장 N곳"으로 쓰고 '품절'·'재고' 표현은 쓰지 않는다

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
- 목록: `GET /users/me/notes?status=PURCHASED&lang=ja` → 최근 수정 순. 각 항목에 `has_review`(후기 작성 여부)
  - 제품 이름(`product_name`)은 다른 화면처럼 `lang` → 계정 언어 → 영어 순. 저장·변경(`PUT`)에도 `lang`을 붙일 수 있다
- 삭제: `DELETE /users/me/notes/P0001` (이미 쓴 후기는 남는다)

### 후기

- 사진 올리기 (후기 작성 전에 1장씩): `POST /review-photos` (`multipart/form-data`, 칸 이름 `file`) → 201 `{ "id": "32자", "url": "/review-photos/32자", "width": 1536, "height": 2048 }`
  - JPG·PNG·WEBP만, 1장 10MB까지. 이미지가 아니면 `PHOTO_INVALID`(415), 크면 `PHOTO_TOO_LARGE`(413)
  - 서버가 다시 그려서 저장한다: 위치(GPS)·기기 정보(EXIF) 삭제, 사진 방향 바로잡기, 긴 변 2048px로 줄이기
  - 후기에 붙이지 않은 사진은 사용자당 10장까지, 올린 지 24시간이 지나면 자동 삭제. `DELETE /review-photos/{id}`로 직접 지울 수도 있다
  - 사진 주소(`url`)는 서버 주소 뒤에 붙여 `<img src>`로 쓴다. 로그인 없이 볼 수 있다
- 작성: `POST /products/P0001/reviews` `{ "rating": 5, "content": "20~1000자", "photo_ids": ["32자", ...] }` → 201
  - 로그인한 사람은 누구나 쓸 수 있다 (노트·구매 조건 없음). 사진은 최대 5장, 보낸 순서대로 보인다
  - 내가 올렸고 아직 다른 후기에 안 붙은 사진만 붙일 수 있다. 아니면 `PHOTO_NOT_FOUND`(404)
  - 제품당 1개. 이미 있으면 `REVIEW_ALREADY_EXISTS`(409) → 기존 후기 수정으로 안내
  - 작성 당시의 언어·국가/지역·나이대·피부타입이 같이 저장된다 (필터용)
  - `verified`: 작성자가 지금 노트에서 이 제품을 `PURCHASED`·`USING`·`FINISHED`로 표시했으면 `true` → "구매함" 배지. 영수증 인증이 아니라 본인 표시라서 화면에 "구매 인증"이라고 쓰면 안 된다
  - `photos`: `[{ id, url, width, height }]`
  - 작성자 이름(`author`)은 아이디 앞쪽 절반(내림, 최대 4자) + `***` (`qwer` → `qw***`, `routy01` → `rou***`). 아이디 전체는 공개하지 않는다
- 목록: `GET /products/P0001/reviews?language=ja&country=jp&skin_type=DRY&age_group=20s&rating=5&sort=newest`
  - 필터는 모두 선택. 기본은 전체 후기
  - `sort`: `newest`(기본) / `rating_high` / `rating_low`
  - `summary`는 **필터를 적용한 후기들**의 평균·개수·점수별 분포 → "나와 비슷한 피부타입의 평균 평점" 표시에 쓴다
  - 내가 쓴 후기는 `is_mine: true`
- 수정: `PATCH /reviews/12` `{ "rating": 4 }` (보낸 항목만 바뀜) / 삭제: `DELETE /reviews/12`(사진 파일도 삭제). 남의 후기는 `REVIEW_NOT_FOUND`
  - 사진을 바꾸려면 `photo_ids`에 남길 사진과 새 사진을 원하는 순서로 모두 보낸다. 목록에서 빠진 사진은 삭제된다. `photo_ids`를 안 보내면 사진은 그대로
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

- 비밀번호가 맞으면 회원 정보·인증 기록·노트·후기·쇼핑 루트(하루 사용 횟수 포함)가 **즉시, 완전히 삭제**된다. 되돌릴 수 없으니 화면에서 한 번 더 확인을 받는다.
- 탈퇴 후 기존 토큰은 `INVALID_TOKEN`이 되고, 같은 아이디·이메일로 다시 가입할 수 있다.
- 비밀번호가 틀리면 `WRONG_CURRENT_PASSWORD`가 온다.

비밀번호 변경과 회원 탈퇴에서 현재 비밀번호를 **합쳐서 5번 틀리면 15분 동안** 두 기능 모두 막힌다 (`TOO_MANY_PASSWORD_ATTEMPTS`). 로그인 토큰을 도둑맞았을 때 비밀번호를 계속 맞혀보는 것을 막기 위해서다.

### 쇼핑 루트

고른 제품(최대 10개)을 살 매장(최대 5곳)과 걸어서 도는 순서를 만든다. 로그인 필요 (루트를 저장하기 때문). 도착지(숙소 복귀)는 받지 않고 마지막 매장에서 끝난다.

**만들기** `POST /routes?lang=ja`

```json
{
  "lat": 37.5636, "lng": 126.9850,
  "products": [
    { "product_id": "P0001", "priority": "MUST" },
    { "product_id": "P0004", "priority": "NICE" }
  ],
  "departure_at": "2026-11-03T11:00:00+09:00"
}
```

- `lat`·`lng`: 현재 위치. 계산에만 쓰고 **저장하지 않는다** (반올림한 좌표도)
- `products`: 1~10개, 같은 제품 두 번 불가. `priority`는 `MUST` 꼭 사기(기본값) / `NICE` 있으면 사기. 노트에 없는 제품도 된다 (루트를 만들어도 노트 상태는 바뀌지 않음)
- `departure_at`: 선택. 없으면 지금(서울 시간). 시간대를 안 붙이면 서울 시간으로 본다. 지금부터 72시간 안만 (10분 전까지는 '지금'으로 받아 줌)

서버가 하는 일 (4번까지는 길찾기 API 0건)

1. 입력 검사: 개수·중복·출발 시각(`VALIDATION_ERROR`), 없는 제품(`PRODUCT_NOT_FOUND` + `product_ids`). 여기서 걸리면 하루 횟수에 넣지 않는다
2. 하루 무료 횟수 1번 사용 (아래 표)
3. 제품마다 후보 매장 (취급 중 + 운영 중 + 직선 3km 안, 합쳐서 최대 12곳)
   - 바로 걸어가면 들어갈 수 있는 매장(아직 안 열었으면 30분 안에 여는 곳) 가까운 3곳 + 그날 나중에 여는 매장 가까운 3곳. 나중에 여는 매장은 다른 매장을 먼저 들러 30분 안에 들어갈 수 있을 때만 루트에 들어간다
   - 요청 제품을 2개 이상 파는 매장은 제품별로 4번째 이하로 가까워도 후보에 넣는다 (한 곳에서 여러 개를 사면 머무는 시간이 준다)
   - 바로 들어갈 수 있는 매장이 없는 꼭 사기 제품은, 어떤 순서로도 30분 안에 못 들어가면 `NOT_OPEN_YET`(`opens_at`)으로 안내한다. 있으면 사기 제품은 빼고 짜고 `skipped_products`에 `NOT_OPEN_YET`
   - 있으면 사기 제품만 고른 요청이 순서가 안 나오면, `ROUTE_NO_OPEN_ORDER` 대신 `ROUTE_PRODUCTS_UNAVAILABLE`로 있으면 사기 제품 **전부**를 이유와 함께 안내한다 (아직 안 연 제품은 `NOT_OPEN_YET` + `opens_at`, 이미 걸러진 제품은 `NO_STORE`·`CLOSED` 등 원래 이유)
   - 후보가 없는 제품의 이유: `NO_STORE` 취급 매장 없음 / `TOO_FAR` 3km 밖에만 있음 / `NOT_OPEN_YET` 아직 안 열었고 30분 넘게 기다려야 함, 그날 나중에 엶(`opens_at`) / `CLOSED` 휴무일이거나 그날 이미 마감
   - **꼭 사기 제품**이 하나라도 걸리면 루트를 짜지 않고 `ROUTE_PRODUCTS_UNAVAILABLE`. 있으면 사기 제품만 걸리면 빼고 짠다(`skipped_products`)
4. 후보 중 최대 5곳 조합 × 방문 순서를 모두 따진다 (추정 도보 = 직선 × 1.3, 시속 4km, 매장마다 20분 머묾)
   - 도착 = 앞 매장 출발 + 도보 / 입장 = 도착 시각(영업 중이면) 또는 **30분 안의 오픈 시각** (그 안에 안 열면 그 순서는 불가) / 출발 = 입장 + 20분 (마감 전이어야 함)
   - 기다린 시간도 총 소요 시간에 들어가서, 먼저 연 매장을 먼저 도는 순서가 저절로 골라진다
   - 고르는 순서: 있으면 사기 제품을 많이 사는 것 → 총 소요 시간이 짧은 것 → 매장 수가 적은 것 → 매장 번호 순 (같은 입력이면 항상 같은 루트)
   - 각 제품은 루트에서 그 제품을 파는 첫 매장에 배정. 매장 수 제한으로 못 넣은 있으면 사기 제품은 `NOT_IN_ROUTE`. 아직 안 연 제품은 루트 마지막 매장 다음에 가도 30분 넘게 일찍 도착하면 `NOT_IN_ROUTE` 대신 `NOT_OPEN_YET`(`opens_at`)
5. 정해진 순서만 실제 도보 경로로 확인한다 (`confirm_route`, 루트 몫 사용량). 못 구한 구간은 추정값(`source: "estimate"`). 실제 시간이 더 걸려 영업시간에 걸리면 순서는 그대로 두고 `CLOSES_SOON`(또는 30분 넘게 일찍 도착하면 `NOT_OPEN_YET`) 경고
6. 저장. 사용자당 최근 **10개**만 남고, 11번째를 만들면 가장 오래된 것이 지워진다

**응답** (만들기 201, 상세·새로고침 200, 모양은 같음)

```json
{
  "id": 7, "created_at": "...", "departure_at": "2026-11-03T09:45:00+09:00",
  "recommended_departure_at": "2026-11-03T09:53:00+09:00",
  "notice": "STOCK_NOT_GUARANTEED",
  "total_minutes": 52, "total_walk_minutes": 12, "total_walk_m": 820,
  "stops": [
    {
      "order": 1,
      "store": { "id": "S0001", "name": "明洞H&B", "address": "...", "phone_international": "+82-2-000-0001", "links": [], "is_stale": false, "...": "매장 목록 한 줄과 같은 형식" },
      "arrive_at": "2026-11-03T09:52:00+09:00", "enter_at": "2026-11-03T10:00:00+09:00", "wait_minutes": 8,
      "leave_at": "2026-11-03T10:20:00+09:00",
      "open_until": "22:00",
      "products": [{ "product_id": "P0001", "name": "シカトナー", "brand": "...", "priority": "MUST", "carry_verified_at": "2026-10-29", "carry_is_stale": false }]
    }
  ],
  "legs": [
    { "from": "origin", "to": "S0001", "walk_m": 410, "walk_minutes": 4, "source": "walking", "confirmed_at": "...",
      "path": [[37.56502, 126.98446], [37.56431, 126.98471], [37.5636, 126.985]] },
    { "from": "S0001", "to": "S0002", "walk_m": 410, "walk_minutes": 6, "source": "estimate", "confirmed_at": null, "path": null }
  ],
  "path_provider": "TMAP",
  "skipped_products": [{ "product_id": "P0004", "name": "...", "priority": "NICE", "reason": "NO_STORE", "opens_at": null }],
  "warnings": [{ "code": "CLOSES_SOON", "store_id": "S0002", "product_id": null, "open_until": "22:00", "opens_at": null }]
}
```

- `notice`가 `STOCK_NOT_GUARANTEED`이면 "매장 취급 정보이며 재고를 보장하지 않습니다"를 띄운다. 재고가 있다고 단정하는 말은 쓰지 않는다
- `stops[].store`의 `is_open_now`·`open_until`은 **지금** 기준, `stops[].open_until`은 **들어가는 시각** 기준 마감
- `wait_minutes`가 0보다 크면 "10:00 오픈까지 8분 대기"처럼 보여준다 (`enter_at`이 오픈 시각, 최대 30분)
- `recommended_departure_at`: 첫 매장 앞에서 기다리지 않게 늦춰 나가도 되는 시각 (첫 매장 대기가 없으면 `departure_at`과 같음). "10:00 오픈에 맞추려면 9:52에 출발하세요"
- `legs[].source`: `walking`이면 "도보 ○분", `estimate`이면 "약 ○분"
- 지도에 걷는 길 그리기
  - `legs[].path`: 실제 도보 경로 `[[위도, 경도], ...]` (from → to 방향, 소수점 5자리, 구간당 최대 300점). 지도 SDK에 그대로 선(polyline)으로 넘긴다. TMAP 지도·네이버 지도 JS 모두 위도를 먼저 받는다
  - `path`가 `null`인 구간은 **두 지점 좌표를 잇는 점선**으로 그린다. 매장 좌표는 `stops[].store`에 있다. 현재 위치 → 첫 매장 구간은 기기의 현재 위치에서 첫 매장까지
  - `null`인 경우: 추정값(`source: estimate`), TMAP 값이 23시간 지남, TMAP이 선을 주지 않음, **현재 위치 → 첫 매장 구간을 다시 열었을 때**(`GET /routes/{id}`). 첫 구간 경로는 사용자 위치가 담겨 저장하지 않으므로 루트를 만든 응답과 새로고침 응답에만 온다. 다시 열었을 때 첫 구간을 실선으로 보려면 새로고침을 누른다. 매장 목록에서 먼저 구한 "현재 위치 → 매장" 값을 다시 쓴 경우에도 첫 구간은 `null`이다 (목록 캐시는 경로를 두지 않음)
  - `path_provider`: 경로가 하나라도 있으면 `"TMAP"`, 없으면 `null`. 지도에 출처를 표기할 때 쓴다
  - 경로를 받아도 TMAP 호출 수는 늘지 않는다 (같은 응답에서 좌표를 더 꺼낼 뿐)
- `warnings[].code`
  - `CLOSES_SOON`: 도착했을 때 닫혀 있거나 20분 안에 닫음 (`open_until`이 null이면 그때 닫혀 있음)
  - `NOT_OPEN_YET`: 실제 도보가 짧아 오픈보다 30분 넘게 일찍 도착함 (`opens_at`). 시간표(`enter_at`·`leave_at`과 다음 매장들)는 오픈 시각 기준으로 이어진다
  - `STALE_INFO`: 매장 정보(`product_id` 없음) 또는 취급 정보(`product_id` 있음)를 확인한 지 90일 넘음
  - `STORE_CLOSED_PERMANENTLY`: 매장이 폐점함 / `NO_LONGER_CARRIED`: 그 매장이 그 제품 취급을 중단함 → 새로 루트를 만들도록 안내

**목록** `GET /routes` → `[{ "id", "created_at", "departure_at", "stores": [{ "id", "name" }], "product_count", "total_minutes" }]`

**출발 전 새로고침** `POST /routes/{id}/refresh` `{ "lat": 37.56, "lng": 126.98 }`

- 출발 시각을 지금으로 다시 잡고, 현재 위치 → 첫 매장 구간과 기간이 지난 구간만 실제 도보로 다시 확인한다. 매장↔매장 구간은 DB 캐시가 살아 있으면 0건이라 보통 1건
- 순서·제품 배정은 바꾸지 않는다. 바꾸려면 `POST /routes`로 새로 만든다

**삭제** `DELETE /routes/{id}` → `{ "message": ... }`. 남의 루트는 조회·새로고침·삭제 모두 `ROUTE_NOT_FOUND`

**에러별 화면 처리**

| code | 화면 |
|---|---|
| `ROUTE_PRODUCTS_UNAVAILABLE` | `products[]`(`product_id`, `name`, `reason`)를 보여주고 "이 제품을 빼고 다시 찾아주세요". `reason`: `NO_STORE` 파는 매장 없음 / `TOO_FAR` 3km 안에 없음 / `NOT_OPEN_YET` 아직 안 엶 → `opens_at`(예: 10:00) 이후로 출발 시각을 바꿔 보라고 안내하고 출발 시각 선택 화면으로 보냄 / `CLOSED` 휴무일이거나 오늘 영업이 끝남 |
| `ROUTE_TOO_MANY_STORES` | 꼭 사기 제품을 5곳 안에서 다 살 수 없음. `required_stores`(필요한 최소 매장 수, 계산 못 하면 null), `max_stores`(5), `products[]`(5곳으로 가장 많이 사도 남는 꼭 사기 제품) → 일부를 '있으면 사기'로 바꾸거나 빼도록 안내 |
| `ROUTE_NO_OPEN_ORDER` | 영업시간 안에 다 도는 순서가 없음 → 출발 시각을 앞당기거나 제품을 줄이도록 안내 |
| `ROUTE_DAILY_LIMIT_REACHED` | 오늘 무료 횟수를 다 씀. `kind`(`create`/`refresh`), `limit`, `resets_at`(다음 날 00:00 서울 시간). 나중에 "추가 횟수 구매" 화면을 붙일 자리 |

### 쇼핑 루트 저장 규칙 (TMAP 약관)

TMAP 약관: API로 얻은 데이터는 저장 후 24시간 넘게 쓰지 않는다.

- 테이블 `routes`: 매장 순서, 제품 배정, 빠진 제품, 구간별 추정값(`est_m`, `est_minutes`)과 TMAP 값(`walk_m`, `walk_minutes`, `walk_path`, `confirmed_at`). **현재 위치 좌표는 저장하지 않는다** (반올림한 좌표도). 그래서 현재 위치 → 첫 매장 구간의 `walk_path`는 항상 null이다 (경로의 첫 점이 사실상 사용자 위치)
- `confirmed_at`은 그 값을 **받은 시각**이다 (캐시에서 꺼냈으면 캐시에 넣은 시각, 새로 불렀으면 그때). TMAP 값은 `confirmed_at`부터 **23시간**이 지나면 쓰지 않고 응답에서 추정값(`estimate`)으로 보여준다. 서버가 켜질 때와 루트 조회·생성·새로고침 때 DB에서도 그 값을 null로 지운다. 루트 자체(순서·배정·추정값)는 우리 데이터라 기간 제한이 없다
- 도보 경로 캐시 (`app/route_walks.py`)
  - 현재 위치 → 첫 매장: 반올림 좌표로 서버 메모리에 20분
  - 매장↔매장: 사용자와 상관없는 값이라 DB(`store_walks`)에 23시간 두고 다른 사용자도 같이 쓴다. 매장 좌표가 바뀌면 다시 부른다
  - `store_walks.path`: 경로 좌표. 매장 한 쌍에 한 줄(id 작은 쪽 → 큰 쪽)이라 반대 방향으로 쓸 때는 좌표를 뒤집어 준다. TMAP이 선을 안 줬으면 `[]`(다시 부르지 않음), 이 칸이 생기기 전 줄은 NULL이라 다시 부른다. 예전 `routy.db`에는 서버가 켜질 때 칸이 추가된다 (`NEW_COLUMNS`, SQLite 전용. PostgreSQL로 옮기면 따로 추가해야 함)
  - 그래서 루트 1번에 드는 호출은 캐시가 비었을 때 최대 5건, 캐시가 차면 1~2건. 새로고침은 보통 1건
  - 호출 수는 루트 몫(300)에서 떼고, 다 쓰면 목록 몫을 빌린다

## 정해진 값

| 항목 | 값 |
|---|---|
| `country` | **국가/지역 (필수)**. 화면 라벨은 "국가/지역 (Country/Region)". `jp` 일본, `kr` 한국, `cn` 중국, `tw` 대만, `us` 미국, `other` 기타 (프론트엔드와 같은 소문자 코드, 홍콩 등은 `other`). 언어와 별개라서 대만 + 일본어처럼 따로 고를 수 있다. 내 정보 수정(`PATCH /users/me`)으로 바꿀 수 있고 비울 수는 없다 |
| `language` | 화면·메일 언어 (안 보내면 `en`): `ko` 한국어, `en` English, `ja` 日本語, `zh-CN` 简体中文 (프론트엔드와 같은 4개 언어) |
| `lang` | 메일 보내는 API에서 쓰는 메일 언어. 값은 `language`와 같음 (기본값 `en`) |
| `age_group` | `teens`, `20s`, `30s`, `40s`, `50plus` |
| `skin_type` | `DRY` 건성, `OILY` 지성, `COMBINATION` 복합성, `NORMAL` 중성 |
| `sensitivity` | 피부 민감도. "새 화장품을 쓰면 따갑거나 붉어지나요?" → `NONE` 거의 없음(기본값), `SOMETIMES` 가끔, `OFTEN` 자주. 추천 순위 조정에 쓴다 |
| `store_type` | 매장 종류: `hnb` H&B 스토어, `brand` 브랜드 단독 매장, `duty_free` 면세점, `other` 기타 |
| `area` | 상권: `myeongdong` 명동, `hongdae` 홍대, `seongsu` 성수, `gangnam` 강남역, `sinsa` 신사·가로수길, `itaewon` 이태원, `dongdaemun` 동대문, `insadong` 인사동, `jamsil` 잠실, `yeouido` 여의도, `other` 기타 |
| `seller` | 판매처: `oliveyoung` 올리브영 온라인몰, `brand_official` 브랜드 공식몰, `other` 기타 |
| `avoided_ingredients` 추천값 | 피하고 싶은 성분. 추천에서 제외한다. `fragrance` 향료, `essentialOil` 에센셜 오일, `paraben` 파라벤류, `ethanol` 에탄올, `silicone` 실리콘 |

`avoided_ingredients`에는 "기타"로 직접 입력한 글자도 넣을 수 있다 (항목당 30자, 최대 20개).

## 입력 규칙

- 주소의 번호(`/reviews/{id}`, `/routes/{id}`)는 1 이상 DB 정수 범위 안, 페이지 번호(`page`)는 1~10,000. 벗어나면 `VALIDATION_ERROR`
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
| 후기 사진 올리기 | 10분에 30장 |
| 외부 링크 클릭 기록 | 1분에 60번 |
| 도보 계산 (좌표를 넣은 매장 목록, 같은 자리 다시 찾기는 세지 않음) | 비로그인: IP당 10분에 30번, 하루 200번 / 로그인: 계정당 하루 100번 |

| 쇼핑 루트 만들기 (`POST /routes`) | 계정당 하루(서울 날짜) 무료 10번 |
| 쇼핑 루트 새로고침 (`POST /routes/{id}/refresh`) | 계정당 하루(서울 날짜) 무료 20번 |

넘으면 `RATE_LIMITED`(429)와 함께 `retry_after`(초)가 온다. 단, 도보 계산은 에러 없이 직선거리만 준다. 숫자는 `app/config.py`에서 바꾼다.

쇼핑 루트 횟수는 예외다: 넘으면 `ROUTE_DAILY_LIMIT_REACHED`(429, `kind`·`limit`·`resets_at`)가 오고, 횟수는 **DB**(`route_daily_usage`)에 세서 서버를 다시 켜도 남는다. 살 수 없는 제품 때문에 실패한 요청도 센다(같은 실패 반복 방지). 입력값 오류(`VALIDATION_ERROR`)와 없는 제품(`PRODUCT_NOT_FOUND`)은 세지 않는다. 서버 오류(`INTERNAL_ERROR`)가 나면 쓴 1번을 되돌린다. 유료 추가 횟수는 `app/route_quota.py`의 `take_route_quota`·`refund_route_quota`에 붙이면 된다.

그 밖의 제한은 서버 메모리에 기록되기 때문에 서버를 다시 켜면 초기화된다. 지금처럼 서버를 하나만 띄울 때만 정확하게 동작한다. 나중에 Nginx 같은 프록시 뒤에서 서버를 돌리면 모든 요청이 프록시 IP로 보이므로, uvicorn을 `--proxy-headers --forwarded-allow-ips=<프록시 IP>` 옵션으로 실행해야 한다.

## 에러 응답

모든 에러는 아래 형식으로 온다. 화면에 보여줄 문구는 `code`를 보고 프론트에서 언어별로 정한다. `message`는 한국어 참고용이다.

```json
{ "code": "CODE_MISMATCH", "message": "인증 코드가 일치하지 않습니다 (남은 시도 3회)", "remaining_attempts": 3 }
```

| code | 상태 | 의미 | 추가 값 |
|---|---|---|---|
| `VALIDATION_ERROR` | 422 | 입력값 규칙 위반 (너무 긴 입력 포함) | `errors: [{field, reason}]` |
| `INTERNAL_ERROR` | 500 | 서버 버그 등 예상 못 한 오류. 화면은 "잠시 후 다시 시도" 안내, 서버 로그에서 원인 확인 | |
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
| `PRODUCT_NOT_FOUND` | 404 | 없는 제품 번호 | 쇼핑 루트에서는 `product_ids` (없는 제품 목록) |
| `NOTE_NOT_FOUND` | 404 | 노트에 없는 제품을 삭제하려 함 | |
| `REVIEW_NOT_FOUND` | 404 | 없는 후기이거나 남의 후기를 수정·삭제하려 함 | |
| `REVIEW_ALREADY_EXISTS` | 409 | 이 제품에 이미 후기를 씀 → 수정으로 안내 | |
| `PHOTO_NOT_FOUND` | 404 | 없는 사진, 남의 사진, 이미 다른 후기에 붙은 사진 | |
| `PHOTO_TOO_LARGE` | 413 | 사진 1장이 10MB를 넘음 | |
| `PHOTO_INVALID` | 415 | JPG·PNG·WEBP 이미지가 아님 | |
| `TOO_MANY_PHOTOS` | 400 | 후기에 붙이지 않은 사진이 너무 많음 | |
| `STORE_NOT_FOUND` | 404 | 없는 매장 번호 | |
| `LINK_NOT_FOUND` | 404 | 클릭 기록: 매장에 그 링크(매장 페이지·지도·전화)가 없거나 없는 판매처 링크 | |
| `ROUTE_NOT_FOUND` | 404 | 없는 루트 또는 남의 루트 | |
| `ROUTE_PRODUCTS_UNAVAILABLE` | 422 | 살 수 없는 제품이 있음 (꼭 사기 제품, 또는 있으면 사기만 골랐는데 전부) | `products: [{product_id, name, reason, opens_at?}]` (`opens_at`은 `NOT_OPEN_YET`일 때만) |
| `ROUTE_TOO_MANY_STORES` | 422 | 꼭 사기 제품을 5곳 안에서 다 살 수 없음 | `required_stores`, `max_stores`, `products: [{product_id, name}]` |
| `ROUTE_NO_OPEN_ORDER` | 422 | 영업시간 안에 다 도는 순서가 없음 | |
| `ROUTE_DAILY_LIMIT_REACHED` | 429 | 하루 무료 횟수(만들기 10번·새로고침 20번)를 다 씀 | `kind`, `limit`, `resets_at` |
