# Routy Web — 로그인 · 회원가입

내 피부에 맞는 화장품을 가장 빠른 동선으로 살 수 있게 돕는 웹서비스의 프론트엔드입니다.
한국을 방문한 외국인 관광객이 주 사용자라 가입 단계에서 피부 타입과 알레르기 성분을 받고 4개 언어를 지원합니다.

현재 구현 범위는 **로그인 · 회원가입 · 제출 확인 화면**과 **서비스 화면 3개(인기 순위 · 후기 · 후기 작성)** 입니다. **서버 · DB · 인증은 아직 없습니다.**

- 상태: 명세 1~4단계 완료 (`../prompt/` 참고)
- 최종 확인: `npm test` 34개 통과 · `npm run build` 통과 · `npm run lint` 경고 없음 (2026-09-24)
- **데모 로그인: 아이디 `qwer` / 비밀번호 `12345`** → `/{locale}/app` 으로 이동합니다
- 저장소 구성: `prompt/` (원본 명세) + `routy-web/` (Next.js 앱)

---

## 0. clone 한 뒤 처음 할 일

```
git clone <이 저장소 주소>
cd <저장소 폴더>/routy-web
npm install
npm run dev
```

- **Node.js 20 LTS 이상**이 필요합니다. (Node 24 / npm 11 에서 동작 확인)
- `node_modules/` 와 `.next/` 는 저장소에 없습니다. `npm install` 이 다시 만듭니다.
- `next-env.d.ts` 가 없어도 Next 가 실행할 때 다시 만듭니다.
- 설치가 끝나면 `npm test` (30개 통과) 로 환경이 제대로 잡혔는지 먼저 확인하세요.

### 환경 변수

`.env.local` 은 **없어도 개발에 지장이 없습니다.** 같은 와이파이의 휴대폰으로 개발 서버를 열 때만 필요합니다.

```
cp routy-web/.env.example routy-web/.env.local     # PowerShell: copy
```

`DEV_LAN_ORIGIN` 에 **자기 PC 의 LAN IP** 를 적습니다(`ipconfig` 의 IPv4 주소). 비워 두면 `allowedDevOrigins` 설정 자체가 붙지 않습니다.

> 현재 API 키나 외부 서비스 토큰은 **하나도 없습니다.** 서버가 없어서 필요하지 않습니다.

### 키를 다룰 때의 규칙

`.env.local` 은 `.gitignore` 의 `.env*` 규칙으로 저장소에 올라가지 않습니다. 다만 **커밋되지 않는 것과 노출되지 않는 것은 다릅니다.** 나중에 서버와 API 를 붙일 때 아래를 지키세요.

1. **`NEXT_PUBLIC_` 접두사를 키에 붙이지 않습니다.** 이 접두사가 붙은 값은 빌드할 때 브라우저 JS 안에 그대로 박혀서, `.env.local` 이 커밋되지 않아도 사이트 방문자가 전부 볼 수 있습니다. 브라우저에 드러나도 상관없는 값에만 씁니다.
2. **키는 서버 코드에서만 읽습니다.** `'use client'` 파일에서 `process.env` 로 키를 읽어 외부 API 를 부르면 노출됩니다. route handler · server component · server action 에서만 읽으세요.
3. **`.env.example` 에는 진짜 값을 쓰지 않습니다.** 이 파일은 저장소에 올라갑니다. 키 이름과 설명만 적습니다.
4. **키를 실수로 커밋했다면 그 키는 폐기하고 새로 발급받습니다.** 커밋을 되돌려도 git 기록과 GitHub 캐시에 남습니다.

### 안 돌아갈 때

기기가 바뀌어 생기는 문제와 해결법은 [`docs/환경-체크리스트.txt`](docs/환경-체크리스트.txt) 에 따로 정리해 두었습니다.

---

## 1. 실행

PowerShell 에서 한 줄씩 실행합니다. (Windows PowerShell 은 `&&` 를 지원하지 않습니다.)

```
npm install
npm run dev
```

브라우저에서 <http://localhost:3000> 을 열면 언어에 맞는 로그인 화면(`/{locale}/login`)으로 이동합니다.

| 명령 | 하는 일 |
| --- | --- |
| `npm run dev` | 개발 서버 (http://localhost:3000) |
| `npm run build` | 프로덕션 빌드 (타입 오류 확인 겸용) |
| `npm start` | 빌드 결과 실행 |
| `npm test` | vitest 단위 테스트 (30개, 약 0.5초) |
| `npm run lint` | ESLint (`next/core-web-vitals`) |

> **`npm run dev` 가 떠 있는 상태로 `npm run build` 를 돌리지 마세요.** `.next` 폴더가 덮어써져 개발 서버가 500을 냅니다. 빌드는 개발 서버를 끄고 하세요.

---

## 2. 기술 스택

| 패키지 | 버전 | 용도 |
|---|---|---|
| `next` | ^15.1.6 | App Router, `[locale]` 동적 세그먼트 |
| `react` / `react-dom` | ^19.0.0 | |
| `typescript` | ^5.7.0 | `strict: true` |
| `tailwindcss` | ^3.4.17 | 디자인 토큰이 `tailwind.config.ts` 에 있음 |
| `next-intl` | ^4.14.6 | 경로 접두사 방식 다국어 라우팅 |
| `zustand` | ^5.0.15 | 온보딩 상태 머신 + 폼 값 보존 |
| `react-hook-form` + `@hookform/resolvers` | ^7.88.0 / ^5.9.1 | 폼 제어 |
| `zod` | ^4.6.5 | 입력 검증 (오류를 **번역 키**로 반환) |
| `framer-motion` | ^11.18.0 | 진입 페이드인, 토스트 |
| `@tabler/icons-react` | ^3.26.0 | 아이콘 |
| `clsx` | ^2.1.1 | 클래스 결합 |
| `vitest` | ^5.0.1 | 순수 로직 테스트 (DOM 없음) |

**명세에 없는 라이브러리는 임의로 추가하지 않습니다.** 서버 패키지(`prisma`, `bcryptjs` 등)는 설치하지 않습니다.

---

## 3. 지원 언어

| 코드 | 언어 | 칩 표기 | 경로 예시 |
| --- | --- | --- | --- |
| `en` | English | English | `/en/login` |
| `ja` | 日本語 | 日本語 | `/ja/login` |
| `zh-CN` | 简体中文 | 简体 | `/zh-CN/login` |
| `ko` | 한국어 | 한국어 | `/ko/login` |

- 기본 언어는 `en`, 라우팅은 `localePrefix: 'always'` 라 항상 접두사가 붙습니다.
- 최초 진입 시 **쿠키 `NEXT_LOCALE`(1년) → `Accept-Language` 헤더 → `en`** 순으로 결정합니다. (`src/middleware.ts`)
- 언어 칩을 누르면 `router.replace(pathname, { locale })` 로 **경로만** 바뀝니다. 입력값과 온보딩 선택은 zustand 스토어에 있어 유지됩니다. 뒤로가기 기록에 언어 전환이 쌓이지 않도록 `replace` 를 씁니다.
- 번역 키가 빠지면 `en` 문구로 폴백하고, 개발 환경에서만 콘솔에 어떤 키가 비었는지 경고합니다. (`src/i18n/request.ts`)
- 简体 글리프를 위해 `Noto Sans SC` 를 폰트 fallback 에 넣어 두었습니다.

---

## 4. 폴더 구조

```
<저장소 루트>/
  prompt/                       이 프로젝트를 만든 4단계 명세 (13장 참고)
    routy-1-setup.md            셋업 + 디자인 토큰 + 공통 컴포넌트
    routy-2-screens.md          로그인·회원가입 화면 조립
    routy-3-inputs.md           입력 동작 + zustand + zod + vitest
    routy-4-i18n.md             next-intl 라우팅 + /welcome + 반응형·접근성
  routy-web/
    messages/                   en, ja, zh-CN, ko 번역 JSON (각 169줄, 키 구조 동일)
    public/routy-logo.svg       로고 원본 (RoutyMark.tsx 가 인라인으로 옮겨 씀)
    docs/파일-안내.md            파일 하나하나의 역할 상세 안내
    src/
      app/
        globals.css             폰트 로드 + ui-transition / dimmed / touch-target
        [locale]/
          layout.tsx            html lang, NextIntlClientProvider, 언어별 metadata
          page.tsx              /{locale} → /{locale}/login 리다이렉트
          login/page.tsx        로그인 폼, 소셜 버튼(토스트만), 언어 칩
          signup/page.tsx       회원가입 폼 + 온보딩 진입 버튼 2개
          welcome/page.tsx      제출 값 확인용 임시 화면
      components/
        auth/                   AuthShell, AuthBrandPanel, AuthTabs, OnboardingFields, RoutyMark
        ui/                     Button, Input, Select, Chip, SkinTypeCard,
                                Collapse, PhotoSlot, Tabs, LanguageSwitcher
      i18n/
        routing.ts              LOCALES, DEFAULT_LOCALE, LOCALE_LABELS, HTML_LANG, 쿠키 설정
        navigation.ts           언어 접두사를 붙여 주는 Link / redirect / useRouter / usePathname
        request.ts              메시지 로드 + en 폴백 + 누락 키 경고
        types.ts                국가·나이대·피부타입·성분 코드 값 (문구 없음)
      lib/validation/auth.ts    zod 스키마 (오류를 번역 키로 반환)
      stores/
        signupStore.ts          온보딩 상태 머신 + dim 셀렉터 4줄
        authFormStore.ts        언어 전환 시 폼 입력값 보존
      middleware.ts             언어 협상과 리다이렉트
```

파일 하나하나가 무슨 일을 하는지는 [`docs/파일-안내.md`](docs/파일-안내.md) 에 더 자세히 정리해 두었습니다.

---

## 5. 디자인 시스템

### 색 (`tailwind.config.ts`)

```
pink   700 #8F4F66 / 600 #C85D82 / 400 #E598B0 / 200 #F1DDE4 / 100 #F7E7EC / 50 #FBF2F5
ink    900 #1E2230 / 700 #5F5E5A / 500 #84808A / 400 #9A94A0
line       #E7E2E5      lineSoft #EFEBEC
green  700 #0C4F3F / 600 #166B57 / 50 #E3F1EC
brandBlack #111111      danger  #D64545   ← 오류 문구용으로 추가한 색
boxShadow.soft = 0 8px 32px rgba(75,21,40,.06)
```

### 서비스 화면 색 (같은 `tailwind.config.ts`, 별도 팔레트)

```
brand  DEFAULT #D4537E / deep #4B1528 / soft #99506F / line #E7B9CB
blush  50 #FDF2F6 (패널 배경) / 100 #FBEAF0 (강조 카드·선택 칩)
mint   50 #E1F5EE / 600 #1D9E75 (재고 있음) / 700 #0F6E56
mist   DEFAULT #F7F4F5 (카드·버튼 보조) / tint #FBF9FA (작성자 정보 컨테이너)
edge   DEFAULT #EFEBEC (테두리) / soft #F2EEEF (구분선)
ghost      #C9C4CC   눈에 띄지 않아야 하는 회색 (챗봇 placeholder)
starEmpty  #E7DDE0   빈 별
pastel blush/mint/sand/lilac  제품 아이콘·프로필 원에 돌려 쓰는 파스텔
```

인증 화면의 `pink`·`green` 과 값이 미묘하게 달라(`#C85D82` vs `#D4537E`) **덮어쓰지 않고 따로 뒀습니다.** 인증 화면은 `pink-*`, 서비스 화면은 `brand`/`blush`/`mint` 를 씁니다. 화면 코드에 hex 를 직접 쓰지 않습니다.

- **pink-600 이 메인 액션 색**이고, green 은 알레르기 필터 표시에만 씁니다.
- `danger` 는 원래 팔레트에 없었지만 3단계의 "빨간 오류 문구" 때문에 하나만 추가한 것입니다.
- 칩·카드의 비선택 배경 `#F7F4F5`, 온보딩 아이콘 배지 `#F3D6DF`, 작성하기 텍스트 `#5B2436`, PhotoSlot 점선 `#E0B9C6` / 배경 `#F7ECF0` 은 토큰이 아니라 직접 값으로 들어가 있습니다.

### 폰트

- 본문: **Pretendard** (`globals.css` 상단에서 `cdn.jsdelivr.net` 으로 `@import`)
- 워드마크 `Routy` 만: **Poppins 700** (`font-wordmark`). 다른 곳에는 절대 쓰지 않습니다.
- 두 폰트 모두 CDN 링크라 **인터넷 연결이 없으면 시스템 폰트로 떨어집니다.**

### 공통 규칙

- 모든 버튼 텍스트 `font-weight: 700`
- **dim 은 `disabled` 가 아닙니다.** `opacity .62` + `grayscale(.15)` 인 시각 효과일 뿐이라 버튼은 여전히 눌립니다. (`.dimmed`)
- 포커스 링: 2px pink-400, offset 2px. 키보드 포커스에서 반드시 보입니다.
- 클릭 가능한 요소는 전부 `button` 태그. `div` 에 `onClick` 을 붙이지 않습니다.
- 선택 상태는 `aria-pressed`, 접힘은 `aria-expanded` + `aria-controls`, 탭은 `role="tab"` + `aria-selected`.
- 모션은 150~250ms ease-out. 바운스나 과한 애니메이션은 쓰지 않습니다.
- 금지: 이모지, 그라데이션 배경, 네온, 글래스모피즘, 하트·반짝이 클리셰.

### 치수는 `className` 이 아니라 prop 으로

Tailwind 는 **클래스를 쓴 순서가 아니라 생성된 CSS 순서로 이깁니다.** `className="h-[54px]"` 로 기본 높이를 덮어쓰려 하면 기본값이 이깁니다. 그래서 `Button` 은 `size`, `Chip` 은 `compact` 같은 prop 으로 치수를 고릅니다. 새 치수가 필요하면 컴포넌트 안의 `SIZE` 표에 추가하세요.

| 컴포넌트 | 치수 |
|---|---|
| `Button` | `md` 48px / rounded 11px / 15px · `cta` 54px / rounded 12px / 17px |
| `Input`, `Select` | 48px / rounded 11px / 15px, 라벨 13.5px bold, 오류 13px |
| `Chip` | 38px / rounded-full / 14.5px bold, `compact` 는 좌우 패딩 축소 |
| `SkinTypeCard` | rounded 14px, 제목 15px bold + 설명 12.5px |
| `Tabs` | 컨테이너 rounded 11px / padding 4px, 활성 탭 흰 배경 + pink-600 |
| `PhotoSlot` | rounded 14px, 기본 `aspect-[4/3]`, 브랜드 패널에서는 높이 300px |

> 1단계 명세의 원래 치수는 입력 34px · CTA 38px · 작은 칩이었지만, 모바일 터치 타깃 44px 확보(4단계)와 실제 화면 밀도에 맞춰 현재 값으로 키웠습니다. 되돌리려면 각 컴포넌트의 `SIZE`/클래스만 고치면 됩니다.

### `globals.css` 유틸리티 3개

| 클래스 | 하는 일 | 왜 CSS 에 직접 썼는가 |
|---|---|---|
| `ui-transition` | 색 전환 150ms + dim 전환 130ms | `transition` 단축 속성은 뒤 선언이 앞을 통째로 덮어써서, 한 선언에 모아야 둘 다 작동함 |
| `dimmed` | `opacity .62` + `grayscale(.15)` | 토글할 때 되돌아오는 애니메이션도 나와야 해서 base 에 전환을 둠 |
| `touch-target` | 640px 이하에서 `min-height: 44px` | 모바일 터치 타깃 확보 |
| `hover-fade` | `cursor: pointer` + hover 시 `opacity .6` (0.15s) | 서비스 화면의 유일한 hover 표현. 터치 기기에서는 hover 가 남지 않도록 `@media (hover: none)` 로 되돌림 |

---

## 6. 화면 명세

### `/{locale}` → `/{locale}/login` 리다이렉트

### `/{locale}/login`

좌: `AuthBrandPanel` / 우: 폼 (1024px 이상에서 50:50 2단)

탭 스위처 → 타이틀·서브카피 → **아이디** → 비밀번호(눈 버튼) → `로그인 상태 유지` 체크박스 + `비밀번호 찾기` → CTA `로그인` → **데모 계정 안내** → 구분선 `또는` → 소셜 3개(Google / LINE / WeChat, outline) → 언어 칩 4개 → `계정이 없으신가요? 회원가입`

- 소셜 버튼과 비밀번호 찾기는 **준비 중 토스트만** 띄웁니다. 2.2초 후 사라지고 `aria-live="polite"` 로도 읽힙니다.
- **로그인 화면에는 온보딩(피부 타입 · 알레르기 · 설문)이 들어가지 않습니다.**
- 제출 시 `src/lib/auth/demoAccount.ts` 의 값과 비교합니다. **아이디 `qwer` / 비밀번호 `12345`**
  - 일치 → `console.log` + `sessionStorage['routy.draftLogin']`(비밀번호는 저장하지 않음) → `/{locale}/app`
  - 불일치 → 비밀번호 칸 아래에 `아이디 또는 비밀번호가 올바르지 않습니다` 표시 후 포커스 이동
- **진짜 인증이 아닙니다.** 클라이언트에서 값만 비교하므로 빌드 결과에 이 계정이 그대로 들어갑니다. 서버가 붙으면 `demoAccount.ts` 를 지웁니다.
- 아이디는 이메일 형식을 요구하지 않습니다(가입은 이메일, 로그인은 아이디).

### `/{locale}/signup`

탭 스위처 → 타이틀 → 이메일 / 비밀번호 / (국가 · 나이대 2분할) → **온보딩 진입 영역** → (펼치면) 온보딩 필드 → 언어 칩 → CTA `가입하고 시작하기` → 하단 안내 문구

**온보딩 진입 영역이 이 화면의 핵심입니다.**

- 한 줄에 버튼 두 개: 좌측(flex-1) `피부타입 및 알레르기 성분 작성하기`, 우측(고정폭) `건너뛰기`
- 작성하기: 배경 pink-50, 보더 pink-200, rounded 12px, 좌측 32px sparkles 배지, 우측 chevron-down(펼치면 180도 회전)
- 건너뛰기: 흰 배경 + line 보더 / `SKIPPED` 일 때 pink-600 배경 + 흰 텍스트
- **기본 상태에서 피부 타입과 알레르기 입력란은 보이지 않습니다.** 작성하기를 눌러야 펼쳐집니다.
- **상호 배타 dim** — 규칙은 7장.

펼쳐진 영역 (`OnboardingFields.tsx`)

- **피부 타입** 4분할 — 건성(당김·각질) / 지성(번들거림·모공) / 복합성(T존만 유분) / 중성(변화 적음). 설명은 `세안 후 30분 뒤 피부 상태를 떠올려 보세요`
  - **자가진단 설문은 절대 넣지 않습니다.** 선택지 4개와 건너뛰기만 제공합니다.
- **민감성** — 칩 `민감성도 있어요` + 옆 설명. 피부 타입과 독립된 토글입니다.
- **알레르기·기피 성분** — 다중 선택 칩(향료 / 에센셜 오일 / 파라벤류 / 에탄올 / 실리콘) + `기타 +`
  - `기타 +` 를 누르면 직접 입력 필드가 열리고, **엔터를 치면 칩으로 추가**, 칩의 x 로 삭제합니다.
  - 직접 추가한 칩은 `button` 안에 `button` 을 넣을 수 없어 `Chip` 컴포넌트를 쓰지 않고 `li` + 삭제 버튼으로 따로 짰습니다.

제출하면 아래 객체를 `console.log` → `sessionStorage['routy.draftSignup']` → `/welcome`.

```
{ locale, email, password, countryCode, ageBand,
  onboardingMode, skinType, isSensitive, presetAvoided, customAvoided }
```

제출 직후 `setSignupField('password', '')` 로 **평문 비밀번호를 메모리에서 지웁니다.**

### `/{locale}/welcome`

`sessionStorage['routy.draftSignup']` 를 읽어 이메일 · 피부 타입 · 민감성 · 알레르기를 칩으로 보여주는 **임시 확인 화면**입니다. 상단에 `입력 확인용 임시 화면입니다` 배지가 있습니다.

- 건너뛰기로 왔으면(`onboardingMode === 'SKIPPED'`) 프로필 칩 없이 안내 문구만 나옵니다.
- 저장된 값이 없으면(새로고침 등) 빈 상태 안내와 회원가입 링크를 보여줍니다.
- 읽은 값은 그대로 믿지 않고 `SKIN_TYPE_CODES` / `ALLERGEN_CODES` 로 걸러서 씁니다.
- 나중에 홈 피드로 교체될 페이지입니다.

### `/{locale}/app` — 메인 (인기 순위)

로그인 성공 후 도착하는 화면입니다. 헤더 + 좌측 40% / 우측 60% 2컬럼.

- 헤더(3개 화면 공통): 로고 + `Routy` + `My Page` 버튼 / (빈 공간) / 현재 언어 표시 + 원형 프로필 버튼
- 좌측: `인기 순위` · `후기` 탭 → 기준 문구 → 카테고리 칩 3개(가로 스크롤) → 순위 리스트 4개(순위·썸네일 자리·제품명·가격+특징·재고 매장 수/품절) → `순위 전체 보기`
  - 1위만 연핑크(`blush-100`)로 강조, 재고 수는 그린 / 품절은 브랜드 컬러
- 우측: 챗봇 패널 — 빈 대화 영역(`flex-1` + `overflow-y-auto`), 하단 고정 입력창 + 원형 전송 버튼, 우측 하단 플로팅 버튼 2개(`저장한 지도` · `지도`)

### `/{locale}/app/reviews` — 후기

헤더와 우측 챗봇 패널은 메인 화면과 **같은 컴포넌트**를 재사용합니다. 좌측만 다릅니다.

- `후기` 탭 활성 → 제품명 + 후기 개수 → 국가 필터 칩(전체·일본·중국·한국, `전체`만 브랜드 배경) → 후기 카드 3개 → `후기 작성`
  - 국기 아이콘은 아직 넣지 않았습니다
- 후기 카드: 프로필 원 + `피부타입 · 연령대 · 국가` + 별 5개와 점수 + `날짜 · 사용기간 · 구매 인증` + 본문 + 성분 태그 + 구분선

### `/{locale}/app/reviews/new` — 후기 작성

좌우 분할 없이 세로 한 컬럼 폼입니다.

- `← 후기 목록으로` → 제목 + 대상 제품명 → 별점 5개 → 본문 `textarea` → 사진 첨부 박스 → 작성자 정보(이름·국가·피부타입, `disabled`) → `취소` + `등록하기`(2배 너비)

> **이 세 화면은 배치(1단계)·스타일(2단계)·프런트엔드 인터랙션(3단계)까지 끝난 상태입니다.**
>
> | 동작함 | 아직 안 함 |
> | --- | --- |
> | 탭 전환(스크롤도 상단으로 초기화) | 챗봇 응답 (입력·전송 버튼은 그대로 비어 있음) |
> | 국가 필터 — **서버 파라미터로 재조회** | 지도 · 저장한 지도 |
> | 후기 개수·평균 별점 (API 응답 값) | 카테고리 필터(선크림·토너·크림) |
> | `더 보기` 페이지네이션 · 로딩 스켈레톤 · 실패 시 재시도 | 순위 전체 보기 · My Page · 프로필 |
> | 후기 등록 (별점·본문 20자 검사 → 목록 최상단 반영) | |
> | 사진 업로드 (장당 10MB · 최대 5장 · 실패 시 재시도) | |
> | 작성자 정보 프로필 API 자동 연동 (비활성 유지) | |
>
> 인기 순위 목록만 아직 API 가 없어 `src/lib/mock/appMock.ts` 의 더미를 씁니다.

### 서비스 화면의 디자인 규칙 (인증 화면과 다릅니다)

서비스 화면은 **화면 전체를 채웁니다.** 후기 작성 폼만 한 컬럼이라 760px 로 가운데 모읍니다.

2단계 명세의 치수(칩 26px, 폰트 9~11.5px 등)는 프로토타입의 800px 카드 기준이라 전체 화면에서는 너무 작아 보여서, **비율을 유지한 채 약 1.2배로 키웠습니다.** 색·라운드 비율·hover 규칙은 명세 그대로입니다. 명세 수치로 되돌리려면 아래 표의 값만 낮추면 됩니다.

| 항목 | 명세(800px 카드) | 현재(전체 화면) |
| --- | --- | --- |
| 보조 정보 | 9~11.5px | 11~13px |
| 본문 | 11.5~13px | 13.5~14px |
| 화면 제목·로고 | 16~17px | 21~22px |
| 칩 | 26px / 좌우 11px | 32px / 좌우 14px |
| My Page 버튼 | 28px / 좌우 14px / 라운드 10px | 34px / 좌우 18px / 라운드 11px |
| 제품 아이콘 | 32px / 라운드 7px | 40px / 라운드 9px |
| 프로필 원 | 28px | 34px |

라운드는 카드 8~11px, 칩은 완전한 알약, 원형 버튼 50% 그대로입니다.

**hover 표현은 `hover-fade` 하나뿐입니다.** 모든 버튼과 링크가 `opacity: .6` + `transition .15s` 만 씁니다. 배경이 진해지거나 그림자가 생기는 hover 는 이 화면들에 넣지 않습니다(`src/components/app/ui/appStyles.ts` 의 `APP_TAP`). 인증 화면은 기존대로 `hover:bg-*` 를 씁니다.

### 반응형

- 브레이크포인트 **640 / 1024**
- 1024px 이하: 좌측 브랜드 패널이 위로 접힘 (`grid-cols-1 lg:grid-cols-2`). 서비스 화면도 같은 기준에서 2컬럼이 위아래로 쌓입니다
- 640px 이하: 플로팅 초록 카드 숨김, PhotoSlot 을 16:9(`aspect-video`)로 축소, 모든 터치 타깃 최소 44px
- 브랜드 블록은 `lg` + `min-height:800px` 일 때만 패널 상단에 `absolute` 로 고정합니다. 창이 낮으면 일반 흐름으로 돌아가 사진과 겹치지 않습니다.

---

## 7. 온보딩 상태 머신 (`src/stores/signupStore.ts`)

```
onboardingMode : IDLE | WRITING | SKIPPED
skinType       : DRY | OILY | COMBINATION | NORMAL | null
isSensitive    : boolean
presetAvoided  : AllergenCode[]
customAvoided  : string[]
```

| 액션 | 동작 |
|---|---|
| `openOnboarding()` | `WRITING` 으로 펼침 |
| `closeOnboarding()` | `IDLE` 로 접음. **고른 값은 남습니다** |
| `skipOnboarding()` | `SKIPPED` ↔ `IDLE` 토글. **`SKIPPED` 가 되면 skinType · isSensitive · 성분 선택을 전부 비웁니다** (제출 시 빈 값으로 나가야 하므로) |
| `selectSkinType(type)` | 단일 선택 |
| `toggleSensitive()` | 피부 타입과 독립 토글 |
| `togglePreset(key)` / `addCustom(name)` / `removeCustom(name)` | 성분. `addCustom` 은 `trim` 후 빈 값과 중복을 무시 |
| `reset()` | 전부 초기값으로 |

**dim 은 전부 파생 값입니다.** 클릭 핸들러에서 클래스를 직접 붙이지 않고 아래 셀렉터만 씁니다.

| 셀렉터 | 언제 흐려지는가 |
|---|---|
| `selectSkipDim` | `mode === 'WRITING'` → 건너뛰기가 흐려짐 |
| `selectWriteDim` | `mode === 'SKIPPED'` → 작성하기가 흐려짐 |
| `selectSkinTypeCardDim(type)` | `skinType !== null && skinType !== type` → 고르지 않은 카드 3개 |
| `selectSensitiveDim` | `skinType !== null && !isSensitive` → 민감성 버튼. 직접 누르면 풀림 |
| `selectIsExpanded` | `mode === 'WRITING'` (dim 이 아니라 펼침 여부) |

### `authFormStore.ts` — 언어 전환 시 입력값 보존

언어 칩을 누르면 `/en/signup` → `/ja/signup` 으로 라우트가 바뀌며 페이지 컴포넌트가 **다시 마운트**되고 react-hook-form 내부 state 가 사라집니다. 그래서 키를 누를 때마다 값을 이 모듈 단위 스토어에 적어 두고, 다시 그려질 때 `defaultValues` 로 되살립니다. 제출이 끝나면 비밀번호는 지웁니다.

---

## 8. 입력 검증 (`src/lib/validation/auth.ts`)

**zod 스키마는 오류 문구가 아니라 번역 키를 내보냅니다** (예: `emailInvalid`). 화면에서 `auth.errors[key]` 로 문구를 찾기 때문에, 언어를 바꾸면 오류 문구도 함께 바뀝니다.

| 대상 | 규칙 | 오류 키 |
|---|---|---|
| 이메일 | `trim` 후 필수 + 정규식 `^[^\s@]+@[^\s@]+\.[^\s@]{2,}$` | `emailRequired`, `emailInvalid` |
| 비밀번호(회원가입) | 8자 이상, 영문·숫자 각 1자 이상 | `passwordTooShort`, `passwordNeedsLetterAndDigit` |
| 비밀번호(로그인) | 있는지만 확인 (기존 비밀번호로 못 들어오면 안 되므로) | `passwordRequired` |
| 국가 / 나이대 | 비어있지 않음 | `countryRequired`, `ageBandRequired` |
| 직접 입력 성분 | 2~40자, 중복 불가, 최대 10개 | `customTooShort`, `customTooLong`, `customDuplicate`, `customTooMany` |
| 온보딩 값 | **검사하지 않음** (전부 선택 사항) | — |

- zod 내장 `email()` 을 쓰지 않고 직접 정규식을 둡니다. 버전이 올라가도 결과가 변하지 않게 하기 위함입니다.
- 오류는 필드 아래 13px `danger` 텍스트로 보여주고 `aria-describedby` + `role="alert"` 로 연결합니다. 비어 있어도 `<p>` 를 DOM 에 남겨 둬야 나중에 채워진 문구를 스크린리더가 읽습니다.
- `checkCustomAvoided(existing, candidate)` 는 칩 추가 전에 한 번 거르고, 통과하면 `null`, 걸리면 번역 키를 돌려줍니다.

---

## 9. 문구 관리 (`messages/*.json`)

**화면에 보이는 모든 글자가 여기 있습니다. 코드에는 글자를 쓰지 않습니다.**

4개 파일(`en` / `ja` / `zh-CN` / `ko`)은 **키 구조가 완전히 같습니다(각 169줄).**

```
common          wordmark, languageLabel, tabs.*, brand.{headline[], subcopy[], photoHint, badge.*},
                passwordShow, passwordHide
auth.login      title, subtitle, fields.*, remember, forgot, cta, dividerOr, social.*,
                soonToast, noAccount, toSignup
auth.signup     title, subtitle, fields.*, countries.*, ageRanges.*, onboarding.{open,skip},
                skinType.{label,help,options.*}, sensitive.*, allergy.*, cta, notice
auth.errors     오류 문구 11개 (8장의 키와 1:1)
welcome         temporaryNotice, title, body, *Label, noneSelected, skippedNotice,
                emptyTitle, emptyBody, toSignup, back
```

- `brand.headline` 과 `brand.subcopy` 는 **문자열 배열**이고 줄바꿈 단위로 `<span class="block">` 에 들어갑니다. `t.raw()` 로 읽습니다.
- **문구를 바꾸려면 4개 파일을 같이 고쳐야 합니다.** 한 파일에만 키를 추가하면 다른 언어에서는 영어가 나오고, 개발 중 콘솔에 어떤 키가 비었는지 경고가 찍힙니다.
- 화면 코드에서는 `next/link` / `next/navigation` 대신 반드시 **`@/i18n/navigation`** 에서 가져와야 이동할 때 언어가 유지됩니다.

---

## 10. 테스트

| 파일 | 확인하는 것 | 개수 |
|---|---|---|
| `src/stores/signupStore.test.ts` | 온보딩 상태 전이, 접을 때 값 유지 / 건너뛸 때 값 초기화, dim 규칙 4줄 | 22 |
| `src/lib/validation/auth.test.ts` | 이메일·비밀번호 경계값, 성분 중복·길이·개수 제한 | 8 |

`npm test` 로 돌립니다. 화면을 렌더링하지 않는 순수 로직 테스트라 빠릅니다(약 0.5초). `vitest.config.mts` 에서 `environment: 'node'` 와 `@` 별칭을 직접 지정합니다.

---

## 11. 접근성 체크리스트

- 모든 입력에 `label`. placeholder 를 라벨 대용으로 쓰지 않습니다.
- 선택 상태 `aria-pressed`, 접힘 `aria-expanded` + `aria-controls`, 탭 `role="tablist"/"tab"` + `aria-selected`
- 탭은 roving tabindex — 좌우/상하 화살표, Home, End 로 이동합니다.
- `Collapse` 는 접힌 동안 내부를 `inert` 로 막습니다. 안 하면 Tab 이 화면에 없는 버튼으로 들어갑니다.
- 오류는 `aria-describedby` + `role="alert"`
- dim 은 `disabled` 가 아니므로 키보드로 계속 도달합니다(의도된 동작).
- 키보드만으로 모든 요소를 조작할 수 있고, 탭 순서는 위에서 아래입니다.

---

## 12. 아직 서버가 없습니다

**인증과 데이터베이스는 아직 없습니다.** 후기·프로필·이미지 업로드는 Next 의 route handler(`src/app/api/*`)로 붙어 있지만, 저장소가 서버 메모리(`src/server/reviewStore.ts`)라 서버를 재시작하면 초기화됩니다.

- 회원가입·로그인 버튼은 값을 `console.log` 로 찍고 `sessionStorage` 에 넣은 뒤 이동합니다.
- 비밀번호는 평문 그대로 다루며 **어디에도 전송하지 않습니다.** 제출 후 스토어에서 지워지고, 새로고침하면 사라집니다.
- 이메일 중복 확인처럼 서버가 필요한 검증은 하지 않습니다.
- 소셜 로그인 버튼과 비밀번호 찾기는 토스트만 띄웁니다.

## API

| 메서드 | 경로 | 하는 일 |
| --- | --- | --- |
| `GET` | `/api/reviews?productId=&country=&offset=&limit=` | 후기 목록. `country` 를 주면 **서버에서** 거른다. 응답에 `total`·`averageScore`·`hasMore` 포함 |
| `POST` | `/api/reviews` | 후기 등록. 별점 1~5, 본문 20자 이상을 서버도 검사하고 어기면 `422` |
| `GET` | `/api/profile/me` | 로그인 사용자 프로필. 미등록이면 `{ profile: null }` |
| `POST` | `/api/uploads` | 이미지 업로드(multipart). 이미지가 아니면 `415`, 10MB 초과면 `413` |
| `GET` | `/api/uploads/{id}` | 업로드된 이미지 바이트 |

화면은 `fetch` 를 직접 부르지 않고 **`src/lib/api/index.ts` 의 `reviewApi` · `profileApi` · `uploadApi`** 만 씁니다. 실제 백엔드가 생기면 이 파일의 `BASE` 와 함수 안쪽만 바꾸면 화면 코드는 그대로입니다.

저장소는 `src/server/reviewStore.ts` 의 인메모리 구현입니다. DB 가 붙으면 이 파일의 함수 본문만 쿼리로 바꾸면 됩니다.

### 다음에 붙일 것

- **진짜 저장소** — 인메모리 `reviewStore` 를 DB 로, 업로드를 S3 등 스토리지로
- **회원가입 API** — 이메일 중복 확인, 비밀번호 해싱, 피부 프로필 저장
- **인증** — 로그인 세션과 소셜 로그인(Google · LINE · WeChat) 실제 연동
- **추천 엔진** — AI 챗봇 추천, 근처 매장 재고 조회, 최단 쇼핑 루트 계산
- **`/welcome` 교체** — 임시 확인 화면을 홈 피드로
- **사진** — `AuthBrandPanel` 의 `PhotoSlot` 에 실제 매장·제품 사진 연결 (`src` 하나만 넘기면 바로 반영)

---

## 13. 원본 명세 (`../prompt/`)

이 프로젝트는 아래 4개 md 를 순서대로 실행해 만들었습니다. **같은 결과를 다시 만들거나 규칙을 확인할 때 이 파일들이 기준입니다.**

| 파일 | 단계 | 내용 |
|---|---|---|
| `routy-1-setup.md` | 1 | Next.js 생성, `.gitattributes`, 폰트, 디자인 토큰, 공통 컴포넌트 9개, 확인용 `kitchen-sink` 페이지 |
| `routy-2-screens.md` | 2 | 브랜드 패널, `/signup`·`/login` 조립, 온보딩 진입 영역과 상호 배타 dim, 4개 언어 문구 준비 |
| `routy-3-inputs.md` | 3 | 진짜 `input`/`select`, zustand 스토어, zod 검증, 제출 동작, vitest |
| `routy-4-i18n.md` | 4 | next-intl 라우팅, `/welcome`, 반응형, 접근성, kitchen-sink 삭제, README 정리 |

명세와 현재 코드가 다른 점(의도한 변경)

1. **`kitchen-sink` 페이지는 4단계 지시대로 삭제**되었습니다.
2. **컴포넌트 치수를 키웠습니다** — 1단계의 34/38px 계열에서 현재 48/54px 계열로. 모바일 44px 터치 타깃과 화면 밀도 때문입니다.
3. **`danger` 색 추가** — 3단계의 빨간 오류 문구용. 기존 팔레트에 빨강이 없었습니다.
4. **메시지 파일 위치** — 명세는 `src/i18n/messages/`, 실제는 프로젝트 루트 `messages/` (next-intl 관례).
5. **`closeOnboarding()` 추가** — 3단계 액션 목록에는 없었지만 작성하기를 다시 눌러 접는 동작에 필요합니다. 건너뛰기와 달리 값을 지우지 않습니다.
