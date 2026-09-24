# Routy Web

내 피부에 맞는 화장품을 **가장 빠른 동선으로** 살 수 있게 돕는 웹서비스의 프론트엔드입니다.
AI 챗봇 추천 · 근처 매장 재고 · 최단 쇼핑 루트가 핵심 기능이고, 한국을 방문한 외국인 관광객이 주 사용자라 가입 단계에서 피부 타입과 알레르기 성분을 받고 4개 언어를 지원합니다.

- **데모 로그인: 아이디 `qwer` / 비밀번호 `12345`**
- 최종 확인(2026-09-24): `npm test` 47개 · `npm run build` 31개 페이지 · `npm run lint` 경고 없음
- 저장소 구성: `prompt/` (단계별 원본 명세 8개) + `routy-web/` (Next.js 앱)

---

## 목차

1. [clone 한 뒤 처음 할 일](#1-clone-한-뒤-처음-할-일)
2. [지금까지 만든 것](#2-지금까지-만든-것)
3. [화면과 주소](#3-화면과-주소)
4. [API](#4-api)
5. [상태 관리](#5-상태-관리)
6. [디자인 시스템](#6-디자인-시스템)
7. [문구(i18n)](#7-문구i18n)
8. [테스트](#8-테스트)
9. [폴더 구조](#9-폴더-구조)
10. [작업할 때 지키는 규칙](#10-작업할-때-지키는-규칙)
11. [자주 걸리는 함정](#11-자주-걸리는-함정)
12. [의도적으로 이렇게 한 것들](#12-의도적으로-이렇게-한-것들)
13. [다음에 할 일](#13-다음에-할-일)

---

## 1. clone 한 뒤 처음 할 일

```
git clone https://github.com/realyoon/Routy_website.git
cd Routy_website/routy-web
npm install
npm run dev
```

<http://localhost:3000> → 언어에 맞는 로그인 화면으로 갑니다. 아이디 `qwer` / 비밀번호 `12345` 로 들어가면 서비스 화면이 나옵니다.

- **Node.js 20 LTS 이상**이 필요합니다. (Node 24 / npm 11 에서 동작 확인)
- `node_modules/` 와 `.next/` 는 저장소에 없습니다. `npm install` 이 다시 만듭니다.
- 설치 후 `npm test` (47개 통과) 로 환경부터 확인하세요.

| 명령 | 하는 일 |
| --- | --- |
| `npm run dev` | 개발 서버 (http://localhost:3000) |
| `npm run build` | 프로덕션 빌드 · 타입 오류 확인 겸용 |
| `npm start` | 빌드 결과 실행 |
| `npm test` | vitest 단위 테스트 47개 (약 0.2초) |
| `npm run lint` | ESLint |

### 환경 변수

`.env.local` 은 **없어도 됩니다.** 같은 와이파이의 휴대폰으로 개발 서버를 열 때만 필요합니다.

```
cp .env.example .env.local      # PowerShell: copy .env.example .env.local
```

`DEV_LAN_ORIGIN` 에 자기 PC 의 LAN IP(`ipconfig` 의 IPv4 주소)를 적습니다. 비우면 `allowedDevOrigins` 설정 자체가 붙지 않습니다.

### 키를 다룰 때의 규칙

현재 API 키·외부 서비스 토큰은 **하나도 없습니다.** 나중에 붙일 때 아래를 지키세요. `.env.local` 이 커밋되지 않는 것과 노출되지 않는 것은 다릅니다.

1. **`NEXT_PUBLIC_` 접두사를 키에 붙이지 않습니다.** 붙이면 빌드할 때 값이 브라우저 JS 에 그대로 박혀 방문자가 전부 볼 수 있습니다.
2. **키는 서버 코드에서만 읽습니다.** route handler · server component · server action 에서만 읽으세요.
3. **`.env.example` 에는 진짜 값을 쓰지 않습니다.** 이 파일은 저장소에 올라갑니다.
4. **실수로 커밋한 키는 폐기하고 재발급합니다.** 커밋을 되돌려도 git 기록에 남습니다.

### 안 돌아갈 때

[`docs/환경-체크리스트.txt`](docs/환경-체크리스트.txt) 에 Node 버전, 포트 충돌, 폰트 CDN, 한글 깨짐, "정상인데 버그처럼 보이는 것들"까지 정리해 두었습니다.

---

## 2. 지금까지 만든 것

프로젝트는 **명세 md 를 하나씩 주고 그대로 구현하는 방식**으로 진행했습니다. 모든 명세는 [`../prompt/`](../prompt) 에 있고, 같은 결과를 다시 만들거나 규칙을 확인할 때 그 파일들이 기준입니다.

### 인증 화면 (prompt/routy-\*.md)

| 단계 | 파일 | 한 일 |
| --- | --- | --- |
| 1 | `routy-1-setup.md` | Next.js 생성, 디자인 토큰, 공통 UI 컴포넌트 9개 |
| 2 | `routy-2-screens.md` | 로그인·회원가입 화면 조립, 온보딩 진입 영역과 상호 배타 dim |
| 3 | `routy-3-inputs.md` | 진짜 input/select, zustand 스토어, zod 검증, vitest |
| 4 | `routy-4-i18n.md` | next-intl 경로 라우팅, `/welcome`, 반응형·접근성 정리 |

### 서비스 화면 (prompt/app-\*.md)

| 단계 | 파일 | 한 일 |
| --- | --- | --- |
| 1 | `app-1-layout.md` | 메인·후기·후기작성 3개 화면의 배치와 구조 |
| 2 | `app-2-style.md` | 색 토큰화, hover-fade 통일, 프로토타입 스타일 적용 |
| 3 | `app-3-frontend.md` | 국가 필터·별점·사진 첨부 등 클라이언트 인터랙션 |
| 4 | `app-4-backend.md` | 후기·프로필·업로드 API 연동, 로딩·에러·재시도 |

### 그 외 대화에서 정한 것

- **로그인을 이메일에서 아이디 방식으로 바꿨습니다.** 데모 계정 `qwer` / `12345` 로 서비스 화면까지 들어갈 수 있게 하기 위해서입니다. (회원가입은 그대로 이메일)
- **서비스 화면은 전체 화면**입니다. 처음엔 프로토타입대로 800px 카드로 만들었다가 "너무 작다"는 피드백을 받고 전체 화면으로 바꾸고 타이포를 약 1.2배 키웠습니다. 그 뒤 한 번 더 1px 씩 올렸습니다.
- **`My Page` 버튼은 헤더 우측**(언어 표시와 프로필 아이콘 사이)에 있습니다.
- **`저장한 지도`·`지도` 버튼은 폭 150px 고정**입니다. 아이콘은 왼쪽에 두고 글자만 가운데로 모아 두 버튼의 글자가 같은 선에 놓이게 했습니다.
- **국기 이모지는 넣지 않습니다.** Windows 에서 국기로 렌더되지 않고 `JP` 같은 글자 두 개로 보이기 때문입니다.
- **본문 폰트는 Pretendard 고정**입니다. Poppins 는 `Routy` 워드마크에만 씁니다.

---

## 3. 화면과 주소

경로는 `/{locale}/...` 형태이고 `locale` 은 `en` · `ja` · `zh-CN` · `ko` 입니다.

| 주소 | 화면 |
| --- | --- |
| `/` | middleware 가 언어를 정해 `/{locale}` 로 보냄 |
| `/{locale}` | `/{locale}/login` 으로 리다이렉트 |
| `/{locale}/login` | 로그인 (아이디 · 비밀번호 · 소셜 3개 · 언어 칩) |
| `/{locale}/signup` | 회원가입 + 피부타입·알레르기 온보딩 |
| `/{locale}/welcome` | 회원가입 제출 값 확인용 임시 화면 |
| `/{locale}/app` | **메인** — 인기 순위 + 챗봇 |
| `/{locale}/app/reviews` | **후기** 목록 + 챗봇 |
| `/{locale}/app/reviews/new` | **후기 작성** 폼 |

### 로그인

- 아이디·비밀번호를 `src/lib/auth/demoAccount.ts` 의 값과 비교합니다. **진짜 인증이 아닙니다.** 클라이언트 비교라 빌드 결과에 계정이 그대로 들어갑니다. 서버 인증이 붙으면 이 파일을 지우세요.
- 맞으면 `/{locale}/app` 으로, 틀리면 비밀번호 칸 아래에 안내가 나옵니다.
- 아이디는 이메일 형식을 요구하지 않습니다. 비밀번호도 로그인에서는 길이·구성을 따지지 않습니다(예전 비밀번호로 못 들어오면 안 되므로).

### 회원가입

- 온보딩 진입 영역이 핵심입니다. `작성하기` 와 `건너뛰기` 가 서로를 dim 처리하고, 기본 상태에서는 피부타입·알레르기 입력란이 보이지 않습니다.
- 제출하면 값을 `console.log` + `sessionStorage['routy.draftSignup']` 에 넣고 `/welcome` 으로 갑니다. 서버로 보내지 않습니다.

### 서비스 화면 3개

헤더(로고·`My Page`·언어·프로필)와 우측 챗봇 패널은 **3개 화면이 같은 컴포넌트를 재사용**합니다. 메인·후기는 좌 40% / 우 60%, 후기 작성은 세로 한 컬럼(760px)입니다.

| 동작함 | 아직 안 함 |
| --- | --- |
| 탭 전환 (스크롤도 상단으로 초기화) | 챗봇 응답 — 입력·전송 버튼은 비어 있음 |
| 국가 필터 — **서버 파라미터로 재조회** | 지도 · 저장한 지도 |
| 후기 개수·평균 별점 (API 응답 값) | 카테고리 필터 (선크림·토너·크림) |
| `더 보기` · 로딩 스켈레톤 · 실패 시 재시도 | 순위 전체 보기 · My Page · 프로필 |
| 후기 등록 (별점 필수, 본문 20자 이상) | 인기 순위 목록 (아직 mock) |
| 사진 업로드 (장당 10MB · 최대 5장 · 재시도) | |
| 작성자 정보 프로필 API 자동 연동 (비활성 유지) | |

챗봇과 지도는 **명세에서 범위 밖으로 지정**한 것이라 일부러 비워 둔 것입니다.

---

## 4. API

Next 의 route handler 로 붙어 있습니다. **인증은 없고 저장소는 서버 메모리**(`src/server/reviewStore.ts`)라 서버를 재시작하면 초기화됩니다.

| 메서드 | 경로 | 하는 일 |
| --- | --- | --- |
| `GET` | `/api/reviews?productId=&country=&offset=&limit=` | 후기 목록. `country` 를 주면 **서버에서** 거른다. 응답에 `items`·`total`·`averageScore`·`hasMore` |
| `POST` | `/api/reviews` | 후기 등록. 별점 1~5, 본문 20자 이상을 서버도 검사하고 어기면 `422` |
| `GET` | `/api/profile/me` | 로그인 사용자 프로필. 미등록이면 `{ profile: null }` |
| `POST` | `/api/uploads` | 이미지 업로드(multipart). 이미지가 아니면 `415`, 10MB 초과면 `413` |
| `GET` | `/api/uploads/{id}` | 업로드된 이미지 바이트 |

**화면은 `fetch` 를 직접 부르지 않습니다.** `src/lib/api/index.ts` 의 `reviewApi` · `profileApi` · `uploadApi` 만 씁니다. 실제 백엔드가 생기면 이 파일의 `BASE` 와 함수 안쪽만 바꾸면 화면 코드는 그대로입니다.

저장소를 DB 로 바꿀 때도 `src/server/reviewStore.ts` 의 함수 본문만 쿼리로 바꾸면 됩니다. route handler 와 화면은 건드릴 필요가 없습니다.

별점·본문 규칙은 `src/lib/app/reviewRules.ts` 한 곳에 있고 **화면과 서버가 같은 함수**를 씁니다. 화면에서 먼저 막고 서버도 한 번 더 막습니다.

---

## 5. 상태 관리

| 파일 | 무엇 |
| --- | --- |
| `src/stores/signupStore.ts` | 회원가입 온보딩 상태 머신 + dim 셀렉터 |
| `src/stores/authFormStore.ts` | 언어 전환 시 로그인·회원가입 입력값 보존 |
| 컴포넌트 `useState` | 국가 필터, 별점, 사진 목록, 로딩·에러 등 화면 안에서 끝나는 값 |

### 온보딩 상태 머신

```
onboardingMode : IDLE | WRITING | SKIPPED
skinType       : DRY | OILY | COMBINATION | NORMAL | null
isSensitive    : boolean
presetAvoided  : AllergenCode[]
customAvoided  : string[]
```

- `closeOnboarding()` 접기 — **고른 값이 남습니다**
- `skipOnboarding()` 건너뛰기 — **고른 값을 전부 비웁니다** (제출 시 빈 값으로 나가야 하므로)

**dim 은 전부 파생 값**입니다. 클릭 핸들러에서 클래스를 붙이지 않고 셀렉터 4개만 씁니다.

| 셀렉터 | 언제 흐려지는가 |
| --- | --- |
| `selectSkipDim` | `WRITING` 일 때 → 건너뛰기 |
| `selectWriteDim` | `SKIPPED` 일 때 → 작성하기 |
| `selectSkinTypeCardDim(type)` | 다른 타입을 이미 골랐을 때 |
| `selectSensitiveDim` | 피부타입을 골랐고 민감성은 안 눌렀을 때 |

### 언어 전환 시 입력값 보존

언어 칩을 누르면 `/en/signup` → `/ja/signup` 으로 라우트가 바뀌며 페이지가 다시 마운트되고 react-hook-form 내부 state 가 사라집니다. 그래서 키를 칠 때마다 값을 `authFormStore` 에 적어 두고 다시 그려질 때 `defaultValues` 로 되살립니다. 제출이 끝나면 비밀번호는 지웁니다.

---

## 6. 디자인 시스템

색은 전부 `tailwind.config.ts` 토큰입니다. **화면 코드에 hex 를 직접 쓰지 않습니다.**

### 인증 화면 (로그인·회원가입·welcome)

```
pink   700 #8F4F66 / 600 #C85D82 / 400 #E598B0 / 200 #F1DDE4 / 100 #F7E7EC / 50 #FBF2F5
ink    900 #1E2230 / 700 #5F5E5A / 500 #84808A / 400 #9A94A0
line #E7E2E5   lineSoft #EFEBEC   brandBlack #111111   danger #D64545
green  700 #0C4F3F / 600 #166B57 / 50 #E3F1EC
```

입력·버튼 48px, CTA 54px, 본문 15px. hover 는 `hover:bg-*` 를 씁니다.

### 서비스 화면 (메인·후기·후기작성)

```
brand  DEFAULT #D4537E / deep #4B1528 / soft #99506F / line #E7B9CB
blush  50 #FDF2F6 (패널 배경) / 100 #FBEAF0 (강조 카드·선택 칩)
mint   50 #E1F5EE / 600 #1D9E75 (재고 있음) / 700 #0F6E56
mist   DEFAULT #F7F4F5 / tint #FBF9FA      edge DEFAULT #EFEBEC / soft #F2EEEF
ghost #C9C4CC (placeholder)   starEmpty #E7DDE0
pastel blush / mint / sand / lilac
```

**인증 화면의 `pink`·`green` 과 값이 미묘하게 달라(`#C85D82` vs `#D4537E`) 덮어쓰지 않고 따로 뒀습니다.** 인증 화면은 `pink-*`, 서비스 화면은 `brand`/`blush`/`mint` 를 씁니다.

치수 — 명세는 800px 카드 기준이라 전체 화면에 맞춰 키운 값입니다.

| 항목 | 명세 | 현재 |
| --- | --- | --- |
| 보조 정보 | 9~11.5px | 12~13px |
| 본문 | 11.5~13px | 14~15px |
| 제목 | 16~17px | 24px |
| 로고 심볼 / 워드마크 | — | 40px / 30px |
| 칩 | 26px / 좌우 11px | 34px / 좌우 15px |
| My Page | 28px / 좌우 14px | 36px / 좌우 18px |

### hover 는 `hover-fade` 하나뿐

서비스 화면의 모든 버튼과 링크가 `opacity: .6` + `transition .15s` 만 씁니다. 배경이 진해지거나 그림자가 생기는 hover 는 **넣지 않습니다**(`src/components/app/ui/appStyles.ts` 의 `APP_TAP`). 터치 기기에서는 `@media (hover: none)` 으로 되돌립니다. 키보드 포커스 링은 접근성 때문에 유지합니다.

### 폰트

- 본문 **Pretendard 고정** — 시스템 UI 글꼴을 스택에서 전부 뺐습니다. `Noto Sans SC` 만 남긴 것은 Pretendard 에 없는 简体 글리프를 그 글자만 대신 그리게 하기 위해서고, 폰트 폴백은 글리프 단위라 나머지는 전부 Pretendard 입니다.
- `Routy` 워드마크만 **Poppins 700** (`font-wordmark`). 다른 곳에는 절대 쓰지 않습니다.
- 두 폰트 모두 CDN 이라 **인터넷이 없으면 시스템 폰트로 떨어집니다.** 글씨가 달라 보이면 이것부터 의심하세요.

### 치수는 `className` 이 아니라 prop 으로

Tailwind 는 클래스를 쓴 순서가 아니라 생성된 CSS 순서로 이깁니다. `className="h-[54px]"` 로 기본 높이를 덮어쓰려 하면 기본값이 이깁니다. 그래서 `Button` 은 `size`, `Chip` 은 `compact` 같은 prop 으로 치수를 고릅니다.

### `globals.css` 유틸리티

| 클래스 | 하는 일 |
| --- | --- |
| `ui-transition` | 색 전환 150ms + dim 전환 130ms (한 선언에 모아야 둘 다 작동) |
| `dimmed` | `opacity .62` + `grayscale(.15)` |
| `touch-target` | 640px 이하에서 최소 높이 44px |
| `hover-fade` | 서비스 화면의 유일한 hover 표현 |

---

## 7. 문구(i18n)

**화면에 보이는 모든 글자가 `messages/*.json` 에 있습니다. 코드에는 글자를 쓰지 않습니다.**

4개 파일(`en` `ja` `zh-CN` `ko`)은 **키 구조가 완전히 같습니다(각 180개).** 한 파일에만 키를 추가하면 다른 언어에서 영어가 나오고 개발 중 콘솔에 경고가 찍힙니다.

```
common        워드마크, 탭, 브랜드 헤드라인, 비밀번호 표시/숨기기
auth.login    로그인 (아이디·비밀번호·소셜·데모 계정 안내)
auth.signup   회원가입 (국가·나이대·피부타입·성분 이름까지)
auth.errors   입력 오류 13개 — zod 가 이 키를 내보낸다
welcome       제출 확인 화면
app           서비스 화면 3개 (header / tabs / ranking / chat / reviews / reviewForm)
```

- 언어 결정 순서: **쿠키 `NEXT_LOCALE` → `Accept-Language` → `en`**
- 화면 코드는 `next/link`·`next/navigation` 대신 반드시 **`@/i18n/navigation`** 을 씁니다. 그래야 이동할 때 언어가 유지됩니다.
- 번역 키가 빠지면 `en` 으로 폴백하고 개발 환경에서만 경고합니다.
- 제품명·후기 본문 같은 **데이터는 번역 대상이 아니라서** `src/lib/mock/appMock.ts` 와 서버 저장소에 둡니다. 피부타입·국가처럼 이미 번역 키가 있는 값은 코드로 들고 화면에서 `auth.signup.*` 문구로 바꿔 씁니다.

---

## 8. 테스트

| 파일 | 확인하는 것 | 개수 |
| --- | --- | --- |
| `src/stores/signupStore.test.ts` | 온보딩 상태 전이, 건너뛸 때 초기화, dim 규칙 4줄 | 22 |
| `src/lib/validation/auth.test.ts` | 이메일·비밀번호 경계값, 성분 제한, 로그인 스키마, 데모 계정 | 12 |
| `src/lib/app/reviewRules.test.ts` | 별점·본문 20자 경계값, 사진 개수·용량 제한 | 13 |

`npm test` 로 돌립니다. 화면을 렌더링하지 않는 순수 로직 테스트라 빠릅니다. **화면 렌더링 테스트는 아직 없습니다.**

---

## 9. 폴더 구조

```
<저장소 루트>/
  prompt/                       단계별 원본 명세 8개 (routy-* 인증, app-* 서비스)
  routy-web/
    messages/                   en, ja, zh-CN, ko 번역 JSON (각 180개 키)
    public/routy-logo.svg       로고 원본
    docs/파일-안내.md            파일 하나하나의 역할
    docs/환경-체크리스트.txt      안 돌아갈 때 보는 문서
    src/
      app/
        globals.css             폰트 로드 + ui-transition / dimmed / touch-target / hover-fade
        [locale]/
          layout.tsx            html lang, NextIntlClientProvider, 언어별 metadata
          page.tsx              /{locale}/login 으로 리다이렉트
          login/ signup/ welcome/
          app/                  메인 · reviews · reviews/new
        api/
          reviews/route.ts      후기 조회·등록
          profile/me/route.ts   프로필 조회
          uploads/route.ts      이미지 업로드
          uploads/[id]/route.ts 업로드된 이미지 제공
      components/
        auth/                   AuthShell, AuthBrandPanel, AuthTabs, OnboardingFields, RoutyMark
        ui/                     Button, Input, Select, Chip, SkinTypeCard, Collapse,
                                PhotoSlot, Tabs, LanguageSwitcher   (인증 화면용)
        app/                    AppShell, AppHeader, MyPageButton, SideTabs,
                                RankingPanel, ReviewsPanel, ChatPanel, StageNotice
        app/ui/                 appStyles(APP_TAP), PillChip        (서비스 화면용)
      i18n/                     routing · navigation · request · types
      lib/
        api/index.ts            reviewApi · profileApi · uploadApi  ← 화면이 쓰는 유일한 통로
        app/reviewRules.ts      별점·본문·사진 규칙 (화면과 서버가 공유)
        auth/demoAccount.ts     데모 계정 qwer / 12345
        mock/appMock.ts         인기 순위 더미 데이터
        validation/auth.ts      zod 스키마 (오류를 번역 키로 반환)
      server/reviewStore.ts     인메모리 저장소 (DB 자리)
      stores/                   signupStore · authFormStore
      middleware.ts             언어 협상과 리다이렉트
```

---

## 10. 작업할 때 지키는 규칙

명세들이 공통으로 요구한 것들입니다. 새 기능을 붙일 때도 그대로 따르세요.

1. **명세에 없는 라이브러리를 임의로 추가하지 않습니다.** 필요하면 먼저 물어봅니다.
2. **문구를 코드에 하드코딩하지 않습니다.** `messages/*.json` 4개를 같이 고칩니다.
3. **디자인 토큰 값(색·폰트)은 프로토타입에서 확정된 것이라 임의로 바꾸지 않습니다.**
4. **클릭 가능한 요소는 전부 `button`/`a` 태그**입니다. `div` 에 `onClick` 을 붙이지 않습니다.
5. **dim 은 `disabled` 가 아닙니다.** 시각 효과일 뿐이라 버튼은 계속 눌립니다.
6. 접근성: 입력마다 `label`, 선택 상태 `aria-pressed`, 접힘 `aria-expanded`+`aria-controls`, 탭 `role`+`aria-selected`, 오류 `aria-describedby`+`role="alert"`. 키보드만으로 모든 요소를 조작할 수 있어야 합니다.
7. **Windows PowerShell 에서는 명령을 `&&` 로 잇지 않고 한 줄에 하나씩** 실행합니다.
8. 네이티브 빌드(node-gyp)가 필요한 패키지는 쓰지 않습니다.
9. 절대경로를 코드에 하드코딩하지 않습니다.
10. 작업 후 `npm test` · `npm run build` · `npm run lint` 를 실제로 돌려 확인합니다.

---

## 11. 자주 걸리는 함정

실제로 겪은 것들입니다.

| 증상 | 원인과 해결 |
| --- | --- |
| dev 서버가 갑자기 500, `ENOENT ... .next/server/...` | **`npm run dev` 가 켜진 채로 `npm run build` 를 돌렸거나, dev 서버가 두 개 떠 있습니다.** 둘 다 같은 `.next` 폴더를 씁니다. node 프로세스를 전부 끄고 `.next` 를 지운 뒤 하나만 다시 띄우세요. |
| `tailwind.config.ts` 를 고쳤는데 색이 안 바뀜 | 실행 중인 dev 서버가 설정 변경을 못 잡는 경우가 있습니다. 서버를 재시작하세요. |
| 글씨가 평소와 달라 보임 | Pretendard/Poppins 가 CDN 이라 오프라인·사내망에서는 시스템 폰트로 떨어집니다. |
| 등록한 후기가 사라짐 | 저장소가 **서버 메모리**라 `npm run dev` 재시작 시 초기화됩니다. 정상입니다. |
| 국기 이모지가 `JP` 로 보임 | Windows 에 국기 글리프가 없습니다. 그래서 국기를 아예 넣지 않았습니다. |
| 브라우저에서 `/api/...` 가 404 | middleware matcher 가 `api` 를 제외하는지 확인하세요. 현재는 제외돼 있어 정상 동작합니다. |
| `git push` 가 거절됨 | 원격에 다른 커밋이 있습니다. `git pull --rebase origin main` 후 다시 push 하세요. |

---

## 12. 의도적으로 이렇게 한 것들

나중에 "왜 이렇게 했지?" 싶을 만한 결정들입니다.

- **서비스 화면 색 토큰을 인증 화면과 분리** — 값이 미묘하게 달라서 덮어쓰면 로그인 화면 색이 같이 바뀝니다.
- **`PillChip`(34px)을 `Chip`(38px)과 따로 둠** — 두 화면의 밀도가 달라 한 컴포넌트에 넣으면 prop 이 늘어납니다.
- **명세는 "클릭 동작 없음"이었지만 탭·후기작성·취소 이동은 동작하게 둠** — 그러지 않으면 로그인 이후 화면 2·3 에 도달할 방법이 없습니다.
- **전체 화면 + 타이포 확대** — 명세 치수는 800px 카드 기준이라 전체 화면에서는 너무 작아 보였습니다. 비율은 유지했습니다.
- **후기 작성 폼(760px)과 챗봇 입력창(720px)만 폭 제한** — 한 줄짜리가 1900px 로 늘어나면 쓰기 불편합니다.
- **`closeOnboarding()` 추가** — 명세 액션 목록에는 없지만 작성하기를 다시 눌러 접는 동작에 필요합니다. 건너뛰기와 달리 값을 지우지 않습니다.
- **`danger` 색 추가** — 오류 문구용. 원래 팔레트에 빨강이 없었습니다.
- **자물쇠는 이모지, 국기는 미사용** — 자물쇠(🔒)는 Windows 에서도 정상 표시되지만 국기는 아닙니다.
- **`StageNotice` 배지** — 아직 동작하지 않는 버튼이 왜 반응 없는지 알려 줍니다. 전부 연결되면 지우면 됩니다.

---

## 13. 다음에 할 일

- **진짜 저장소** — 인메모리 `reviewStore` 를 DB 로, 업로드를 S3 등 스토리지로
- **인증** — 로그인 세션, 비밀번호 해싱, 소셜 로그인(Google · LINE · WeChat) 실제 연동. 붙이면 `src/lib/auth/demoAccount.ts` 를 지웁니다.
- **회원가입 API** — 이메일 중복 확인, 피부 프로필 저장
- **챗봇** — 메시지 전송과 응답 (명세에서 아직 범위 밖)
- **지도 / 재고** — `지도`·`저장한 지도` 버튼 연결 (명세에서 아직 범위 밖)
- **인기 순위 API** — 지금은 `appMock.ts` 더미. 추천 엔진과 함께
- **카테고리 필터** — 선크림·토너·크림 칩 동작
- **마이페이지 / 프로필 화면** — `My Page` 버튼과 `프로필 등록하러 가기` 버튼의 목적지
- **화면 렌더링 테스트** — 현재는 순수 로직 테스트만 있습니다
