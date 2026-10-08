# Routy Web

내 피부에 맞는 화장품을 **가장 빠른 동선으로** 살 수 있게 돕는 웹서비스의 프론트엔드입니다.
AI 챗봇 추천 · 근처 매장 재고 · 최단 쇼핑 루트가 핵심 기능이고, 한국을 찾는 일본·중국 등 외국인 관광객이 주 사용자라 가입 단계에서 피부 타입과 알레르기 성분을 받고 4개 언어(English / 日本語 / 简体中文 / 한국어)를 지원합니다.

- **데모 로그인: 아이디 `qwer` / 비밀번호 `Routy2026!`**
- 최종 확인(2026-10-08): `npm test` 61개 통과 · `npm run build` 31개 페이지 · `npm run lint` 경고 없음 · `npx tsc --noEmit` 오류 없음
- 저장소 구성: `prompt/` (단계별 원본 명세 8개) + `routy-web/` (Next.js 앱)

---

## 목차

1. [바로 실행하기](#1-바로-실행하기)
2. [사용 흐름 한눈에 보기](#2-사용-흐름-한눈에-보기)
3. [지금까지 만든 것](#3-지금까지-만든-것)
4. [화면과 주소](#4-화면과-주소)
5. [API](#5-api)
6. [상태 관리](#6-상태-관리)
7. [디자인 시스템](#7-디자인-시스템)
8. [문구(i18n)](#8-문구i18n)
9. [테스트와 검증 절차](#9-테스트와-검증-절차)
10. [폴더 구조](#10-폴더-구조)
11. [작업할 때 지키는 규칙](#11-작업할-때-지키는-규칙)
12. [자주 걸리는 함정](#12-자주-걸리는-함정)
13. [의도적으로 이렇게 한 것들](#13-의도적으로-이렇게-한-것들)
14. [다음에 할 일](#14-다음에-할-일)

---

## 1. 바로 실행하기

### 준비물

- **Node.js 20 LTS 이상** (Node 24 / npm 11 에서 동작 확인). `node -v` 로 확인하세요.
- 인터넷 연결 — 폰트(Pretendard · Poppins · Plus Jakarta Sans)를 CDN 에서 받습니다. 없어도 실행은 되지만 글꼴이 달라 보입니다.
- API 키 · DB · 외부 계정은 **필요 없습니다.**

### 실행

```
git clone https://github.com/realyoon/Routy_website.git
cd Routy_website/routy-web
npm install
npm run dev
```

브라우저에서 <http://localhost:3000> 을 엽니다.

1. 언어가 자동으로 정해져 `/{locale}` **시작 화면(서비스 소개)** 이 나옵니다.
2. `나만의 K-뷰티 쇼핑코스 찾기` 또는 `시작하기` → 로그인 화면
3. 아이디 `qwer` / 비밀번호 `Routy2026!` → 메인(챗봇 · 인기 순위)

> Windows PowerShell 5.1 에서는 명령을 `&&` 로 잇지 말고 한 줄에 하나씩 실행하세요.

### 명령어

| 명령 | 하는 일 |
| --- | --- |
| `npm run dev` | 개발 서버 (http://localhost:3000). 코드 수정이 바로 반영됨 |
| `npm run build` | 프로덕션 빌드 · 타입 오류 확인 겸용 (31개 페이지) |
| `npm start` | 빌드 결과 실행 (먼저 `npm run build` 필요) |
| `npm test` | vitest 단위 테스트 61개 (약 0.2초) |
| `npm run lint` | ESLint |
| `npx tsc --noEmit` | 타입 검사만 |

설치 직후 `npm test` 로 환경부터 확인하세요. 61개가 통과하면 정상입니다.

### 다른 기기에서 보기

- **같은 와이파이의 휴대폰** — `npm run dev` 출력의 `Network: http://192.168.x.x:3000` 주소로 접속합니다. 페이지는 뜨는데 버튼이 반응하지 않으면 아래 환경 변수를 설정하세요. Windows 방화벽이 Node.js 를 막으면 "개인 네트워크" 허용이 필요합니다.
- **다른 와이파이 / 외부** — 개발 서버는 이 PC 안에서만 열립니다. 외부 공개는 Vercel 배포나 터널(cloudflared 등)이 필요하며, 지금은 설정해 두지 않았습니다. 후기 저장소가 서버 메모리라 배포 환경에서는 후기가 유지되지 않을 수 있습니다.

### 환경 변수

`.env.local` 은 **없어도 됩니다.** 같은 와이파이의 휴대폰으로 개발 서버를 열 때만 필요합니다.

```
cp .env.example .env.local      # PowerShell: copy .env.example .env.local
```

`DEV_LAN_ORIGIN` 에 자기 PC 의 LAN IP(`ipconfig` 의 IPv4 주소, 예 `192.168.0.26`)를 적고 dev 서버를 재시작합니다. 비우면 `allowedDevOrigins` 설정 자체가 붙지 않습니다.

### 키를 다룰 때의 규칙

현재 API 키·외부 서비스 토큰은 **하나도 없습니다.** 나중에 붙일 때 아래를 지키세요.

1. **`NEXT_PUBLIC_` 접두사를 키에 붙이지 않습니다.** 붙이면 빌드할 때 값이 브라우저 JS 에 그대로 박힙니다.
2. **키는 서버 코드에서만 읽습니다.** route handler · server component · server action 에서만.
3. **`.env.example` 에는 진짜 값을 쓰지 않습니다.** 이 파일은 저장소에 올라갑니다.
4. **실수로 커밋한 키는 폐기하고 재발급합니다.**

### 안 돌아갈 때

[`docs/환경-체크리스트.txt`](docs/환경-체크리스트.txt) 와 이 문서의 [12. 자주 걸리는 함정](#12-자주-걸리는-함정)을 보세요.

---

## 2. 사용 흐름 한눈에 보기

```
/{locale}  시작 화면 ─┬─ [나만의 K-뷰티 쇼핑코스 찾기] ──┐
  (화면1 히어로       ├─ [서비스 소개 보기] → 화면2로 스크롤
   ↕ 스냅 전환        └─ 화면2 [시작하기] ──────────────┤
   화면2 제품 목표)                                      ▼
                                       /{locale}/login  로그인 ◀──┐
            ← 화살표: 시작 화면으로         │ qwer / Routy2026!     │
                                           ▼                        │
/{locale}/signup 회원가입 → /welcome    /{locale}/app  메인          │
  ← 화살표: 시작 화면으로                 (챗봇 ↕ 인기 순위)          │
                                           │ [후기]   [내정보]=로그아웃 ┘
                                           ▼
                                /{locale}/app/reviews  후기 목록
                                           │ [+ 후기 작성]
                                           ▼
                                /{locale}/app/reviews/new  후기 작성 → 등록하면 목록으로
```

---

## 3. 지금까지 만든 것

프로젝트는 **명세(프롬프트)를 하나씩 주고 그대로 구현하는 방식**으로 진행했습니다. 초기 명세는 [`../prompt/`](../prompt) 에 있습니다.

### 1차 — 기능 구현 (prompt/ 의 명세 8개, 커밋 완료)

| 영역 | 단계 | 한 일 |
| --- | --- | --- |
| 인증 화면 `routy-1~4` | 셋업 · 화면 · 입력/검증 · 다국어 | Next.js 생성, 공통 UI, 로그인·회원가입, zustand·zod, next-intl 경로 라우팅, `/welcome` |
| 서비스 화면 `app-1~4` | 레이아웃 · 스타일 · 인터랙션 · 백엔드 | 메인·후기·후기작성, 국가 필터·별점·사진 첨부, 후기·프로필·업로드 API |

### 2차 — 모바일 웹앱 디자인 개편 (2026-10, 대화로 진행)

**대원칙: "기능은 절대 바꾸지 않고 디자인만 수정한다."** 사용자가 명시적으로 요청한 기능 변경만 예외로 반영했습니다. 모든 화면을 **440px 모바일 웹앱 프레임**과 **Glow Route 팔레트**(캔디 핑크 `#FF70B8` + 다크 슬레이트 `#252530`)로 바꿨습니다.

| 순서 | 대상 | 디자인 변경 | 요청으로 바뀐 동작 |
| --- | --- | --- | --- |
| 1 | 로그인 · 회원가입 | 440px 앱 프레임(`AuthShell`), Glow 색, Plus Jakarta Sans, 상단 탭, 커스텀 드롭다운(`Select`) | 회원가입을 이메일 → **아이디**로, **비밀번호 확인** 칸 추가(일치/불일치 표시), 소셜 로그인은 Google 하나만 |
| 2 | 메인 `/app` | 챗봇 화면 ↕ 인기 순위 화면을 **세로 스냅 페이저**로 분리(`ChatRankingPager`), 새 상단 바(`MainTopBar`), 인기 순위 Glow 색·파스텔 썸네일 | — |
| 3 | 후기 목록 · 작성 | 같은 440px 프레임, 뒤로가기 상단 바(`ReviewsTopBar`), 우하단 `+ 후기 작성` 떠 있는 버튼(`ReviewFab`), 목록 Glow 색 | 후기 작성의 `등록하기` 버튼을 흐려지지 않는 핑크로(막는 로직은 그대로) |
| 4 | **시작 화면(신규)** | 히어로 + 제품 목표 2개 화면, 사진 콜라주 | 첫 주소 `/{locale}` 가 로그인으로 바로 보내지 않고 시작 화면을 보여 줌 |
| 5 | 연결 | — | 메인 `내정보` 버튼 = **로그아웃**, 로그인·회원가입 상단에 **시작 화면으로 돌아가는 ← 화살표** |

후기 작성 화면의 **본문 폼은 예전 색 그대로**이고 상단 바만 Glow 입니다(명세 지시).

### 3차 — 회원가입 보안 강화 (2026-10-08, 단계별 프롬프트로 진행)

**대원칙: "기능을 추가만 한다."** 단계마다 수정 허용 파일을 정해 두고 그 밖은 건드리지 않았습니다.

| 단계 | 한 일 | 주요 파일 |
| --- | --- | --- |
| P1 | 데모 비밀번호 `12345` → **`Routy2026!`** | `lib/auth/demoAccount.ts`, 문서·`demoHint` |
| P2 | 회원가입 비밀번호 규칙 강화 — **8자 이상 + 대문자·숫자·특수문자(ASCII 기호) 각 1자 이상**, 소문자는 선택. 로그인 검사는 그대로 | `lib/validation/auth.ts`(`passwordSchema`, `isPasswordValid`) |
| P3 | 이메일 인증 순수 로직 + 상태 저장소 | `lib/auth/demoVerification.ts`, `stores/emailVerifyStore.ts` |
| P4 | 아이디 칸 아래 **이메일 인증 칸**, 미인증이면 가입 차단 | `components/auth/EmailVerifyField.tsx`, `signup/page.tsx` |
| P5 | 새 UI 에만 Glow 색·hover-fade·인증 성공 시 흐림 적용 | `EmailVerifyField.tsx` |
| 이후 | 재발송 60초 대기 제거 (요청) | `EmailVerifyField.tsx` |

---

## 4. 화면과 주소

경로는 `/{locale}/...` 형태이고 `locale` 은 `en` · `ja` · `zh-CN` · `ko` 입니다.

| 주소 | 화면 | 파일 |
| --- | --- | --- |
| `/` | middleware 가 언어를 정해 `/{locale}` 로 보냄 | `src/middleware.ts` |
| `/{locale}` | **시작 화면** (서비스 소개) | `src/app/[locale]/page.tsx` → `components/start/*` |
| `/{locale}/login` | 로그인 | `src/app/[locale]/login/page.tsx` |
| `/{locale}/signup` | 회원가입 + 피부타입·알레르기 온보딩 | `src/app/[locale]/signup/page.tsx` |
| `/{locale}/welcome` | 회원가입 제출 값 확인용 임시 화면 | `src/app/[locale]/welcome/page.tsx` |
| `/{locale}/app` | **메인** — 챗봇 ↕ 인기 순위 | `src/app/[locale]/app/page.tsx` |
| `/{locale}/app/reviews` | **후기 목록** | `src/app/[locale]/app/reviews/page.tsx` |
| `/{locale}/app/reviews/new` | **후기 작성** | `src/app/[locale]/app/reviews/new/page.tsx` |

### 공통 프레임 (시작 · 메인 · 후기)

```
바깥  h-[100dvh] bg-white  min-[441px]:bg-frame-canvas
안쪽  mx-auto flex h-full w-full max-w-[440px] flex-col overflow-hidden bg-white
      min-[441px]:border-x min-[441px]:border-glow-outline
```

- 441px 이상(데스크톱): 가운데 440px, 양옆은 옅은 배경 + 1px 선. 모서리 둥글기·그림자 없음.
- 440px 이하(모바일): 화면 꽉 채움.
- 상단 바는 스크롤 영역 **바깥**에 있어 스크롤해도 움직이지 않습니다.
- 로그인·회원가입(`AuthShell`)만 데스크톱에서 둥근 모서리 + 그림자 카드입니다.

### 세로 스냅 페이저 (시작 화면 · 메인)

한 번 넘기면 다음 화면으로 **완전히** 넘어가고 두 화면이 반쯤 걸친 채 멈추지 않습니다.

```
페이저   min-h-0 flex-1 snap-y snap-mandatory overflow-y-auto overscroll-contain
         [scrollbar-width:none] [&::-webkit-scrollbar]:hidden
각 화면  h-full snap-start snap-always   (내용이 넘치면 overflow-y-auto 로 그 화면 안에서만 스크롤)
```

버튼으로 다음 화면에 보낼 때는 `scrollIntoView({ behavior: 'smooth', block: 'start' })` 를 쓰고, `prefers-reduced-motion` 이면 `auto` 로 바로 이동합니다. **안쪽 화면에 `overscroll-contain` 을 붙이면 위로 올려 앞 화면으로 돌아가지 못하니** 페이저에만 붙입니다.

### 시작 화면 `/{locale}`

| 위치 | 내용 | 동작 |
| --- | --- | --- |
| 상단 바 | `RoutyMark` + `Routy` 워드마크(26px, 400px 미만 22px) / 우측 `LanguageSwitcher` | 언어 칩: 누르면 같은 화면에서 언어만 바뀜. **hover 효과 없음**, 선택된 언어만 굵게(800) |
| 화면 1 히어로 | 배지, 서브라인, `K-뷰티`(핑크·물결 밑줄) 쇼핑 도우미 🌼, 서브텍스트, 버튼 2개, 신뢰 배지 3개. 사진 없음, 세로 가운데 정렬 | `나만의 K-뷰티 쇼핑코스 찾기` → `/login` · `서비스 소개 보기` → 화면 2로 부드럽게 스크롤 |
| 화면 2 제품 목표 | `2` 배지 + `제품 목표`, 좌 54% 장점 4개 / 우 46% 사진 5장 콜라주(꽃 블롭·반짝이 장식) | `시작하기` → `/login` |

- 사진은 `public/images/start/` 의 `woman.png` `map.png` `cream.png` `toner.png` `sunessence.png` (원본이 PNG). `next/image` 로 불러오고, 의미는 왼쪽 글이 전하므로 `alt=""` 장식 처리입니다.
- 언어 칩 스타일은 `LanguageSwitcher`/`Chip` 을 고치지 않고 `StartScreen.tsx` 에서 바깥 선택자(`[&>button:hover]:opacity-100`, `[&>button[aria-pressed=true]]:font-extrabold`)로 이 화면에서만 덮었습니다. 로그인·회원가입의 언어 칩은 그대로입니다.

### 로그인

- 상단 바 왼쪽 **← 화살표 = 시작 화면으로** (`AuthShell`, 회원가입과 공유).
- 아이디·비밀번호를 `src/lib/auth/demoAccount.ts` 의 값과 비교합니다. **진짜 인증이 아닙니다.**
- 맞으면 `sessionStorage['routy.draftLogin']` 에 로그인 기록(언어·아이디·자동로그인 여부, 비밀번호 제외)을 남기고 `/app` 으로, 틀리면 비밀번호 칸 아래에 안내가 나옵니다.
- 소셜 로그인은 Google 버튼 하나이며 누르면 "준비 중" 토스트만 뜹니다.

### 회원가입

- 아이디(형식 제한 없음) · **이메일 인증** · 비밀번호(8자 이상, 영문 대문자·숫자·특수문자 각 1자 이상, 소문자는 선택) · **비밀번호 확인**(입력 중 바로 일치/불일치 표시, 제출을 막지는 않음) · 국가 · 나이대.
- **이메일 인증 (데모)** — 서버가 없어 메일은 보내지 않고 고정 코드 **`123456`** 과 비교합니다(`lib/auth/demoVerification.ts`, 진짜 인증이 붙으면 삭제).
  - `인증코드 발송` → 형식 검사(`emailSchema`) 후 코드 칸과 **10분 타이머**가 나타납니다. 60초 이하이면 타이머가 빨갛게 바뀝니다.
  - 재발송은 대기 없이 언제든 됩니다. 재발송하면 타이머가 10:00 부터 다시 시작하고 잠긴 코드 칸이 풀립니다.
  - **한 번이라도 틀리면 잠깁니다**(재발송해야 다시 입력). 10분이 지나도 "인증 실패 (시간 초과)" 로 잠깁니다.
  - 성공하면 "인증성공!" 과 함께 이메일·코드 줄이 흐려지고 수정할 수 없습니다. 인증 전에 이메일을 고치면 처음 상태로 돌아갑니다.
  - 미인증으로 가입하면 막히고, 가입 버튼 아래와 이메일 칸에 "이메일 인증을 완료해주세요" 가 뜨며 이메일 칸으로 스크롤됩니다.
  - 상태는 `emailVerifyStore` 에 있어 언어를 바꿔도 이메일·타이머·인증 여부가 유지됩니다. 가입이 끝나면 초기화됩니다.
- 온보딩 진입 영역: `작성하기` 와 `건너뛰기` 가 서로를 dim 처리하고, 기본 상태에서는 피부타입·알레르기 입력란이 보이지 않습니다.
- 제출하면 값(인증한 `email` 포함)을 `console.log` + `sessionStorage['routy.draftSignup']` 에 넣고 `/welcome` 으로 갑니다. 서버로 보내지 않습니다.

### 메인 `/{locale}/app`

| 위치 | 내용 | 동작 |
| --- | --- | --- |
| 상단 바 `MainTopBar` | 로고 / `후기` / `내정보` | `후기` → 후기 목록 · **`내정보` → 로그아웃**: `routy.draftLogin` 과 로그인 폼 값을 지우고 `router.replace('/login')` (뒤로가기로 메인 재진입 불가) |
| 화면 1 챗봇 | `ChatPanel palette="glow"`, 하단 `인기 순위 보기` | 버튼 → 화면 2로 스크롤. 챗봇 응답은 아직 없음 |
| 화면 2 인기 순위 | `RankingPanel` (mock 데이터) | 위로 올리면 챗봇으로 돌아감 |

> 서버 세션이 없어서 `/app` 은 주소만 알면 로그인 없이 열립니다. 원래부터 로그인 확인이 없던 구조이고 이번 작업에서도 바꾸지 않았습니다.

### 후기 목록 · 작성

| 동작함 | 아직 안 함 |
| --- | --- |
| 국가 필터 — **서버 파라미터로 재조회** | 챗봇 응답 |
| 후기 개수·평균 별점 (API 응답 값) | 지도 · 저장한 지도 |
| `더 보기` · 로딩 스켈레톤 · 실패 시 재시도 | 카테고리 필터 (선크림·토너·크림) |
| 후기 등록 (별점 필수, 본문 20자 이상) → 목록으로 이동 | 순위 전체 보기 · 마이페이지 · 프로필 |
| 사진 업로드 (장당 10MB · 최대 5장 · 재시도) | 인기 순위 실데이터 (아직 mock) |
| 작성자 정보 프로필 API 자동 연동 | |

---

## 5. API

Next 의 route handler 입니다. **인증은 없고 저장소는 서버 메모리**(`src/server/reviewStore.ts`)라 서버를 재시작하면 초기화됩니다.

| 메서드 | 경로 | 하는 일 |
| --- | --- | --- |
| `GET` | `/api/reviews?productId=&country=&offset=&limit=` | 후기 목록. `country` 는 **서버에서** 거름. 응답 `items`·`total`·`averageScore`·`hasMore` |
| `POST` | `/api/reviews` | 후기 등록. 별점 1~5, 본문 20자 이상을 서버도 검사, 어기면 `422` |
| `GET` | `/api/profile/me` | 로그인 사용자 프로필. 미등록이면 `{ profile: null }` |
| `POST` | `/api/uploads` | 이미지 업로드(multipart). 이미지가 아니면 `415`, 10MB 초과면 `413` |
| `GET` | `/api/uploads/{id}` | 업로드된 이미지 바이트 |

- **화면은 `fetch` 를 직접 부르지 않습니다.** `src/lib/api/index.ts` 의 `reviewApi` · `profileApi` · `uploadApi` 만 씁니다.
- DB 로 바꿀 때는 `src/server/reviewStore.ts` 함수 본문만 바꾸면 됩니다.
- 별점·본문 규칙은 `src/lib/app/reviewRules.ts` 한 곳에 있고 화면과 서버가 같은 함수를 씁니다.

---

## 6. 상태 관리

| 저장 위치 | 무엇 |
| --- | --- |
| `src/stores/signupStore.ts` | 회원가입 온보딩 상태 머신 + dim 셀렉터 |
| `src/stores/authFormStore.ts` | 언어 전환 시 로그인·회원가입 입력값 보존 (`resetLogin` 은 로그아웃에서도 씀) |
| `src/stores/emailVerifyStore.ts` | 이메일 인증 상태 `idle → sent → verified / failed / expired`, 발송 시각 `sentAt`, 코드. 셀렉터 `selectIsVerified` · `selectIsCodeLocked` |
| `sessionStorage['routy.draftLogin']` | 로그인 기록. **이게 사실상 "로그인 상태"**이며 로그아웃 시 지움 |
| `sessionStorage['routy.draftSignup']` | 회원가입 제출 값 (`/welcome` 이 읽음) |
| 컴포넌트 `useState` | 국가 필터, 별점, 사진 목록, 로딩·에러, 비밀번호 확인 등 |

### 온보딩 상태 머신

```
onboardingMode : IDLE | WRITING | SKIPPED
skinType       : DRY | OILY | COMBINATION | NORMAL | null
isSensitive    : boolean
presetAvoided  : AllergenCode[]
customAvoided  : string[]
```

- `closeOnboarding()` 접기 — 고른 값이 남습니다
- `skipOnboarding()` 건너뛰기 — 고른 값을 전부 비웁니다

dim 은 전부 파생 값(`selectSkipDim` · `selectWriteDim` · `selectSkinTypeCardDim(type)` · `selectSensitiveDim`)입니다.

### 언어 전환 시 입력값 보존

언어 칩을 누르면 `/en/signup` → `/ja/signup` 으로 라우트가 바뀌며 react-hook-form 내부 state 가 사라집니다. 그래서 키를 칠 때마다 값을 `authFormStore` 에 적어 두고 다시 그려질 때 `defaultValues` 로 되살립니다.

---

## 7. 디자인 시스템

색은 전부 `tailwind.config.ts` 토큰입니다. **화면 코드에 hex 를 직접 쓰지 않습니다.** 토큰은 **추가만** 하고 기존 값은 바꾸지 않습니다(여러 화면이 공유).

### Glow Route 팔레트 — 시작 · 로그인 · 회원가입 · 메인 · 후기 목록

```
glow.primary       #FF70B8   캔디 핑크 — 메인 CTA, 활성 상태, 포인트
glow.ink           #252530   본문·제목, 핑크·라임 배경 위 글자
glow.inkMuted      #554149   보조 텍스트
glow.accent        #EDFFAE   레몬라임 — 장식
glow.surface       #FFF1F8   연핑크 서페이스 — 카드·선택 상태
glow.outline       rgba(37,37,48,.1)       기본 테두리
glow.outlineTint   rgba(255,112,184,.15)   연핑크 테두리·구분선
glow.outlineStrong rgba(37,37,48,.25)
glow.danger #BA1A1A   glow.success #1A7F45
glowPastel  pink #FFE1EE / mint #E3FBEF / lavender #EDE9FB / lemon #F5FFD6   썸네일·아바타
startDeco   blob #FFD6EA / sparkle #C9D6FF   시작 화면 콜라주 장식 전용
frame.canvas #F5F2FF   데스크톱 프레임 바깥 배경
```

**핑크 배경 위 글자는 항상 `glow-ink`** 입니다. 흰 글자를 올리지 않습니다.

### 예전 팔레트 (아직 쓰는 곳 있음 — 지우지 말 것)

```
pink / ink / line / green / danger            예전 인증 화면 토큰
brand / blush / mint / mist / edge / ghost / starEmpty / pastel   서비스 화면 토큰
```

후기 작성 폼 본문, 알레르기 태그(mint), 로딩 스켈레톤(edge), 빈 별(`starEmpty`) 등이 아직 씁니다.

### 공유 컴포넌트의 `palette` prop

`PillChip` 과 `ChatPanel` 은 `palette: 'brand' | 'glow'` (기본 `brand`)를 받습니다. 한 화면을 Glow 로 바꿀 때 다른 화면이 같이 바뀌지 않게 하기 위해서입니다.

### hover · 포커스

- 모든 버튼·링크의 hover 는 `hover-fade`(`opacity .6`, `.15s`) 하나뿐입니다. 터치 기기에서는 `@media (hover: none)` 으로 끕니다.
- `src/components/app/ui/appStyles.ts` 의 `GLOW_TAP` = `hover-fade` + 핑크 포커스 링. (예전 화면용 `APP_TAP` 도 남아 있음)
- 텍스트 입력·체크박스에는 `hover-fade` 를 붙이지 않습니다.
- 예외: 시작 화면 언어 칩은 hover 효과 없음.

### 폰트

| 클래스 | 글꼴 | 쓰는 곳 |
| --- | --- | --- |
| `font-sans` (전역) | Pretendard → Noto Sans SC | 기본. **덮어쓰지 않음** |
| `font-glow` (스코프) | Plus Jakarta Sans → Noto Sans KR → Pretendard | 시작 · 로그인 · 회원가입 · 메인 · 후기 목록 최상위, 후기 작성 상단 바 |
| `font-wordmark` | Poppins 700 | `Routy` 워드마크만 |

모두 CDN(`globals.css` 의 `@import`)이라 오프라인이면 시스템 폰트로 떨어집니다. Poppins 는 700 만 불러오므로 `font-extrabold` 를 줘도 700 으로 보입니다.

### 치수는 `className` 이 아니라 prop 으로

Tailwind 는 클래스를 쓴 순서가 아니라 생성된 CSS 순서로 이깁니다. 기본 치수를 `className` 으로 덮으려 하면 기본값이 이길 수 있습니다. 그래서 `Button` 은 `size`, `Chip` 은 `compact` 같은 prop 을 씁니다. 꼭 바깥에서 덮어야 하면 `[&>button]:...` 처럼 선택자 우선순위가 더 높은 arbitrary variant 를 씁니다.

### `globals.css` 유틸리티

| 클래스 | 하는 일 |
| --- | --- |
| `ui-transition` | 색 전환 150ms + dim 전환 130ms |
| `dimmed` | `opacity .62` + `grayscale(.15)` (시각 효과일 뿐 `disabled` 아님) |
| `touch-target` | 640px 이하에서 최소 높이 44px |
| `hover-fade` | 유일한 hover 표현 |

### 다크모드

**없습니다.** 다크모드 코드를 추가하지 않는 것이 이번 개편의 규칙입니다.

---

## 8. 문구(i18n)

**화면에 보이는 모든 글자가 `messages/*.json` 에 있습니다.** 4개 파일(`en` `ja` `zh-CN` `ko`)은 **키 구조가 완전히 같습니다(각 217개).**

```
common        워드마크, 언어 라벨, 탭, 브랜드 헤드라인, 비밀번호 표시, backToStart(← 화살표 라벨)
auth.login    로그인
auth.signup   회원가입 (아이디·비밀번호 확인·국가·나이대·피부타입·성분, emailVerify.* 이메일 인증, passwordRule.hint)
auth.errors   입력 오류 — zod 가 이 키를 내보낸다
welcome       제출 확인 화면
app           서비스 화면 (header.myInfo / tabs / pager / ranking / chat / reviews / reviewForm)
start         시작 화면 (badge / hero.* / goals.*)  — 배열은 t.raw() 로 읽음
```

- 언어 결정 순서: **쿠키 `NEXT_LOCALE` → `Accept-Language` → `en`**
- 화면 코드는 `next/link`·`next/navigation` 대신 **`@/i18n/navigation`** 의 `Link`·`useRouter` 를 씁니다. 그래야 이동할 때 언어 접두사가 유지됩니다.
- 키를 추가할 때는 **4개 파일 모두에, 새 키만** 추가합니다. 기존 키 구조는 바꾸지 않습니다.
- 편집은 node 스크립트로 `JSON.stringify(m, null, 2) + '\n'` 형식을 유지합니다.

---

## 9. 테스트와 검증 절차

| 파일 | 확인하는 것 | 개수 |
| --- | --- | --- |
| `src/stores/signupStore.test.ts` | 온보딩 상태 전이, 건너뛸 때 초기화, dim 규칙 | 15 |
| `src/lib/validation/auth.test.ts` | 비밀번호 규칙 경계값·`isPasswordValid`, 성분 제한, 아이디 가입·로그인 스키마, 비밀번호 확인, 데모 계정 | 24 |
| `src/lib/auth/demoVerification.test.ts` | 인증코드 성공·오답·만료(600초 경계), 남은 시간 올림, mm:ss, 숫자만 6자 | 9 |
| `src/lib/app/reviewRules.test.ts` | 별점·본문 20자 경계값, 사진 개수·용량 제한 | 13 |

화면 렌더링 테스트는 아직 없습니다.

### 변경 후 매번 돌리는 순서

```
npx tsc --noEmit
npm run lint
npm test                       # 61 passed
# 실행 중인 dev 서버를 끈다 (같은 .next 폴더를 쓰므로)
rm -rf .next && npm run build  # 31/31
rm -rf .next && npm run dev
```

Windows 에서 3000 포트 서버 끄기: `netstat -ano | findstr :3000` 으로 PID 확인 → `taskkill /PID <PID> /T /F`

---

## 10. 폴더 구조

```
<저장소 루트>/
  prompt/                       1차 단계별 원본 명세 8개
  routy-web/
    messages/                   en, ja, zh-CN, ko 번역 JSON (각 217개 키)
    public/
      routy-logo.svg            로고 원본
      images/start/             시작 화면 콜라주 사진 5장
    docs/                       파일-안내.md, 환경-체크리스트.txt
    src/
      app/
        globals.css             폰트 로드 + ui-transition / dimmed / touch-target / hover-fade
        [locale]/
          layout.tsx            html lang, NextIntlClientProvider, 언어별 metadata
          page.tsx              시작 화면 (StartScreen)
          login/ signup/ welcome/
          app/                  메인 · reviews · reviews/new
        api/                    reviews · profile/me · uploads · uploads/[id]
      components/
        start/                  StartScreen(상단 바+페이저), HeroPanel(화면1), ProductGoalsPanel(화면2)
        auth/                   AuthShell(← 화살표 포함), AuthTabs, OnboardingFields, RoutyMark, AuthBrandPanel(미사용),
                                EmailVerifyField(이메일 인증 칸 + 10분 타이머)
        ui/                     Button, Input, Select(커스텀 드롭다운), Chip, SkinTypeCard,
                                Collapse, PhotoSlot, Tabs, LanguageSwitcher
        app/                    MainTopBar(내정보=로그아웃), ChatRankingPager, ChatPanel, RankingPanel,
                                ReviewsTopBar, ReviewsPanel, ReviewFab,
                                StageNotice (후기 작성에서만 씀),
                                AppShell·AppHeader·SideTabs·MyPageButton (예전 레이아웃, 현재 어느 화면도 안 씀)
        app/ui/                 appStyles(APP_TAP, GLOW_FOCUS, GLOW_TAP), PillChip(palette)
      i18n/                     routing · navigation · request · types
      lib/
        api/index.ts            reviewApi · profileApi · uploadApi  ← 화면이 쓰는 유일한 통로
        app/reviewRules.ts      별점·본문·사진 규칙 (화면과 서버가 공유)
        auth/demoAccount.ts     데모 계정 qwer / Routy2026!
        auth/demoVerification.ts 데모 인증코드 123456 · 10분 만료 판정 (진짜 인증 붙으면 삭제)
        mock/appMock.ts         인기 순위 더미 데이터
        validation/auth.ts      zod 스키마 + getPasswordConfirmState + isPasswordValid
      server/reviewStore.ts     인메모리 저장소 (DB 자리)
      stores/                   signupStore · authFormStore · emailVerifyStore
      middleware.ts             언어 협상과 리다이렉트 (수정 금지 대상)
```

---

## 11. 작업할 때 지키는 규칙

1. **디자인 작업에서는 기능을 바꾸지 않습니다.** API 호출, 페이지네이션, 검증(react-hook-form·zod), 상태 머신, 업로드 제한(10MB·5장), 별점·20자 규칙, 리다이렉트는 그대로 둡니다. 기능 변경은 명시적으로 요청받았을 때만 합니다.
2. **명세가 허락한 파일만 고칩니다.** 공유 컴포넌트를 바꿔야 하면 `palette` prop 처럼 기본값이 예전 모습인 옵션을 추가합니다.
3. **기존 토큰 값은 바꾸지 않고 추가만** 합니다. `middleware.ts` 의 로케일 처리도 바꾸지 않습니다.
4. **명세에 없는 라이브러리를 추가하지 않습니다.**
5. **문구를 하드코딩하지 않습니다.** `messages/*.json` 4개를 같이, 새 키만 추가합니다.
6. **이미 있는 것을 재사용합니다** — `RoutyMark`, `LanguageSwitcher`, `hover-fade`, 스냅 페이저 패턴.
7. **클릭 가능한 요소는 전부 `button`/`a`** 입니다. 아이콘만 있는 버튼에는 `aria-label` 을 답니다.
8. **dim 은 `disabled` 가 아닙니다.**
9. 다크모드 코드를 추가하지 않습니다. 폰트는 스코프 클래스(`font-glow`)로만 바꿉니다.
10. 작업 후 [9장 검증 절차](#변경-후-매번-돌리는-순서)를 실제로 돌립니다.

---

## 12. 자주 걸리는 함정

| 증상 | 원인과 해결 |
| --- | --- |
| dev 서버가 갑자기 500, `ENOENT ... .next/...` | dev 서버가 켜진 채로 `npm run build` 를 돌렸거나 서버가 두 개 떠 있습니다. node 프로세스를 끄고 `.next` 를 지운 뒤 하나만 띄우세요. |
| `tailwind.config.ts` 를 고쳤는데 색이 안 바뀜 | dev 서버를 재시작하세요. |
| 페이저에서 위로 올려도 앞 화면으로 안 돌아감 | 안쪽 화면에 `overscroll-contain` 이 붙어 있습니다. 페이저에만 붙이세요. |
| arbitrary variant 가 엉뚱한 요소에 적용됨 | `[&>button]:aria-pressed:...` 는 **부모**에 `[aria-pressed]` 가 붙습니다. `[&>button[aria-pressed=true]]:...` 처럼 한 덩어리로 쓰세요. |
| `return (` 바로 아래 JSX 주석에서 파싱 오류 | 루트 요소 앞에는 `{/* */}` 대신 `//` 주석을 씁니다. |
| bash 에서 `node -e "..."` 가 깨짐 | 백틱·템플릿 문자열이 셸에서 해석됩니다. heredoc 으로 파일을 만들어 실행하세요. |
| Prettier 가 큰따옴표로 바꿈 | 설정 파일이 없습니다. `--single-quote --print-width 100 --trailing-comma all` 을 붙이세요. |
| 글씨가 평소와 달라 보임 | 폰트가 CDN 이라 오프라인에서는 시스템 폰트로 떨어집니다. |
| 등록한 후기가 사라짐 | 저장소가 서버 메모리라 재시작 시 초기화됩니다. 정상입니다. |
| 휴대폰에서 페이지는 뜨는데 버튼이 안 됨 | `.env.local` 의 `DEV_LAN_ORIGIN` 을 설정하고 dev 서버를 재시작하세요. |
| 국기 이모지가 `JP` 로 보임 | Windows 에 국기 글리프가 없어 국기를 넣지 않았습니다. |
| `git push` 가 거절됨 | `git pull --rebase origin main` 후 다시 push 하세요. |

---

## 13. 의도적으로 이렇게 한 것들

- **`내정보` 버튼이 로그아웃** — 마이페이지 화면이 생기기 전까지 임시로 씁니다. 라벨은 그대로 `내정보` 입니다. 마이페이지가 생기면 `MainTopBar.tsx` 에서 Link 로 바꾸고 로그아웃은 그 화면으로 옮기세요.
- **로그아웃 키를 `MainTopBar` 에 상수로 둠** — `login/page.tsx` 의 `DRAFT_KEY`(`routy.draftLogin`)와 같은 값입니다. 한쪽을 바꾸면 다른 쪽도 바꾸세요.
- **시작 화면 언어 칩 스타일을 바깥에서 덮음** — `Chip` 은 로그인·회원가입이 같이 써서 직접 고치지 않았습니다.
- **`inkMuted` 는 `#554149`** — 시작 화면 명세는 `#64748B` 였지만 다른 화면이 공유하는 값이라 바꾸지 않았습니다.
- **핑크 글자 대비가 낮음** — `K-뷰티`, 선택 칩 글자 등 `#FF70B8` 은 흰 배경 대비 약 2.4:1 입니다. 명세대로 두었습니다.
- **`RoutyMark` 의 로고 색은 원본 그대로** — 지급받은 SVG 값이라 팔레트에 맞춰 바꾸지 않았습니다.
- **예전 레이아웃 컴포넌트(`AppShell`·`AppHeader`·`SideTabs`·`MyPageButton`·`AuthBrandPanel`)를 지우지 않음** — 지금 화면에서는 쓰지 않지만 디자인만 바꾸는 작업이라 파일은 남겼습니다.
- **후기 작성 폼 본문은 예전 색** — 명세가 상단 바만 Glow 로 바꾸라고 했습니다.
- **서비스/인증 색 토큰을 분리** — 값이 미묘하게 달라 덮어쓰면 다른 화면 색이 바뀝니다.

---

## 14. 다음에 할 일

- **인증** — 진짜 로그인 세션과 `/app` 접근 보호, 비밀번호 해싱, 소셜 로그인. 붙이면 `demoAccount.ts` 를 지우고 `내정보` 로그아웃도 세션 삭제로 바꿉니다.
- **진짜 저장소** — 인메모리 `reviewStore` 를 DB 로, 업로드를 스토리지로
- **회원가입 API** — 아이디 중복 확인, 피부 프로필 저장, **실제 인증 메일 발송·검증**(붙이면 `demoVerification.ts` 삭제)
- **비밀번호 규칙 화면 연결** — `passwordRule.hint` 문구와 `isPasswordValid` 는 만들어 두었지만 비밀번호 칸 아래 안내·빨강/초록 테두리는 아직 화면에 없음
- **정리 후보** — 재발송 대기를 없애면서 안 쓰게 된 `RESEND_COOLDOWN_SEC` · `getResendRemainingSec` · `emailVerify.resendIn`, 쓰지 않는 `passwordNeedsLetterAndDigit` 키
- **챗봇** — 메시지 전송과 응답
- **지도 / 재고** — 쇼핑 동선, 올리브영 재고
- **인기 순위 API** — 지금은 `appMock.ts` 더미
- **마이페이지 / 프로필 화면** — `내정보` 버튼의 진짜 목적지
- **외부 공개 배포** — Vercel 등. 서버 메모리 저장소부터 바꿔야 합니다.
- **화면 렌더링 테스트**
- **후기 작성 폼 본문 Glow 적용 여부 결정**, 사용하지 않는 예전 레이아웃 컴포넌트 정리
