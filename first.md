# Routy 코드 설명서

이 문서는 저장소 `realyoon/Routy_website` 의 코드를 **설명 + 전문(全文) 수록** 방식으로 정리한 것이다.

| 항목 | 값 |
| --- | --- |
| 작성일 | 2026-10-05 |
| 기준 커밋 | `6039b21` (`main`, `origin/main` 과 동일) |
| 검증 상태 | `npm test` 47개 통과 · `npm run build` 31개 페이지 · `npm run lint` 경고 없음 |
| 실행 환경 | Node v24.21.0 / npm 11.19.0 (최소 Node 20 LTS) |

## 이 문서가 다루는 범위

요청받은 화면 5개와, 그 화면들이 실제로 쓰는 코드 전부다.

| # | 화면 | 주소 | 비고 |
| --- | --- | --- | --- |
| 1 | 로그인 | `/{locale}/login` | |
| 2 | 회원가입 | `/{locale}/signup` | 피부타입·알레르기 온보딩 포함 |
| 3 | 메인 | `/{locale}/app` | 헤더 + 좌측 패널 + 우측 챗봇의 **껍데기** |
| 4 | 인기 순위 | `/{locale}/app` | **메인 화면의 좌측 패널**. 별도 주소가 아니다 |
| 5 | 후기 목록 | `/{locale}/app/reviews` | 메인과 헤더·챗봇을 공유하고 좌측 패널만 교체 |

**3번과 4번은 같은 주소다.** `/{locale}/app` 이 `AppShell`(헤더·챗봇)에 `RankingPanel`(인기 순위)을 끼운 결과이고, `/{locale}/app/reviews` 는 같은 `AppShell` 에 `ReviewsPanel` 을 끼운 결과다. 그래서 아래에서는 공유 껍데기(6장)와 좌측 패널 2개(7·8장)를 나눠 설명한다.

문서 끝(11장)에 **코드 전문을 싣지 않은 파일** 목록과 그 이유를 적어 두었다. 후기 작성 화면·welcome 화면·테스트 3개가 거기 해당한다.

---

## 목차

1. [한눈에 보기](#1-한눈에-보기)
2. [전체 구조와 요청 흐름](#2-전체-구조와-요청-흐름)
3. [공통 기반 — 라우팅과 다국어](#3-공통-기반--라우팅과-다국어)
4. [공통 기반 — 디자인 토큰과 전역 CSS](#4-공통-기반--디자인-토큰과-전역-css)
5. [공통 기반 — UI 컴포넌트 · 상태 · 검증 · API · 서버](#5-공통-기반--ui-컴포넌트--상태--검증--api--서버)
6. [화면 1 — 로그인](#6-화면-1--로그인)
7. [화면 2 — 회원가입](#7-화면-2--회원가입)
8. [화면 3 — 메인(공유 껍데기)](#8-화면-3--메인공유-껍데기)
9. [화면 4 — 인기 순위](#9-화면-4--인기-순위)
10. [화면 5 — 후기 목록](#10-화면-5--후기-목록)
11. [문구(i18n) 구조 · 동작 범위 · 수록하지 않은 파일](#11-문구i18n-구조--동작-범위--수록하지-않은-파일)

---

## 1. 한눈에 보기

### 무엇을 만드는 서비스인가

내 피부에 맞는 화장품을 **가장 빠른 동선으로** 살 수 있게 돕는 웹서비스다. AI 챗봇 추천 · 근처 매장 재고 · 최단 쇼핑 루트가 핵심이고, 한국을 방문한 외국인 관광객이 주 사용자라서 가입 단계에서 피부 타입과 알레르기 성분을 받고 4개 언어(English / 日本語 / 简体中文 / 한국어)를 지원한다.

### 기술 스택

| 분류 | 사용 |
| --- | --- |
| 프레임워크 | Next.js 15 (App Router) + React 19 + TypeScript |
| 스타일 | Tailwind CSS v3 (색은 전부 `tailwind.config.ts` 토큰) |
| 다국어 | next-intl 4 (경로 접두사 방식 `/{locale}/...`) |
| 상태 | zustand (온보딩 상태 머신, 언어 전환 시 입력값 보존) |
| 폼·검증 | react-hook-form + zod (`@hookform/resolvers`) |
| 아이콘·모션 | @tabler/icons-react, framer-motion |
| 테스트 | vitest (순수 로직 47개) |

### 실행

```
cd routy-web
npm install
npm run dev
```

`http://localhost:3000` → 아이디 `qwer` / 비밀번호 `12345` 로 로그인하면 서비스 화면으로 들어간다.

| 명령 | 하는 일 |
| --- | --- |
| `npm run dev` | 개발 서버 (localhost:3000) |
| `npm run build` | 프로덕션 빌드 · 타입 오류 확인 겸용 |
| `npm start` | 빌드 결과 실행 |
| `npm test` | vitest 47개 |
| `npm run lint` | ESLint |

`.env.local` 은 없어도 된다. 같은 와이파이의 휴대폰으로 개발 서버를 열 때만 `DEV_LAN_ORIGIN` 에 PC 의 LAN IP 를 적는다. API 키나 외부 토큰은 현재 **하나도 없다.**

### 이 코드베이스를 읽을 때 알아야 할 5가지

1. **문구는 코드에 없다.** 화면에 보이는 모든 글자는 `messages/{en,ja,zh-CN,ko}.json` 에 있고 네 파일의 키 구조가 완전히 같다(각 180개).
2. **색도 코드에 없다.** hex 를 화면 코드에 직접 쓰지 않고 `tailwind.config.ts` 토큰만 쓴다. 인증 화면은 `pink-*`, 서비스 화면은 `brand`/`blush`/`mint` 로 **팔레트가 분리**돼 있다.
3. **화면은 `fetch` 를 직접 부르지 않는다.** `src/lib/api/index.ts` 의 `reviewApi`·`profileApi`·`uploadApi` 만 쓴다.
4. **이동은 `@/i18n/navigation` 으로 한다.** `next/link`·`next/navigation` 을 직접 쓰면 이동할 때 언어가 날아간다.
5. **인증과 DB 가 없다.** 로그인은 클라이언트에서 데모 계정과 값만 비교하고, 후기·프로필은 서버 메모리에 있어 재시작하면 초기화된다.

---

## 2. 전체 구조와 요청 흐름

### 폴더

```
<저장소 루트>/
  prompt/                       이 프로젝트를 만든 단계별 원본 명세 8개
  first.md                      이 문서
  login-page-도메인.txt          도메인 정의 (주소 체계·값 타입·상태 머신·검증 규칙)
  routy-web/
    messages/                   en, ja, zh-CN, ko 번역 JSON (각 180개 키)
    public/routy-logo.svg       로고 원본
    docs/파일-안내.md             파일별 역할
    docs/환경-체크리스트.txt       안 돌아갈 때 보는 문서
    tailwind.config.ts          색·폰트·그림자 토큰
    next.config.mjs             next-intl 플러그인 + allowedDevOrigins
    src/
      middleware.ts             언어 협상과 리다이렉트
      app/
        globals.css             폰트 로드 + ui-transition / dimmed / touch-target / hover-fade
        [locale]/
          layout.tsx            html lang, NextIntlClientProvider, 언어별 metadata
          page.tsx              /{locale}/login 으로 리다이렉트
          login/ signup/ welcome/
          app/                  메인 · app/reviews · app/reviews/new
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
```

### 브라우저 주소 → 화면까지

```
GET /
  → middleware.ts : 쿠키 NEXT_LOCALE → Accept-Language → 'en' 순으로 언어 결정
  → 307 /en
GET /en
  → app/[locale]/page.tsx : redirect('/login')
  → /en/login
GET /en/login
  → app/[locale]/layout.tsx  (html lang='en', 번역 메시지 주입)
  → app/[locale]/login/page.tsx
      AuthShell ─ 좌: AuthBrandPanel (로고·헤드라인·사진 자리)
                └ 우: AuthTabs + 입력 2개 + CTA + 소셜 3개 + 언어 칩
```

### 화면 → 데이터까지

```
ReviewsPanel (화면)
  └ reviewApi.list()            src/lib/api/index.ts   ← 화면이 아는 유일한 통로
      └ GET /api/reviews        src/app/api/reviews/route.ts
          └ listReviews()       src/server/reviewStore.ts  (인메모리, DB 자리)
```

이 세 칸이 분리된 이유는 교체 지점을 한 곳으로 묶기 위해서다. 실제 백엔드가 생기면 `lib/api/index.ts` 의 `BASE` 와 함수 안쪽만 바꾸면 화면 코드는 그대로고, DB 로 바꿀 때는 `reviewStore.ts` 의 함수 본문만 쿼리로 바꾸면 route handler 와 화면을 건드릴 필요가 없다.

### API 목록

| 메서드 | 경로 | 하는 일 |
| --- | --- | --- |
| `GET` | `/api/reviews?productId=&country=&offset=&limit=` | 후기 목록. `country` 를 주면 **서버에서** 거른다. 응답에 `items`·`total`·`averageScore`·`hasMore` |
| `POST` | `/api/reviews` | 후기 등록. 별점 1~5, 본문 20자 이상을 서버도 검사하고 어기면 `422` |
| `GET` | `/api/profile/me` | 로그인 사용자 프로필. 미등록이면 `{ profile: null }` |
| `POST` | `/api/uploads` | 이미지 업로드(multipart). 이미지가 아니면 `415`, 10MB 초과면 `413` |
| `GET` | `/api/uploads/{id}` | 업로드된 이미지 바이트 |

---

## 3. 공통 기반 — 라우팅과 다국어

### 3.1 언어 결정 규칙

- 주소는 항상 `/{locale}/...` 형태이고 `locale` 은 `en` · `ja` · `zh-CN` · `ko` 다 (`localePrefix: 'always'`).
- 결정 순서는 **쿠키 `NEXT_LOCALE` → `Accept-Language` → `en`**.
- 번역 키가 한 언어에 없으면 `en` 문구로 폴백하고, 개발 환경에서만 콘솔에 경고를 찍는다.
- `middleware.ts` 의 matcher 가 `api`·`_next`·정적 파일을 제외한다. 이것 때문에 `/api/*` 가 언어 접두사 없이 그대로 동작한다.

### 3.2 `src/i18n/routing.ts` — 언어 목록과 표기
```ts
import { defineRouting } from 'next-intl/routing';

export const LOCALES = ['en', 'ja', 'zh-CN', 'ko'] as const;

export type Locale = (typeof LOCALES)[number];

export const DEFAULT_LOCALE: Locale = 'en';

/** 언어 칩에 쓰는 표기. 각 언어의 자기 이름이라 번역 대상이 아니다. */
export const LOCALE_LABELS: Record<Locale, string> = {
  en: 'English',
  ja: '日本語',
  'zh-CN': '简体',
  ko: '한국어',
};

/** html lang 속성과 Accept-Language 협상에 쓰는 값. */
export const HTML_LANG: Record<Locale, string> = {
  en: 'en',
  ja: 'ja',
  'zh-CN': 'zh-CN',
  ko: 'ko',
};

export const routing = defineRouting({
  locales: LOCALES,
  defaultLocale: DEFAULT_LOCALE,
  // /ja/signup 처럼 항상 경로 접두사를 붙인다.
  localePrefix: 'always',
  // 쿠키 NEXT_LOCALE -> Accept-Language -> defaultLocale 순으로 고른다.
  localeDetection: true,
  localeCookie: {
    name: 'NEXT_LOCALE',
    maxAge: 60 * 60 * 24 * 365,
  },
});
```

`LOCALE_LABELS` 가 번역 파일이 아니라 코드에 있는 이유는 각 언어의 자기 이름(`日本語`)이라서 번역 대상이 아니기 때문이다. `HTML_LANG` 은 `<html lang>` 속성과 Accept-Language 협상에 쓴다.

### `src/i18n/navigation.ts` — 언어를 유지하는 Link·router

화면 코드가 `next/link`·`next/navigation` 대신 반드시 이 파일에서 꺼내 쓰는 것들이다. 이 래퍼가 현재 언어 접두사를 자동으로 붙여 준다.

```ts
import { createNavigation } from 'next-intl/navigation';
import { routing } from './routing';

/**
 * 언어 접두사를 자동으로 붙여 주는 Link / router.
 * 화면 코드에서는 next/link, next/navigation 대신 이쪽을 쓴다.
 */
export const { Link, redirect, usePathname, useRouter, getPathname } = createNavigation(routing);
```

### `src/i18n/request.ts` — 메시지 로딩과 en 폴백

요청마다 `en.json` 을 바닥에 깔고 해당 언어 값으로 덮는다(`withFallback`). 그래서 한 언어에 키가 빠져도 화면이 비지 않고 영어 문구가 남는다. `warnMissing` 은 개발 환경에서만 돌아 빠진 키와 구조가 어긋난 키를 콘솔에 알린다.

```ts
import { getRequestConfig } from 'next-intl/server';
import { hasLocale } from 'next-intl';
import { DEFAULT_LOCALE, routing } from './routing';
import type { Locale } from './routing';

type Tree = Record<string, unknown>;

/** en 을 바닥에 깔고 해당 언어 값으로 덮는다. 빠진 키는 en 문구가 그대로 남는다. */
function withFallback(base: Tree, override: Tree): Tree {
  const merged: Tree = { ...base };

  for (const [key, value] of Object.entries(override)) {
    const existing = merged[key];
    if (
      value &&
      typeof value === 'object' &&
      !Array.isArray(value) &&
      existing &&
      typeof existing === 'object' &&
      !Array.isArray(existing)
    ) {
      merged[key] = withFallback(existing as Tree, value as Tree);
    } else {
      merged[key] = value;
    }
  }

  return merged;
}

const isTree = (value: unknown): value is Tree =>
  Boolean(value) && typeof value === 'object' && !Array.isArray(value);

/** 폴백으로 메워진 키를 개발 중에만 알려 준다. */
function warnMissing(locale: Locale, base: Tree, override: unknown, path = '') {
  if (!isTree(override)) return;

  for (const [key, value] of Object.entries(base)) {
    const here = path ? `${path}.${key}` : key;
    const mine = override[key];

    if (mine === undefined) {
      console.warn(`[i18n] ${locale}: "${here}" 가 없어 en 문구로 대체했습니다.`);
      continue;
    }

    // 한쪽은 객체인데 다른 쪽은 문자열이면 구조가 어긋난 것이다.
    if (isTree(value) !== isTree(mine)) {
      console.warn(`[i18n] ${locale}: "${here}" 의 구조가 en 과 다릅니다.`);
      continue;
    }

    if (isTree(value)) warnMissing(locale, value, mine, here);
  }
}

export default getRequestConfig(async ({ requestLocale }) => {
  const requested = await requestLocale;
  const locale = hasLocale(routing.locales, requested) ? requested : DEFAULT_LOCALE;

  const base = (await import(`../../messages/${DEFAULT_LOCALE}.json`)).default as Tree;
  const own =
    locale === DEFAULT_LOCALE ? base : ((await import(`../../messages/${locale}.json`)).default as Tree);

  if (process.env.NODE_ENV === 'development' && locale !== DEFAULT_LOCALE) {
    warnMissing(locale, base, own);
  }

  return {
    locale,
    messages: withFallback(base, own),
  };
});
```

### `src/i18n/types.ts` — 코드 값과 오류 키

국가·나이대·피부타입·알레르기 성분의 **코드 값**과, zod 가 message 로 내보내는 **오류 키** 목록이다. 실제 문구는 여기 없고 `messages/*.json` 에만 있다.

```ts
/**
 * 화면에서 쓰는 코드 값들. 실제 문구는 messages/*.json 에만 있고
 * 여기에는 문구를 두지 않는다.
 */

export type CountryCode = 'jp' | 'kr' | 'cn' | 'tw' | 'us' | 'other';
export type AgeBandCode = 'teens' | '20s' | '30s' | '40s' | '50plus';
export type SkinTypeCode = 'DRY' | 'OILY' | 'COMBINATION' | 'NORMAL';
export type AllergenCode = 'fragrance' | 'essentialOil' | 'paraben' | 'ethanol' | 'silicone';

export const COUNTRY_CODES: CountryCode[] = ['jp', 'kr', 'cn', 'tw', 'us', 'other'];
export const AGE_BAND_CODES: AgeBandCode[] = ['teens', '20s', '30s', '40s', '50plus'];
export const SKIN_TYPE_CODES: SkinTypeCode[] = ['DRY', 'OILY', 'COMBINATION', 'NORMAL'];
export const ALLERGEN_CODES: AllergenCode[] = [
  'fragrance',
  'essentialOil',
  'paraben',
  'ethanol',
  'silicone',
];

export const DEFAULT_COUNTRY: CountryCode = 'jp';

/** zod 스키마가 message 로 내보내는 키. 실제 문구는 auth.errors 에서 찾는다. */
export type AuthErrorKey =
  | 'emailRequired'
  | 'emailInvalid'
  | 'userIdRequired'
  | 'invalidCredentials'
  | 'passwordRequired'
  | 'passwordTooShort'
  | 'passwordNeedsLetterAndDigit'
  | 'countryRequired'
  | 'ageBandRequired'
  | 'customTooShort'
  | 'customTooLong'
  | 'customDuplicate'
  | 'customTooMany';
```

### `src/middleware.ts` — 언어 협상

next-intl 미들웨어를 `routing` 설정 그대로 쓴다. matcher 가 `api` 를 제외하는 것이 중요하다. 빼지 않으면 `/api/*` 요청이 언어 리다이렉트에 걸려 404 가 난다.

```ts
import createMiddleware from 'next-intl/middleware';
import { routing } from '@/i18n/routing';

export default createMiddleware(routing);

export const config = {
  // 정적 파일과 _next 를 뺀 모든 경로에서 언어를 결정한다.
  matcher: ['/', '/((?!api|_next|_vercel|.*\\..*).*)'],
};
```

### `src/app/[locale]/layout.tsx` — 공통 레이아웃

`generateStaticParams` 로 4개 언어를 미리 만들고(빌드 결과의 31개 페이지가 여기서 나온다), `setRequestLocale` 로 서버 컴포넌트에 언어를 고정한 뒤 `NextIntlClientProvider` 로 메시지를 내려 준다. 알 수 없는 locale 은 `notFound()`. metadata 의 description 도 번역 파일에서 읽는다.

```tsx
import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { notFound } from 'next/navigation';
import { NextIntlClientProvider, hasLocale } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { HTML_LANG, routing } from '@/i18n/routing';
import type { Locale } from '@/i18n/routing';
import '../globals.css';

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

/** 설명 문구도 번역 파일에서 읽는다. 하드코딩하면 언어와 무관하게 영어가 나간다. */
export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) return { title: 'Routy' };

  const t = await getTranslations({ locale, namespace: 'common' });
  const headline = t.raw('brand.headline') as string[];

  return {
    title: t('wordmark'),
    description: headline.join(' '),
  };
}

export default async function LocaleLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();

  setRequestLocale(locale);

  return (
    <html lang={HTML_LANG[locale as Locale]}>
      <body>
        <NextIntlClientProvider>{children}</NextIntlClientProvider>
      </body>
    </html>
  );
}
```

### `src/app/[locale]/page.tsx` — 로그인으로 리다이렉트

`/{locale}` 로 들어오면 곧바로 `/{locale}/login` 으로 보낸다. 서비스의 첫 화면이 로그인이기 때문이다.

```tsx
import { redirect } from '@/i18n/navigation';

export default async function Home({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  redirect({ href: '/login', locale });
}
```

---

## 4. 공통 기반 — 디자인 토큰과 전역 CSS

### 4.1 팔레트가 두 벌인 이유

인증 화면(로그인·회원가입·welcome)과 서비스 화면(메인·후기·후기작성)은 프로토타입에서 확정된 색 값이 미묘하게 다르다(`#C85D82` vs `#D4537E`). 하나로 합치면 로그인 화면 색이 같이 바뀌므로 **덮어쓰지 않고 따로 뒀다.**

| 화면 | 쓰는 토큰 |
| --- | --- |
| 인증 화면 | `pink-*`, `green-*`, `ink-*`, `line`, `lineSoft`, `brandBlack`, `danger` |
| 서비스 화면 | `brand(.deep/.soft/.line)`, `blush-*`, `mint-*`, `mist`, `edge`, `ghost`, `starEmpty`, `pastel-*` |

### 4.2 치수를 `className` 으로 덮어쓰지 않는다

Tailwind 는 클래스를 **쓴 순서가 아니라 생성된 CSS 순서로** 이긴다. 그래서 `className="h-[54px]"` 로 기본 높이를 덮어쓰려 하면 컴포넌트의 기본값이 이겨 버린다. 이 문제를 피하려고 `Button` 은 `size`, `Chip` 은 `compact`, `PillChip` 은 `tone` 처럼 **prop 으로 치수와 색을 고르게** 만들었다.

### 4.3 hover 규칙

- 인증 화면: `hover:bg-pink-50` 처럼 배경색이 변한다.
- 서비스 화면: **`hover-fade`(opacity .6 / .15s) 하나뿐**이다. 배경이 진해지거나 그림자가 생기는 hover 는 쓰지 않는다. 포인터가 없는 기기에서는 `@media (hover: none)` 으로 되돌린다.
- 두 화면 모두 키보드 포커스 링은 접근성 때문에 유지한다.

### 4.4 폰트

- 본문은 **Pretendard 고정**이다. 시스템 UI 글꼴(`-apple-system`, `Segoe UI` 등)을 스택에서 전부 뺐다. `Noto Sans SC` 만 남긴 것은 Pretendard 에 없는 简体 글리프를 그 글자만 대신 그리게 하기 위해서고, 폰트 폴백은 글리프 단위라 나머지는 전부 Pretendard 다.
- `Routy` 워드마크만 **Poppins 700**(`font-wordmark`)이고 다른 곳에는 쓰지 않는다.
- 두 폰트 모두 CDN 이라 인터넷이 없으면 시스템 폰트로 떨어진다. 글씨가 달라 보이면 이것부터 의심한다.

### `tailwind.config.ts` — 색·폰트·그림자 토큰

화면 코드에 hex 를 쓰지 않는 근거가 되는 파일이다. 주석에 각 토큰이 어디에 쓰이는지 적혀 있다.

```ts
import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./src/**/*.{js,ts,jsx,tsx,mdx}'],
  theme: {
    extend: {
      colors: {
        pink: {
          700: '#8F4F66',
          600: '#C85D82',
          400: '#E598B0',
          200: '#F1DDE4',
          100: '#F7E7EC',
          50: '#FBF2F5',
        },
        ink: {
          900: '#1E2230',
          700: '#5F5E5A',
          500: '#84808A',
          400: '#9A94A0',
        },
        line: '#E7E2E5',
        lineSoft: '#EFEBEC',
        green: {
          700: '#0C4F3F',
          600: '#166B57',
          50: '#E3F1EC',
        },
        brandBlack: '#111111',
        // 3단계 명세의 '빨간 오류 문구'용. 기존 팔레트에 빨강이 없어 하나만 추가한다.
        danger: '#D64545',

        /*
         * 로그인 이후 서비스 화면(인기 순위·후기·후기 작성)의 토큰.
         * 인증 화면의 pink/green 과 값이 미묘하게 다른 별도 팔레트라 덮어쓰지 않고 따로 둔다.
         * 인증 화면은 pink-*, 서비스 화면은 brand/blush/mint 를 쓴다.
         */
        brand: {
          DEFAULT: '#D4537E', // 메인 브랜드 - 버튼, 포인트 텍스트
          deep: '#4B1528', // 후기 작성 섹션 라벨
          soft: '#99506F', // 선택 안 된 탭·필터 텍스트
          line: '#E7B9CB', // 사진 첨부 박스의 점선 테두리
        },
        blush: {
          50: '#FDF2F6', // 패널 배경
          100: '#FBEAF0', // 강조 카드·선택된 칩 배경
        },
        mint: {
          50: '#E1F5EE', // 안심 태그 배경
          600: '#1D9E75', // 재고 있음
          700: '#0F6E56', // 태그 텍스트
        },
        mist: {
          DEFAULT: '#F7F4F5', // 카드·버튼 보조 배경
          tint: '#FBF9FA', // 작성자 정보 컨테이너
        },
        edge: {
          DEFAULT: '#EFEBEC', // 기본 테두리
          soft: '#F2EEEF', // 카드 사이 구분선
        },
        ghost: '#C9C4CC', // 챗봇 placeholder 처럼 눈에 띄지 않아야 하는 회색
        starEmpty: '#E7DDE0', // 빈 별
        // 제품 아이콘·프로필 원에 돌려 쓰는 파스텔
        pastel: {
          blush: '#FBEAF0',
          mint: '#E1F5EE',
          sand: '#F5EDE3',
          lilac: '#EFEAF6',
        },
      },
      boxShadow: {
        soft: '0 8px 32px rgba(75, 21, 40, 0.06)',
      },
      fontFamily: {
        /*
         * 본문은 Pretendard 로 고정한다. 시스템 UI 폰트(-apple-system, Segoe UI 등)를
         * 뒤에 두면 기기마다 다른 글꼴이 섞여 보이므로 전부 뺐다.
         *
         * Noto Sans SC 만 남긴 이유: Pretendard 에 없는 简体 전용 글리프가 나올 때
         * 그 글자만 대신 그린다. 폰트 fallback 은 글리프 단위라 나머지는 그대로 Pretendard 다.
         * 마지막 sans-serif 는 Pretendard CDN 이 막혔을 때의 최후 수단이다.
         */
        sans: ['Pretendard', 'Pretendard Variable', 'Noto Sans SC', 'sans-serif'],
        wordmark: ['Poppins', 'sans-serif'],
      },
    },
  },
  plugins: [],
};

export default config;
```

### `src/app/globals.css` — 폰트 로드와 유틸리티 4개

폰트 CDN 두 개를 불러오고, 아래 4개 유틸리티를 정의한다. `ui-transition` 이 색 전환과 dim 전환을 **한 선언에 모아 둔 이유**는 `transition` 단축 속성이 나중 선언으로 앞 선언을 통째로 덮어쓰기 때문이다. 나누면 둘 중 하나가 죽는다.

```css
@import url('https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/static/pretendard.css');
@import url('https://fonts.googleapis.com/css2?family=Poppins:wght@700&display=swap');

@tailwind base;
@tailwind components;
@tailwind utilities;

@layer base {
  html {
    -webkit-text-size-adjust: 100%;
  }

  body {
    @apply bg-white font-sans text-ink-900 antialiased;
  }

  /*
   * 폼 요소는 브라우저 기본 글꼴을 쓰기 때문에 상속시켜야 한다.
   * Tailwind preflight 가 이미 해 주지만, Pretendard 고정이 깨지지 않도록 한 번 더 못박는다.
   * 워드마크(Poppins)는 font-wordmark 를 직접 붙이는 곳에만 적용되므로 영향이 없다.
   */
  button,
  input,
  optgroup,
  select,
  textarea {
    font-family: inherit;
  }
}

@layer utilities {
  /*
   * 인터랙션 전환을 한 선언으로 모아 둔다.
   * transition 단축 속성은 나중 선언이 앞선 선언을 통째로 덮어쓰기 때문에,
   * 색 전환(150ms ease-out)과 dim 전환(130ms)을 여기서 함께 정의한다.
   */
  .ui-transition {
    transition:
      background-color 0.15s ease-out,
      border-color 0.15s ease-out,
      color 0.15s ease-out,
      box-shadow 0.15s ease-out,
      opacity 0.13s ease,
      filter 0.13s ease;
  }

  /* 모바일에서 터치 타깃 최소 44px 확보. 데스크톱 치수는 그대로 둔다. */
  @media (max-width: 639px) {
    .touch-target {
      min-height: 44px;
    }
  }

  /* dim: 시각 효과 전용. disabled 가 아니므로 클릭은 계속 동작한다. */
  .dimmed {
    opacity: 0.62;
    filter: grayscale(0.15);
  }

  /*
   * 서비스 화면(인기 순위·후기·후기 작성)의 유일한 hover 표현.
   * 배경색이 진해지거나 그림자가 생기는 hover 는 쓰지 않기로 했으므로,
   * 모든 버튼과 링크가 이 클래스 하나만 공유한다.
   */
  .hover-fade {
    cursor: pointer;
    transition: opacity 0.15s ease;
  }

  .hover-fade:hover {
    opacity: 0.6;
  }

  /* 포인터가 없는 기기에서는 hover 가 눌린 것처럼 남는다. */
  @media (hover: none) {
    .hover-fade:hover {
      opacity: 1;
    }
  }
}
```

| 클래스 | 하는 일 |
| --- | --- |
| `ui-transition` | 색 전환 150ms + dim 전환 130ms |
| `dimmed` | `opacity .62` + `grayscale(.15)` — **시각 효과일 뿐 `disabled` 가 아니라 클릭은 계속 된다** |
| `touch-target` | 640px 이하에서 최소 높이 44px |
| `hover-fade` | 서비스 화면의 유일한 hover 표현 |

---

## 5. 공통 기반 — UI 컴포넌트 · 상태 · 검증 · API · 서버

### 5.1 인증 화면용 UI 컴포넌트 9개 (`src/components/ui/`)

| 컴포넌트 | 역할 | 치수·규칙 |
| --- | --- | --- |
| `Button` | 기본 버튼 | `md` 48px / `cta` 54px, variant `primary`·`outline`·`ghost` |
| `Input` | 입력 + 라벨 + 오류 슬롯 | 48px, `reveal` 로 비밀번호 보기 버튼 |
| `Select` | 드롭다운 + 라벨 + 오류 슬롯 | 48px, 화살표는 `pointer-events-none` |
| `Chip` | 선택 칩 | 38px, `compact` 로 좌우 패딩 축소 |
| `SkinTypeCard` | 피부타입 카드 | 제목 + 설명 2줄, `selected`·`dim` |
| `Collapse` | 높이 애니메이션 접힘 | `max-height` 전환, 접힌 동안 `inert` |
| `PhotoSlot` | 사진 자리 | `src` 가 없으면 점선 플레이스홀더 |
| `Tabs` | 탭 | roving tabindex, 화살표·Home·End 키 지원 |
| `LanguageSwitcher` | 언어 칩 4개 | 경로 유지한 채 접두사만 교체, `router.replace` |

#### `Button`

치수를 `SIZE` 상수에서만 정하는 이유가 주석에 있다. `dim` 은 `disabled` 가 아니라서 눌린다. `loading` 이면 `aria-busy` 와 스피너가 붙는다.

```tsx
'use client';

import { forwardRef } from 'react';
import type { ButtonHTMLAttributes } from 'react';
import clsx from 'clsx';

export type ButtonVariant = 'primary' | 'outline' | 'ghost';
export type ButtonSize = 'md' | 'cta';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  /** md: 입력과 같은 34px / cta: 화면 하단 주 버튼 38px */
  size?: ButtonSize;
  /** 아이콘을 왼쪽에 붙일 때는 start */
  justify?: 'center' | 'start';
  /** 시각적으로만 흐리게. disabled 가 아니라 클릭은 그대로 동작한다. */
  dim?: boolean;
  loading?: boolean;
  fullWidth?: boolean;
}

const VARIANT: Record<ButtonVariant, string> = {
  primary: 'bg-pink-600 text-white hover:bg-pink-700',
  outline: 'border border-line bg-white text-ink-900 hover:bg-pink-50',
  ghost: 'bg-transparent text-ink-700 hover:bg-pink-50',
};

// 치수는 className 으로 덮어쓰지 않고 여기서만 정한다.
// Tailwind 는 클래스를 쓴 순서가 아니라 출력 순서로 이기기 때문이다.
const SIZE: Record<ButtonSize, string> = {
  md: 'h-[48px] rounded-[11px] px-5 text-[15px]',
  cta: 'h-[54px] rounded-[12px] px-5 text-[17px]',
};

const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  {
    variant = 'primary',
    size = 'md',
    justify = 'center',
    dim = false,
    loading = false,
    fullWidth = false,
    className,
    children,
    type = 'button',
    ...rest
  },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      aria-busy={loading || undefined}
      className={clsx(
        'touch-target ui-transition inline-flex items-center gap-2',
        'font-bold leading-none',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-400 focus-visible:ring-offset-2',
        justify === 'start' ? 'justify-start' : 'justify-center',
        SIZE[size],
        VARIANT[variant],
        fullWidth && 'w-full',
        dim && 'dimmed',
        className,
      )}
      {...rest}
    >
      {loading ? (
        <span
          className="h-3.5 w-3.5 shrink-0 animate-spin rounded-full border-[1.5px] border-current border-t-transparent"
          aria-hidden="true"
        />
      ) : null}
      {children}
    </button>
  );
});

export default Button;
```

#### `Input`

오류 문구 `<p>` 를 **값이 없어도 DOM 에 남겨 둔다.** 그래야 문구가 채워질 때 스크린리더가 `role="alert"` 로 읽는다. 호출자가 넘긴 `aria-describedby` 와 오류 id 를 **둘 다** 이어 붙이는 것도 한쪽이 사라지지 않게 하기 위한 처리다.

```tsx
'use client';

import { forwardRef, useId, useState } from 'react';
import type { InputHTMLAttributes } from 'react';
import { IconEye, IconEyeOff } from '@tabler/icons-react';
import clsx from 'clsx';

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  /** 에러 메시지 슬롯. 값이 없어도 자리는 유지된다. */
  error?: string;
  dim?: boolean;
  /** 오른쪽 끝에 눈 모양 버튼을 달아 비밀번호를 보이고 숨긴다. */
  reveal?: boolean;
  revealShowLabel?: string;
  revealHideLabel?: string;
}

const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  {
    label,
    error,
    dim = false,
    reveal = false,
    revealShowLabel,
    revealHideLabel,
    className,
    id,
    type = 'text',
    'aria-describedby': describedBy,
    ...rest
  },
  ref,
) {
  const autoId = useId();
  const inputId = id ?? autoId;
  const errorId = `${inputId}-error`;
  const [revealed, setRevealed] = useState(false);

  // 부르는 쪽이 넘긴 설명과 오류 메시지를 둘 다 연결한다.
  // 한쪽만 쓰면 다른 쪽이 스크린리더에서 사라진다.
  const describedByIds = [describedBy, error ? errorId : null].filter(Boolean).join(' ') || undefined;

  const resolvedType = reveal ? (revealed ? 'text' : 'password') : type;
  const RevealIcon = revealed ? IconEyeOff : IconEye;

  return (
    <div className={clsx('ui-transition flex w-full flex-col', dim && 'dimmed')}>
      {label ? (
        <label htmlFor={inputId} className="mb-2 text-[13.5px] font-bold text-ink-700">
          {label}
        </label>
      ) : null}

      <div className="relative">
        <input
          ref={ref}
          id={inputId}
          type={resolvedType}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedByIds}
          className={clsx(
            'touch-target h-[48px] w-full rounded-[11px] border border-line bg-white px-4',
            'text-[15px] text-ink-900 placeholder:text-ink-400',
            'ui-transition',
            'hover:border-pink-400 focus:border-pink-400',
            'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-400 focus-visible:ring-offset-2',
            reveal && 'pr-12',
            error && 'border-danger',
            className,
          )}
          {...rest}
        />

        {reveal ? (
          <button
            type="button"
            onClick={() => setRevealed((prev) => !prev)}
            aria-label={revealed ? revealHideLabel : revealShowLabel}
            aria-pressed={revealed}
            className="ui-transition absolute right-1 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-[9px] text-ink-500 hover:text-ink-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-400"
          >
            <RevealIcon size={19} stroke={1.8} aria-hidden="true" />
          </button>
        ) : null}
      </div>

      {/* 비어 있어도 DOM 에 남겨 둔다. 그래야 문구가 채워질 때 스크린리더가 읽는다. */}
      <p
        id={errorId}
        role="alert"
        className="mt-1 min-h-[19px] text-[13px] leading-[19px] text-danger"
      >
        {error}
      </p>
    </div>
  );
});

export default Input;
```

#### `Select`

`Input` 과 같은 라벨·오류 구조를 쓰고, `appearance-none` 에 직접 화살표 아이콘을 얹는다.

```tsx
'use client';

import { forwardRef, useId } from 'react';
import type { SelectHTMLAttributes } from 'react';
import { IconChevronDown } from '@tabler/icons-react';
import clsx from 'clsx';

export interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  error?: string;
  dim?: boolean;
}

const Select = forwardRef<HTMLSelectElement, SelectProps>(function Select(
  { label, error, dim = false, className, id, children, 'aria-describedby': describedBy, ...rest },
  ref,
) {
  const autoId = useId();
  const selectId = id ?? autoId;
  const errorId = `${selectId}-error`;

  // 부르는 쪽이 넘긴 설명과 오류 메시지를 둘 다 연결한다.
  const describedByIds = [describedBy, error ? errorId : null].filter(Boolean).join(' ') || undefined;

  return (
    <div className={clsx('flex w-full flex-col ui-transition', dim && 'dimmed')}>
      {label ? (
        <label htmlFor={selectId} className="mb-2 text-[13.5px] font-bold text-ink-700">
          {label}
        </label>
      ) : null}

      <div className="relative">
        <select
          ref={ref}
          id={selectId}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedByIds}
          className={clsx(
            'touch-target h-[48px] w-full appearance-none rounded-[11px] border border-line bg-white pl-4 pr-10',
            'text-[15px] text-ink-900',
            'ui-transition',
            'hover:border-pink-400 focus:border-pink-400',
            'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-400 focus-visible:ring-offset-2',
            error && 'border-danger',
            className,
          )}
          {...rest}
        >
          {children}
        </select>

        <IconChevronDown
          size={19}
          stroke={2}
          aria-hidden="true"
          className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-ink-500"
        />
      </div>

      {/* 비어 있어도 DOM 에 남겨 둔다. 그래야 문구가 채워질 때 스크린리더가 읽는다. */}
      <p
        id={errorId}
        role="alert"
        className="mt-1 min-h-[19px] text-[13px] leading-[19px] text-danger"
      >
        {error}
      </p>
    </div>
  );
});

export default Select;
```

#### `Chip`

선택 여부만 `selected` 로 받는다. 단일 선택이든 다중 선택이든 쓰는 쪽이 정한다. `aria-pressed` 가 항상 붙는다.

```tsx
'use client';

import { forwardRef } from 'react';
import type { ButtonHTMLAttributes } from 'react';
import clsx from 'clsx';

export interface ChipProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** 단일 선택이든 다중 선택이든 선택 여부만 넘기면 된다. */
  selected?: boolean;
  dim?: boolean;
  /** 4등분처럼 폭이 좁은 자리에서 좌우 패딩을 줄인다. */
  compact?: boolean;
  fullWidth?: boolean;
}

const Chip = forwardRef<HTMLButtonElement, ChipProps>(function Chip(
  {
    selected = false,
    dim = false,
    compact = false,
    fullWidth = false,
    className,
    children,
    type = 'button',
    ...rest
  },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      aria-pressed={selected}
      className={clsx(
        'touch-target ui-transition inline-flex h-[38px] items-center justify-center rounded-full',
        'text-[14.5px] font-bold leading-none',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-400 focus-visible:ring-offset-2',
        compact ? 'px-2' : 'px-[18px]',
        fullWidth && 'w-full',
        selected ? 'bg-pink-100 text-pink-600' : 'bg-[#F7F4F5] text-ink-700 hover:bg-pink-50',
        dim && 'dimmed',
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  );
});

export default Chip;
```

#### `SkinTypeCard`

회원가입 온보딩의 피부타입 4개 카드. 선택되면 제목이 `pink-600` 으로 바뀐다.

```tsx
'use client';

import { forwardRef } from 'react';
import type { ButtonHTMLAttributes } from 'react';
import clsx from 'clsx';

export interface SkinTypeCardProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  title: string;
  description: string;
  selected?: boolean;
  dim?: boolean;
}

const SkinTypeCard = forwardRef<HTMLButtonElement, SkinTypeCardProps>(function SkinTypeCard(
  { title, description, selected = false, dim = false, className, type = 'button', ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      aria-pressed={selected}
      className={clsx(
        'touch-target flex w-full flex-col items-start gap-1 rounded-[14px] px-4 py-3.5 text-left',
        'ui-transition',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-400 focus-visible:ring-offset-2',
        selected ? 'bg-pink-100' : 'bg-[#F7F4F5] hover:bg-pink-50',
        dim && 'dimmed',
        className,
      )}
      {...rest}
    >
      <span
        className={clsx(
          'text-[15px] font-bold leading-tight',
          selected ? 'text-pink-600' : 'text-ink-900',
        )}
      >
        {title}
      </span>
      <span className="text-[12.5px] font-medium leading-tight text-ink-500">{description}</span>
    </button>
  );
});

export default SkinTypeCard;
```

#### `Collapse`

`ResizeObserver` 로 내용 높이를 재서 `max-height` 를 전환한다. 접힌 동안 내부를 `inert` 로 막는 이유는, 막지 않으면 **Tab 키가 화면에 보이지 않는 버튼으로 들어가기** 때문이다.

```tsx
'use client';

import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import clsx from 'clsx';

export interface CollapseProps {
  open: boolean;
  children: ReactNode;
  /** 여는 버튼의 aria-controls 가 가리킬 id */
  id?: string;
  className?: string;
}

export default function Collapse({ open, children, id, className }: CollapseProps) {
  const innerRef = useRef<HTMLDivElement>(null);
  const [contentHeight, setContentHeight] = useState(0);

  useEffect(() => {
    const el = innerRef.current;
    if (!el) return;

    const sync = () => setContentHeight(el.scrollHeight);
    sync();

    const observer = new ResizeObserver(sync);
    observer.observe(el);
    return () => observer.disconnect();
  }, [children]);

  return (
    <div
      id={id}
      className={clsx('overflow-hidden', className)}
      style={{
        maxHeight: open ? contentHeight : 0,
        transition: 'max-height 0.18s ease',
      }}
      aria-hidden={!open}
    >
      {/* 접힌 동안은 inert 로 막는다. 안 하면 Tab 이 화면에 없는 버튼에 들어간다. */}
      <div ref={innerRef} inert={!open}>
        {children}
      </div>
    </div>
  );
}
```

#### `PhotoSlot`

실제 매장·제품 사진이 들어올 자리다. 임의 일러스트로 채우지 않는다. `next/image` 는 임의 경로를 바로 받지 못해서 의도적으로 `img` 를 쓰고 그 줄만 eslint 규칙을 끈다.

```tsx
'use client';

import { IconPhoto } from '@tabler/icons-react';
import clsx from 'clsx';

export interface PhotoSlotProps {
  /** public 폴더 기준 경로나 URL 하나만 넘기면 바로 사진이 채워진다. */
  src?: string;
  alt?: string;
  /** 플레이스홀더 안내 문구. 문구는 호출하는 쪽에서 번역해 넘긴다. */
  hint?: string;
  /** 기본 비율 클래스. false 를 주면 높이를 직접 지정할 수 있다. */
  aspect?: string | false;
  className?: string;
}

export default function PhotoSlot({
  src,
  alt = '',
  hint,
  aspect = 'aspect-[4/3]',
  className,
}: PhotoSlotProps) {
  if (!src) {
    return (
      <div
        className={clsx(
          'flex w-full flex-col items-center justify-center gap-1 rounded-[14px]',
          'border-[1.5px] border-dashed border-[#E0B9C6] bg-[#F7ECF0]',
          aspect,
          className,
        )}
      >
        <IconPhoto size={28} stroke={1.5} aria-hidden="true" className="text-pink-400" />
        {hint ? (
          <span className="px-3 text-center text-[12px] font-medium leading-tight text-pink-700">
            {hint}
          </span>
        ) : null}
      </div>
    );
  }

  return (
    <div className={clsx('w-full overflow-hidden rounded-[14px] bg-lineSoft', aspect, className)}>
      {/* next/image 는 임의 경로를 바로 못 받으므로 의도적으로 img 를 쓴다. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt={alt} className="h-full w-full object-cover" />
    </div>
  );
}
```

#### `Tabs`

`role="tablist"` + roving tabindex. 선택된 탭만 `tabIndex=0` 이고 나머지는 `-1` 이며, 화살표 키로 이동하면 포커스까지 옮긴다.

```tsx
'use client';

import clsx from 'clsx';

export interface TabItem {
  value: string;
  label: string;
  /** 이 탭이 제어하는 패널의 id. 라우트 이동형 탭에는 없어도 된다. */
  controls?: string;
}

export interface TabsProps {
  items: TabItem[];
  value: string;
  onChange: (value: string) => void;
  dim?: boolean;
  /** 탭 목록 전체를 설명하는 이름. 스크린리더용. */
  label?: string;
  className?: string;
}

export default function Tabs({ items, value, onChange, dim = false, label, className }: TabsProps) {
  // 탭 패턴은 roving tabindex 라서 좌우 화살표로 이동할 수 있어야 한다.
  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    const index = items.findIndex((item) => item.value === value);
    if (index < 0) return;

    let next = -1;
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') next = (index + 1) % items.length;
    else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp')
      next = (index - 1 + items.length) % items.length;
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = items.length - 1;
    if (next < 0) return;

    event.preventDefault();
    onChange(items[next].value);
    const buttons = event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="tab"]');
    buttons[next]?.focus();
  };

  return (
    <div
      role="tablist"
      aria-label={label}
      onKeyDown={handleKeyDown}
      className={clsx(
        'ui-transition inline-flex w-full gap-1 rounded-[11px] bg-[#F7F4F5] p-[4px]',
        dim && 'dimmed',
        className,
      )}
    >
      {items.map((item) => {
        const selected = item.value === value;
        return (
          <button
            key={item.value}
            type="button"
            role="tab"
            aria-selected={selected}
            aria-controls={item.controls}
            tabIndex={selected ? 0 : -1}
            onClick={() => onChange(item.value)}
            className={clsx(
              'touch-target ui-transition flex-1 rounded-[9px] px-4 py-[9px]',
              'text-[15.5px] font-bold leading-none',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-400 focus-visible:ring-offset-2',
              selected ? 'bg-white text-pink-600' : 'bg-transparent text-ink-500 hover:text-ink-700',
            )}
          >
            {item.label}
          </button>
        );
      })}
    </div>
  );
}
```

#### `LanguageSwitcher`

같은 경로를 유지한 채 언어 접두사만 바꾼다. `router.replace` 라서 뒤로가기 기록에 언어 전환이 쌓이지 않고, `scroll: false` 로 스크롤 위치도 유지한다. 입력값이 사라지지 않는 것은 값을 `authFormStore` 에 들고 있기 때문이다(5.3).

```tsx
'use client';

import { useTransition } from 'react';
import clsx from 'clsx';
import { useLocale } from 'next-intl';
import { usePathname, useRouter } from '@/i18n/navigation';
import { LOCALES, LOCALE_LABELS } from '@/i18n/routing';
import type { Locale } from '@/i18n/routing';
import Chip from './Chip';

export interface LanguageSwitcherProps {
  /** 스크린리더용 그룹 이름 */
  label?: string;
  dim?: boolean;
  className?: string;
}

/**
 * 같은 경로를 유지한 채 언어 접두사만 바꾼다.
 * 폼 입력값과 온보딩 선택은 zustand 스토어에 있어서 이 이동으로 사라지지 않는다.
 */
export default function LanguageSwitcher({ label, dim = false, className }: LanguageSwitcherProps) {
  const active = useLocale();
  const pathname = usePathname();
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const switchTo = (next: Locale) => {
    if (next === active) return;
    startTransition(() => {
      // replace 라서 뒤로가기 기록에 언어 전환이 쌓이지 않는다.
      router.replace(pathname, { locale: next, scroll: false });
    });
  };

  return (
    <div
      role="group"
      aria-label={label}
      aria-busy={isPending || undefined}
      className={clsx('grid w-full grid-cols-4 gap-1.5', className)}
    >
      {LOCALES.map((locale) => (
        <Chip
          key={locale}
          selected={locale === active}
          dim={dim}
          onClick={() => switchTo(locale)}
          compact
          fullWidth
          lang={locale}
        >
          {LOCALE_LABELS[locale]}
        </Chip>
      ))}
    </div>
  );
}
```

### 5.2 서비스 화면용 UI (`src/components/app/ui/`)

인증 화면 컴포넌트와 **치수·색이 달라 따로 둔 것들**이다. `PillChip`(34px)을 `Chip`(38px)에 합치지 않은 이유는 두 화면의 밀도가 달라 한 컴포넌트에 넣으면 prop 만 늘어나기 때문이다.

#### `appStyles.ts` — `APP_TAP` / `APP_FOCUS`

서비스 화면에서 누를 수 있는 모든 요소(`button`, `a`)에 `APP_TAP` 을 붙인다. hover 표현이 `hover-fade` 하나로 통일되는 근거다.

```ts
/**
 * 서비스 화면이 공유하는 클래스 조각.
 *
 * hover 표현은 hover-fade(opacity .6 / .15s) 하나뿐이다. 배경이 진해지거나
 * 그림자가 생기는 hover 는 쓰지 않는다. 포커스 링은 키보드 사용자를 위해 남긴다.
 */
export const APP_FOCUS =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2';

/** 누를 수 있는 모든 요소(button, a)에 붙인다. */
export const APP_TAP = `hover-fade ${APP_FOCUS}`;
```

#### `PillChip`

완전히 둥근 필 형태 칩. `plain`(흰 배경) / `selected`(연핑크) / `solid`(브랜드 배경) 세 가지 톤이 있다. 인기 순위의 카테고리 칩과 후기 목록의 국가 필터가 쓴다.

```tsx
'use client';

import { forwardRef } from 'react';
import type { ButtonHTMLAttributes } from 'react';
import clsx from 'clsx';
import { APP_TAP } from './appStyles';

export type PillChipTone = 'plain' | 'selected' | 'solid';

export interface PillChipProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /**
   * plain    선택 안 됨 - 흰 배경 + 회색 텍스트
   * selected 선택됨 - 연핑크 배경 + 브랜드 텍스트
   * solid    강조 - 브랜드 배경 + 흰 텍스트
   */
  tone?: PillChipTone;
}

const TONE: Record<PillChipTone, string> = {
  plain: 'border border-edge bg-white text-ink-500',
  selected: 'border border-blush-100 bg-blush-100 text-brand',
  solid: 'border border-brand bg-brand text-white',
};

/**
 * 서비스 화면의 필 형태 칩. 완전히 둥근 모서리.
 * 명세 치수(26px / 좌우 11px)를 전체 화면 크기에 맞춰 34px / 15px 로 키웠다.
 * 인증 화면의 Chip(38px)과 치수가 달라 별도 컴포넌트로 둔다.
 */
const PillChip = forwardRef<HTMLButtonElement, PillChipProps>(function PillChip(
  { tone = 'plain', className, children, type = 'button', ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      aria-pressed={tone === 'plain' ? false : true}
      className={clsx(
        'inline-flex h-[34px] shrink-0 items-center gap-1 rounded-full px-[15px]',
        'text-[14px] font-bold leading-none',
        APP_TAP,
        TONE[tone],
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  );
});

export default PillChip;
```

### 5.3 상태 관리 (`src/stores/`)

| 파일 | 무엇을 들고 있나 |
| --- | --- |
| `signupStore.ts` | 회원가입 온보딩 상태 머신 + dim 셀렉터 |
| `authFormStore.ts` | 언어 전환 시 로그인·회원가입 입력값 보존 |
| 컴포넌트 `useState` | 국가 필터, 별점, 사진 목록, 로딩·에러 등 화면 안에서 끝나는 값 |

#### 온보딩 상태 머신

```
onboardingMode : IDLE | WRITING | SKIPPED
skinType       : DRY | OILY | COMBINATION | NORMAL | null
isSensitive    : boolean
presetAvoided  : AllergenCode[]
customAvoided  : string[]
```

- `openOnboarding()` 펼치기 → `WRITING`
- `closeOnboarding()` 접기 → `IDLE`, **고른 값은 남는다**
- `skipOnboarding()` 건너뛰기 → `SKIPPED`, **고른 값을 전부 비운다** (제출 시 빈 값으로 나가야 하므로). 이미 `SKIPPED` 면 다시 눌러 `IDLE` 로 돌아온다.

**dim 은 전부 파생 값이다.** 클릭 핸들러에서 클래스를 붙이지 않고 아래 셀렉터 4개만 쓴다. 그래야 규칙이 한곳에 모인다.

| 셀렉터 | 언제 흐려지는가 |
| --- | --- |
| `selectSkipDim` | `WRITING` 일 때 → 건너뛰기 버튼 |
| `selectWriteDim` | `SKIPPED` 일 때 → 작성하기 버튼 |
| `selectSkinTypeCardDim(type)` | 다른 타입을 이미 골랐을 때 |
| `selectSensitiveDim` | 피부타입을 골랐고 민감성은 아직 안 눌렀을 때 |

#### `signupStore.ts`

액션과 셀렉터가 한 파일에 있다. `closeOnboarding()` 은 원본 명세의 액션 목록에 없었지만, 작성하기를 다시 눌러 접는 동작에 필요해서 추가한 것이다.

```ts
import { create } from 'zustand';
import type { AllergenCode, SkinTypeCode } from '@/i18n/types';

export type OnboardingMode = 'IDLE' | 'WRITING' | 'SKIPPED';

export interface SignupState {
  onboardingMode: OnboardingMode;
  skinType: SkinTypeCode | null;
  isSensitive: boolean;
  presetAvoided: AllergenCode[];
  customAvoided: string[];

  openOnboarding: () => void;
  closeOnboarding: () => void;
  skipOnboarding: () => void;
  selectSkinType: (type: SkinTypeCode) => void;
  toggleSensitive: () => void;
  togglePreset: (key: AllergenCode) => void;
  addCustom: (name: string) => void;
  removeCustom: (name: string) => void;
  reset: () => void;
}

const INITIAL = {
  onboardingMode: 'IDLE' as OnboardingMode,
  skinType: null as SkinTypeCode | null,
  isSensitive: false,
  presetAvoided: [] as AllergenCode[],
  customAvoided: [] as string[],
};

/** 건너뛰면 이미 고른 값은 남기지 않는다. 제출 시 빈 값으로 나가야 하기 때문이다. */
const CLEARED_SELECTION = {
  skinType: null,
  isSensitive: false,
  presetAvoided: [] as AllergenCode[],
  customAvoided: [] as string[],
};

export const useSignupStore = create<SignupState>((set) => ({
  ...INITIAL,

  openOnboarding: () => set({ onboardingMode: 'WRITING' }),

  /**
   * 작성하기를 다시 눌러 접는다.
   * 건너뛰기와 달리 이미 고른 값은 지우지 않는다. 다시 펼치면 그대로 남아 있다.
   */
  closeOnboarding: () => set({ onboardingMode: 'IDLE' }),

  skipOnboarding: () =>
    set((state) =>
      state.onboardingMode === 'SKIPPED'
        ? { onboardingMode: 'IDLE' }
        : { onboardingMode: 'SKIPPED', ...CLEARED_SELECTION },
    ),

  selectSkinType: (type) => set({ skinType: type }),

  toggleSensitive: () => set((state) => ({ isSensitive: !state.isSensitive })),

  togglePreset: (key) =>
    set((state) => ({
      presetAvoided: state.presetAvoided.includes(key)
        ? state.presetAvoided.filter((item) => item !== key)
        : [...state.presetAvoided, key],
    })),

  addCustom: (name) =>
    set((state) => {
      const value = name.trim();
      if (!value || state.customAvoided.includes(value)) return state;
      return { customAvoided: [...state.customAvoided, value] };
    }),

  removeCustom: (name) =>
    set((state) => ({
      customAvoided: state.customAvoided.filter((item) => item !== name),
    })),

  reset: () => set({ ...INITIAL }),
}));

/*
 * dim 은 전부 파생 값이다. 클릭 핸들러에서 클래스를 직접 붙이지 않고
 * 아래 셀렉터만 쓴다. 그래야 규칙이 한곳에 모인다.
 */

/** 건너뛰기 dim — 작성 중일 때 */
export const selectSkipDim = (state: SignupState): boolean => state.onboardingMode === 'WRITING';

/** 작성하기 dim — 건너뛴 상태일 때 */
export const selectWriteDim = (state: SignupState): boolean => state.onboardingMode === 'SKIPPED';

/** 피부타입 카드 X dim — 다른 타입을 이미 골랐을 때 */
export const selectSkinTypeCardDim =
  (type: SkinTypeCode) =>
  (state: SignupState): boolean =>
    state.skinType !== null && state.skinType !== type;

/** 민감성 dim — 피부타입을 골랐고 민감성은 아직 안 눌렀을 때 */
export const selectSensitiveDim = (state: SignupState): boolean =>
  state.skinType !== null && !state.isSensitive;

/** 온보딩 영역이 펼쳐져 있는지 */
export const selectIsExpanded = (state: SignupState): boolean =>
  state.onboardingMode === 'WRITING';
```

#### `authFormStore.ts`

언어 칩을 누르면 `/en/signup` → `/ja/signup` 으로 라우트가 바뀌며 페이지가 다시 마운트되고 react-hook-form 내부 state 가 사라진다. 그래서 키를 칠 때마다 값을 이 스토어에 적어 두고, 다시 그려질 때 `defaultValues` 로 되살린다. 모듈 단위 스토어라 클라이언트 내비게이션에서는 살아남는다. 제출이 끝나면 비밀번호는 지운다.

```ts
import { create } from 'zustand';
import { DEFAULT_COUNTRY } from '@/i18n/types';

/**
 * 언어를 바꾸면 /en/signup -> /ja/signup 으로 라우트가 바뀌고 페이지 컴포넌트가 다시 마운트된다.
 * 그때 react-hook-form 의 내부 state 는 사라지므로, 치고 있던 값은 여기에 들고 있는다.
 * 모듈 단위 스토어라 클라이언트 내비게이션에서는 살아남는다.
 */

export interface SignupDraft {
  email: string;
  password: string;
  countryCode: string;
  ageBand: string;
}

export interface LoginDraft {
  userId: string;
  password: string;
  remember: boolean;
}

interface AuthFormState {
  signup: SignupDraft;
  login: LoginDraft;
  setSignupField: <K extends keyof SignupDraft>(field: K, value: SignupDraft[K]) => void;
  setLoginField: <K extends keyof LoginDraft>(field: K, value: LoginDraft[K]) => void;
  resetSignup: () => void;
  resetLogin: () => void;
}

const EMPTY_SIGNUP: SignupDraft = {
  email: '',
  password: '',
  countryCode: DEFAULT_COUNTRY,
  ageBand: '',
};

const EMPTY_LOGIN: LoginDraft = { userId: '', password: '', remember: false };

export const useAuthFormStore = create<AuthFormState>((set) => ({
  signup: { ...EMPTY_SIGNUP },
  login: { ...EMPTY_LOGIN },

  setSignupField: (field, value) =>
    set((state) => ({ signup: { ...state.signup, [field]: value } })),

  setLoginField: (field, value) => set((state) => ({ login: { ...state.login, [field]: value } })),

  resetSignup: () => set({ signup: { ...EMPTY_SIGNUP } }),
  resetLogin: () => set({ login: { ...EMPTY_LOGIN } }),
}));
```

### 5.4 검증 (`src/lib/validation/`, `src/lib/app/`, `src/lib/auth/`)

**zod 스키마는 문구가 아니라 번역 키를 `message` 로 내보낸다.** 화면이 그 키를 `auth.errors[key]` 로 바꿔 쓴다. 이래서 오류 문구도 4개 언어가 된다.

| 규칙 | 값 |
| --- | --- |
| 이메일 | 자체 정규식 `/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/` (zod 내장 email 에 기대지 않는다 — 버전이 올라가도 결과가 변하지 않게) |
| 비밀번호(가입) | 8자 이상 + 영문 1자 이상 + 숫자 1자 이상 |
| 아이디(로그인) | 비어 있지 않기만. **형식을 따지지 않는다** |
| 비밀번호(로그인) | 비어 있지 않기만. **가입 규칙을 다시 들이대지 않는다** |
| 기타 성분 | 2~40자, 중복 불가, 최대 10개 |
| 후기 별점 | 1~5 필수 |
| 후기 본문 | 공백 제외 20자 이상 |
| 사진 | 최대 5장, 장당 10MB |

로그인에서 형식 검사를 걸지 않는 이유는 두 가지다. 가입은 이메일로 받지만 로그인은 아이디로도 들어올 수 있어서 데모 계정(`qwer`)처럼 이메일이 아닌 아이디가 막히고, 비밀번호 규칙을 다시 적용하면 규칙이 바뀌기 전에 가입한 사용자가 예전 비밀번호로 못 들어온다.

#### `src/lib/validation/auth.ts`

회원가입·로그인 zod 스키마와, 기타 성분 칩을 추가하기 전에 한 번 거르는 `checkCustomAvoided`.

```ts
import { z } from 'zod';
import type { AuthErrorKey } from '@/i18n/types';

/*
 * 서버가 없으므로 화면에 보여주기 위한 검사만 한다.
 * message 에는 문구가 아니라 번역 키를 넣고, 화면에서 auth.errors[key] 로 바꿔 쓴다.
 */

export const MAX_CUSTOM_AVOIDED = 10;
export const CUSTOM_AVOIDED_MIN = 2;
export const CUSTOM_AVOIDED_MAX = 40;

/** zod 의 내장 email 구현에 기대지 않는다. 버전이 올라가도 결과가 변하지 않게. */
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const key = (value: AuthErrorKey) => value;

export const emailSchema = z
  .string()
  .trim()
  .min(1, { message: key('emailRequired') })
  .regex(EMAIL_PATTERN, { message: key('emailInvalid') });

/** 8자 이상, 영문과 숫자 각각 1자 이상 */
export const passwordSchema = z
  .string()
  .min(8, { message: key('passwordTooShort') })
  .refine((value) => /[A-Za-z]/.test(value) && /[0-9]/.test(value), {
    message: key('passwordNeedsLetterAndDigit'),
  });

export const customAvoidedItemSchema = z
  .string()
  .trim()
  .min(CUSTOM_AVOIDED_MIN, { message: key('customTooShort') })
  .max(CUSTOM_AVOIDED_MAX, { message: key('customTooLong') });

export const customAvoidedListSchema = z
  .array(customAvoidedItemSchema)
  .max(MAX_CUSTOM_AVOIDED, { message: key('customTooMany') })
  .refine((list) => new Set(list).size === list.length, {
    message: key('customDuplicate'),
  });

/** 회원가입 폼. 온보딩 값은 전부 선택 사항이라 검사하지 않는다. */
export const signupSchema = z.object({
  email: emailSchema,
  password: passwordSchema,
  countryCode: z.string().min(1, { message: key('countryRequired') }),
  ageBand: z.string().min(1, { message: key('ageBandRequired') }),
});

/**
 * 로그인 폼. 아이디와 비밀번호가 있는지만 본다.
 *
 * 아이디는 형식을 따지지 않는다. 가입은 이메일로 받지만 로그인은 아이디로도 들어올 수 있고,
 * 형식 검사를 걸면 데모 계정(qwer)처럼 이메일이 아닌 아이디가 막힌다.
 * 비밀번호도 가입 규칙을 다시 들이대지 않는다. 예전 비밀번호로 못 들어오기 때문이다.
 * 값이 맞는지는 스키마가 아니라 제출 핸들러에서 확인한다.
 */
export const loginSchema = z.object({
  userId: z.string().trim().min(1, { message: key('userIdRequired') }),
  password: z.string().min(1, { message: key('passwordRequired') }),
});

export type SignupFormValues = z.infer<typeof signupSchema>;
export type LoginFormValues = z.infer<typeof loginSchema>;

/**
 * 기타 성분을 칩으로 추가하기 전에 한 번 거른다.
 * 통과하면 null, 걸리면 번역 키를 돌려준다.
 */
export function checkCustomAvoided(existing: string[], candidate: string): AuthErrorKey | null {
  const parsed = customAvoidedItemSchema.safeParse(candidate);
  if (!parsed.success) {
    return parsed.error.issues[0].message as AuthErrorKey;
  }
  if (existing.includes(parsed.data)) return 'customDuplicate';
  if (existing.length >= MAX_CUSTOM_AVOIDED) return 'customTooMany';
  return null;
}
```

#### `src/lib/app/reviewRules.ts`

별점·본문·사진 규칙이 이 한 곳에 있고 **화면과 API 라우트가 같은 함수를 쓴다.** 화면에서 먼저 막고 서버도 한 번 더 막는다.

```ts
/**
 * 후기 작성 규칙. 화면과 API 라우트가 같은 함수를 쓴다.
 * 문구가 아니라 번역 키를 돌려주는 것은 zod 스키마(lib/validation/auth.ts)와 같은 방식이다.
 */

/** 후기 본문 최소 길이 */
export const MIN_REVIEW_BODY = 20;

/** 사진 최대 장 수 */
export const MAX_PHOTOS = 5;

/** 사진 한 장의 최대 용량 (MB) */
export const MAX_PHOTO_MB = 10;

export type ReviewProblem = 'ratingRequired' | 'bodyTooShort';

export interface ReviewDraft {
  score: number;
  body: string;
}

/** 빠진 값의 키를 순서대로 돌려준다. 비어 있으면 등록할 수 있다. */
export function validateReviewDraft({ score, body }: ReviewDraft): ReviewProblem[] {
  const problems: ReviewProblem[] = [];
  if (score < 1 || score > 5) problems.push('ratingRequired');
  if (body.trim().length < MIN_REVIEW_BODY) problems.push('bodyTooShort');
  return problems;
}

export interface PhotoAddPlan {
  /** 이번에 받아들일 장 수 */
  accepted: number;
  /** 고른 장 수가 남은 자리보다 많았는지 */
  limitHit: boolean;
}

/** 남은 자리만큼만 받고, 넘겼으면 안내 문구를 띄우도록 알려 준다. */
export function planPhotoAdd(
  currentCount: number,
  pickedCount: number,
  max: number = MAX_PHOTOS,
): PhotoAddPlan {
  const room = Math.max(max - currentCount, 0);
  return {
    accepted: Math.min(pickedCount, room),
    limitHit: pickedCount > room,
  };
}

/** 장당 용량 제한. 업로드를 시도하기 전에 거른다. */
export function isPhotoTooLarge(sizeBytes: number, maxMb: number = MAX_PHOTO_MB): boolean {
  return sizeBytes > maxMb * 1024 * 1024;
}
```

#### `src/lib/auth/demoAccount.ts`

서버와 인증이 없어서 로그인 이후 화면을 볼 방법이 없기 때문에 둔 임시 계정이다. **클라이언트 코드라 빌드 결과에 값이 그대로 들어간다. 즉 비밀이 아니다.** 진짜 인증이 붙으면 이 파일을 통째로 지운다.

```ts
/**
 * 화면 흐름을 확인하려고 둔 임시 데모 계정.
 *
 * 서버와 인증이 없어서 로그인 이후 화면을 볼 방법이 없기 때문에 클라이언트에서
 * 값만 비교한다. 진짜 인증(세션·비밀번호 해싱)이 붙으면 이 파일을 통째로 지운다.
 *
 * 주의: 클라이언트 코드라 빌드 결과에 이 값이 그대로 들어간다. 즉 비밀이 아니다.
 *       실제 사용자 계정을 여기에 넣지 않는다.
 */
export const DEMO_ACCOUNT = {
  userId: 'qwer',
  password: '12345',
} as const;

/** 데모 계정과 일치하는지. 아이디는 앞뒤 공백을 무시한다. */
export function isDemoAccount(userId: string, password: string): boolean {
  return userId.trim() === DEMO_ACCOUNT.userId && password === DEMO_ACCOUNT.password;
}
```

### 5.5 API 클라이언트 (`src/lib/api/index.ts`)

**화면이 서버와 이야기하는 유일한 통로다.** 화면은 `fetch` 를 직접 부르지 않는다. 실제 백엔드가 생기면 `BASE` 와 각 함수 안쪽만 바꾸면 되고 화면 코드는 건드리지 않는다.

- 네트워크가 끊겼거나 서버가 죽은 경우는 `ApiError(status: 0)` 으로 모은다. 화면에서는 둘을 구분하지 않는다.
- `reviewApi.list()` 는 `country` 가 없으면 **파라미터를 아예 보내지 않는다.** '전체'를 거르는 일은 서버가 한다.

#### `src/lib/api/index.ts`

`ReviewDto`·`ProfileDto` 같은 응답 타입도 여기 모여 있다. 화면은 이 타입만 알면 된다.

```ts
import type { AgeBandCode, AllergenCode, CountryCode, SkinTypeCode } from '@/i18n/types';

/**
 * 서버와 이야기하는 유일한 통로.
 *
 * 화면은 fetch 를 직접 부르지 않고 여기 함수만 쓴다. 엔드포인트가 정해지면
 * BASE 와 각 함수 안쪽만 바꾸면 되고 화면 코드는 건드리지 않아도 된다.
 * 지금 붙어 있는 /api/* 는 인메모리 저장소를 쓰는 임시 구현이다.
 */

const BASE = '';

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${BASE}${path}`, init);
  } catch {
    // 네트워크가 끊겼거나 서버가 죽은 경우. 화면에서는 둘을 구분하지 않는다.
    throw new ApiError('network', 0);
  }

  if (!response.ok) {
    throw new ApiError(`http ${response.status}`, response.status);
  }

  return (await response.json()) as T;
}

/* ------------------------------------------------------------------ 후기 */

export interface ReviewDto {
  id: string;
  productId: string;
  nickname: string;
  initial: string;
  country: CountryCode;
  skinType: SkinTypeCode;
  ageBand: AgeBandCode;
  score: number;
  date: string;
  usageMonths: number;
  verified: boolean;
  body: string;
  tags: AllergenCode[];
  photoUrls: string[];
}

export interface ReviewListDto {
  items: ReviewDto[];
  total: number;
  averageScore: number;
  hasMore: boolean;
}

export interface ReviewListParams {
  productId: string;
  /** 비우면 전체 국가. 서버에서 거른다. */
  country?: CountryCode;
  offset?: number;
  limit?: number;
}

export interface CreateReviewParams {
  productId: string;
  score: number;
  body: string;
  /** 업로드가 끝난 URL 만 넣는다. */
  photoUrls: string[];
}

export const reviewApi = {
  list({ productId, country, offset = 0, limit = 2 }: ReviewListParams): Promise<ReviewListDto> {
    const params = new URLSearchParams({
      productId,
      offset: String(offset),
      limit: String(limit),
    });
    // '전체'는 국가 파라미터를 아예 보내지 않는다.
    if (country) params.set('country', country);

    return request<ReviewListDto>(`/api/reviews?${params.toString()}`);
  },

  create(payload: CreateReviewParams): Promise<ReviewDto> {
    return request<ReviewDto>('/api/reviews', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
  },
};

/* ---------------------------------------------------------------- 프로필 */

export interface ProfileDto {
  nickname: string;
  country: CountryCode;
  skinType: SkinTypeCode;
}

export const profileApi = {
  /** 프로필을 아직 등록하지 않은 사용자는 null 이 온다. */
  async getMe(): Promise<ProfileDto | null> {
    const data = await request<{ profile: ProfileDto | null }>('/api/profile/me');
    return data.profile;
  },
};

/* ---------------------------------------------------------------- 업로드 */

export const uploadApi = {
  async uploadImage(file: File): Promise<string> {
    const form = new FormData();
    form.append('file', file);

    const data = await request<{ url: string }>('/api/uploads', { method: 'POST', body: form });
    return data.url;
  },
};
```

### 5.6 서버 — 인메모리 저장소와 route handler

`src/server/reviewStore.ts` 가 후기·프로필·업로드 파일을 들고 있다. **진짜 DB 와 이미지 스토리지(S3 등)가 붙기 전까지 쓰는 임시 구현**이고, API 라우트만 이 파일을 쓰므로 나중에 함수 본문을 쿼리로 바꾸면 화면은 건드릴 필요가 없다.

- 서버를 재시작하면 내용이 초기화된다. **등록한 후기가 사라지는 것은 정상 동작이다.**
- 개발 중 HMR 로 모듈이 다시 평가돼도 값이 날아가지 않도록 `globalThis.__routyDb` 에 담아 둔다.
- 시드 데이터는 `light-sun-serum` 제품의 후기 3건(일본·중국·한국 각 1건)과 프로필 1명(`qwer`)이다.

#### `src/server/reviewStore.ts`

`listReviews` 가 제품 → 국가 순으로 거르고 `createdAt` 내림차순(최신순)으로 정렬한 뒤 `offset`/`limit` 으로 잘라 준다. `total` 과 `averageScore` 는 **자른 뒤가 아니라 필터를 적용한 전체**를 기준으로 계산한다.

```ts
import type { AgeBandCode, AllergenCode, CountryCode, SkinTypeCode } from '@/i18n/types';

/**
 * 후기·프로필·업로드 파일을 들고 있는 임시 저장소.
 *
 * 진짜 DB 와 이미지 스토리지(S3 등)가 붙기 전까지 쓰는 인메모리 구현이다.
 * API 라우트만 이 파일을 쓰고 화면 코드는 쓰지 않으므로, 나중에 이 파일의 함수 본문을
 * DB 쿼리로 바꾸면 화면은 건드릴 필요가 없다.
 *
 * 서버를 재시작하면 내용이 초기화된다. 개발 중 HMR 로 모듈이 다시 평가돼도 값이 날아가지
 * 않도록 globalThis 에 담아 둔다.
 */

export interface StoredReview {
  id: string;
  productId: string;
  nickname: string;
  /** 아바타 이미지가 없을 때 프로필 원에 넣을 이니셜 */
  initial: string;
  country: CountryCode;
  skinType: SkinTypeCode;
  ageBand: AgeBandCode;
  score: number;
  /** ISO 날짜 (YYYY-MM-DD) */
  date: string;
  usageMonths: number;
  verified: boolean;
  body: string;
  /** 트러블 여부/성분 태그 */
  tags: AllergenCode[];
  /** 첨부 사진 URL. 업로드가 끝난 것만 들어온다. */
  photoUrls: string[];
  /** 정렬용. 최신순으로 내려준다. */
  createdAt: number;
}

export interface StoredProfile {
  nickname: string;
  country: CountryCode;
  skinType: SkinTypeCode;
}

export interface StoredUpload {
  id: string;
  contentType: string;
  bytes: Buffer;
}

interface Db {
  reviews: StoredReview[];
  /** null 이면 프로필을 아직 등록하지 않은 사용자 */
  profile: StoredProfile | null;
  uploads: Map<string, StoredUpload>;
  seq: number;
}

const SEED: StoredReview[] = [
  {
    id: 'r1',
    productId: 'light-sun-serum',
    nickname: 'Miku',
    initial: 'M',
    country: 'jp',
    skinType: 'COMBINATION',
    ageBand: '20s',
    score: 5,
    date: '2026-09-12',
    usageMonths: 3,
    verified: true,
    body: '흡수가 빠르고 백탁이 거의 없어서 아침에 바르기 편했습니다. 티존이 번들거리는 편인데 오후까지 크게 무너지지 않았어요.',
    tags: ['fragrance'],
    photoUrls: [],
    createdAt: 3,
  },
  {
    id: 'r2',
    productId: 'light-sun-serum',
    nickname: 'Lin',
    initial: 'L',
    country: 'cn',
    skinType: 'DRY',
    ageBand: '30s',
    score: 4,
    date: '2026-09-05',
    usageMonths: 1,
    verified: true,
    body: '건조한 편이라 보습 크림을 먼저 바르고 사용했습니다. 자극은 없었지만 겨울에는 조금 당길 것 같습니다.',
    tags: ['essentialOil', 'ethanol'],
    photoUrls: [],
    createdAt: 2,
  },
  {
    id: 'r3',
    productId: 'light-sun-serum',
    nickname: 'Soyeon',
    initial: 'S',
    country: 'kr',
    skinType: 'OILY',
    ageBand: 'teens',
    score: 4,
    date: '2026-08-28',
    usageMonths: 2,
    verified: false,
    body: '끈적임이 적어서 마스크를 써도 답답하지 않았어요. 용량 대비 가격도 괜찮은 편입니다.',
    tags: [],
    photoUrls: [],
    createdAt: 1,
  },
];

const globalRef = globalThis as typeof globalThis & { __routyDb?: Db };

function db(): Db {
  if (!globalRef.__routyDb) {
    globalRef.__routyDb = {
      reviews: [...SEED],
      profile: { nickname: 'qwer', country: 'jp', skinType: 'COMBINATION' },
      uploads: new Map(),
      seq: SEED.length,
    };
  }
  return globalRef.__routyDb;
}

export interface ListParams {
  productId: string;
  /** 없으면 전체 국가 */
  country?: CountryCode;
  offset: number;
  limit: number;
}

export interface ListResult {
  items: StoredReview[];
  /** 필터를 적용한 전체 개수 */
  total: number;
  /** 필터를 적용한 평균 별점. 결과가 없으면 0 */
  averageScore: number;
  hasMore: boolean;
}

export function listReviews({ productId, country, offset, limit }: ListParams): ListResult {
  const matched = db()
    .reviews.filter((r) => r.productId === productId)
    .filter((r) => (country ? r.country === country : true))
    .sort((a, b) => b.createdAt - a.createdAt);

  const sum = matched.reduce((acc, r) => acc + r.score, 0);

  return {
    items: matched.slice(offset, offset + limit),
    total: matched.length,
    averageScore: matched.length === 0 ? 0 : sum / matched.length,
    hasMore: offset + limit < matched.length,
  };
}

export interface CreateReviewInput {
  productId: string;
  score: number;
  body: string;
  photoUrls: string[];
}

export function createReview(input: CreateReviewInput): StoredReview {
  const store = db();
  store.seq += 1;

  const profile = store.profile;
  const review: StoredReview = {
    id: `r${store.seq}`,
    productId: input.productId,
    nickname: profile?.nickname ?? 'Guest',
    initial: (profile?.nickname ?? 'G').slice(0, 1).toUpperCase(),
    country: profile?.country ?? 'other',
    skinType: profile?.skinType ?? 'NORMAL',
    ageBand: '20s',
    score: input.score,
    date: new Date().toISOString().slice(0, 10),
    usageMonths: 1,
    verified: false,
    body: input.body,
    tags: [],
    photoUrls: input.photoUrls,
    createdAt: Date.now(),
  };

  store.reviews.push(review);
  return review;
}

export function getProfile(): StoredProfile | null {
  return db().profile;
}

export function putUpload(upload: StoredUpload): void {
  db().uploads.set(upload.id, upload);
}

export function getUpload(id: string): StoredUpload | undefined {
  return db().uploads.get(id);
}

export function nextUploadId(): string {
  const store = db();
  store.seq += 1;
  return `u${store.seq}-${Date.now().toString(36)}`;
}
```

#### `src/app/api/reviews/route.ts` — 후기 조회·등록

`GET` 은 `productId` 가 없으면 400, 모르는 국가 코드면 400 을 돌려준다. `limit` 은 1~50 으로 가둔다. `POST` 는 화면과 **같은 `validateReviewDraft`** 를 다시 호출해 어기면 422 와 함께 어긴 규칙의 키를 내려준다.

```ts
import { NextResponse } from 'next/server';
import { COUNTRY_CODES } from '@/i18n/types';
import type { CountryCode } from '@/i18n/types';
import { MIN_REVIEW_BODY, validateReviewDraft } from '@/lib/app/reviewRules';
import { createReview, listReviews } from '@/server/reviewStore';

/**
 * 후기 목록 조회와 등록.
 *
 * 저장소가 아직 인메모리라 이 파일은 reviewStore 만 부른다.
 * 진짜 DB 가 붙어도 화면 코드는 그대로 두고 reviewStore 안쪽만 바꾸면 된다.
 */

export const dynamic = 'force-dynamic';

const DEFAULT_LIMIT = 2;
const MAX_LIMIT = 50;

const isCountry = (value: string): value is CountryCode =>
  (COUNTRY_CODES as string[]).includes(value);

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;

  const productId = params.get('productId');
  if (!productId) {
    return NextResponse.json({ error: 'productId is required' }, { status: 400 });
  }

  const countryParam = params.get('country');
  if (countryParam && !isCountry(countryParam)) {
    return NextResponse.json({ error: 'unknown country' }, { status: 400 });
  }

  const offset = Math.max(Number(params.get('offset') ?? 0) || 0, 0);
  const limit = Math.min(Math.max(Number(params.get('limit') ?? DEFAULT_LIMIT) || DEFAULT_LIMIT, 1), MAX_LIMIT);

  const result = listReviews({
    productId,
    country: countryParam ? (countryParam as CountryCode) : undefined,
    offset,
    limit,
  });

  return NextResponse.json(result);
}

export async function POST(request: Request) {
  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ error: 'invalid json' }, { status: 400 });
  }

  const draft = payload as {
    productId?: unknown;
    score?: unknown;
    body?: unknown;
    photoUrls?: unknown;
  };

  if (typeof draft.productId !== 'string' || draft.productId.length === 0) {
    return NextResponse.json({ error: 'productId is required' }, { status: 400 });
  }

  const score = typeof draft.score === 'number' ? draft.score : 0;
  const body = typeof draft.body === 'string' ? draft.body : '';

  // 화면에서 먼저 막지만 서버도 같은 규칙으로 한 번 더 본다.
  const problems = validateReviewDraft({ score, body });
  if (problems.length > 0) {
    return NextResponse.json({ error: problems[0], minBody: MIN_REVIEW_BODY }, { status: 422 });
  }

  const photoUrls = Array.isArray(draft.photoUrls)
    ? draft.photoUrls.filter((url): url is string => typeof url === 'string' && url.length > 0)
    : [];

  const review = createReview({ productId: draft.productId, score, body: body.trim(), photoUrls });
  return NextResponse.json(review, { status: 201 });
}
```

#### `src/app/api/profile/me/route.ts` — 프로필

인증이 없어서 저장소에 있는 한 명을 그대로 돌려준다. 프로필을 등록하지 않은 사용자는 `profile` 이 `null` 로 내려간다.

```ts
import { NextResponse } from 'next/server';
import { getProfile } from '@/server/reviewStore';

/**
 * 로그인한 사용자의 프로필.
 * 인증이 아직 없어서 저장소에 있는 한 명을 그대로 돌려준다.
 * 프로필을 등록하지 않은 사용자는 profile 이 null 로 내려간다.
 */
export const dynamic = 'force-dynamic';

export async function GET() {
  return NextResponse.json({ profile: getProfile() });
}
```

#### `src/app/api/uploads/route.ts` — 이미지 업로드

이미지가 아니면 415, 10MB 초과면 413. 통과하면 서버 메모리에 담고 `/api/uploads/{id}` 경로를 돌려준다. S3 같은 실제 스토리지가 붙으면 이 파일만 바꾸면 되고 화면은 url 만 쓰므로 영향이 없다.

```ts
import { NextResponse } from 'next/server';
import { MAX_PHOTO_MB, isPhotoTooLarge } from '@/lib/app/reviewRules';
import { nextUploadId, putUpload } from '@/server/reviewStore';

/**
 * 이미지 업로드. 지금은 서버 메모리에 담아 두고 /api/uploads/{id} 로 돌려준다.
 * S3 같은 실제 스토리지가 붙으면 이 파일만 바꾸면 되고, 화면은 url 만 쓰므로 영향이 없다.
 */
export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  const form = await request.formData();
  const file = form.get('file');

  if (!(file instanceof File)) {
    return NextResponse.json({ error: 'file is required' }, { status: 400 });
  }

  if (!file.type.startsWith('image/')) {
    return NextResponse.json({ error: 'image only' }, { status: 415 });
  }

  if (isPhotoTooLarge(file.size)) {
    return NextResponse.json({ error: 'too large', maxMb: MAX_PHOTO_MB }, { status: 413 });
  }

  const id = nextUploadId();
  putUpload({
    id,
    contentType: file.type,
    bytes: Buffer.from(await file.arrayBuffer()),
  });

  return NextResponse.json({ url: `/api/uploads/${id}` }, { status: 201 });
}
```

#### `src/app/api/uploads/[id]/route.ts` — 이미지 제공

담아 둔 바이트를 그대로 돌려준다. `Cache-Control: no-store` 라서 캐시되지 않는다.

```ts
import { getUpload } from '@/server/reviewStore';

/** 업로드된 이미지를 그대로 돌려준다. */
export const dynamic = 'force-dynamic';

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const upload = getUpload(id);

  if (!upload) return new Response('not found', { status: 404 });

  return new Response(new Uint8Array(upload.bytes), {
    headers: {
      'Content-Type': upload.contentType,
      'Cache-Control': 'no-store',
    },
  });
}
```

---

## 6. 화면 1 — 로그인

### 6.1 무엇을 하는 화면인가

| 항목 | 내용 |
| --- | --- |
| 주소 | `/{locale}/login` (`/` 와 `/{locale}` 둘 다 여기로 온다) |
| 파일 | `src/app/[locale]/login/page.tsx` |
| 입력 | 아이디, 비밀번호 |
| 그 밖의 요소 | 로그인 유지 체크박스, 비밀번호 찾기, CTA, 데모 계정 안내, 소셜 3개(Google · LINE · WeChat), 언어 칩 4개, 회원가입 링크 |
| **온보딩 없음** | 피부 타입·알레르기·설문은 로그인 화면에 넣지 않는다. 회원가입 전용이다 |

### 6.2 레이아웃

```
AuthShell  (min-h-screen, 1024px 이상에서 2단 / 그 아래는 세로로 쌓임)
├ 좌 50%  AuthBrandPanel   bg-pink-50
│          ├ 로고 심볼(82px) + Routy 워드마크(Poppins 50px)
│          ├ 헤드라인 (브랜드 문구, 번역 파일에서 배열로 읽음)
│          ├ 서브카피
│          └ PhotoSlot (실제 매장·제품 사진 자리) + 좌측 하단 체크 배지
└ 우 50%  로그인 폼  max-w-[600px], 세로 가운데 정렬
           ├ AuthTabs (로그인 / 회원가입 — 누르면 라우트 이동)
           ├ 제목 26px + 부제 15px
           ├ Input 아이디 / Input 비밀번호(눈 버튼)
           ├ 로그인 유지 체크박스 · 비밀번호 찾기
           ├ Button cta 54px
           ├ 데모 계정 안내 박스 (pink-50 / pink-200 테두리)
           ├ 구분선 "또는"
           ├ 소셜 버튼 3개 (outline, 아이콘 왼쪽)
           ├ LanguageSwitcher (칩 4개)
           └ 회원가입 링크
```

양쪽 모두 세로 가운데 정렬이라 두 단의 내용이 같은 선에서 만난다. 브랜드 블록은 세로 여유가 있을 때(`min-height:800px`)만 상단에 `absolute` 로 고정해서 아래 사진이 패널 정중앙에 오게 하고, 창이 낮으면 일반 흐름으로 돌아가 사진과 겹치지 않는다.

### 6.3 로그인이 실제로 하는 일

1. zod `loginSchema` 로 **값이 비어 있는지만** 본다.
2. 통과하면 `isDemoAccount(userId, password)` 로 `qwer` / `12345` 와 비교한다. **진짜 인증이 아니다.**
3. 틀리면 비밀번호 칸 아래에 `invalidCredentials` 문구를 띄우고 그 칸으로 포커스를 옮긴다.
4. 맞으면 `{ locale, userId, remember }` 를 `console.log` + `sessionStorage['routy.draftLogin']` 에 넣고 `/{locale}/app` 으로 이동한다. **비밀번호는 찍지도 저장하지도 않는다.**
5. 이동 직전에 스토어의 비밀번호를 비운다. 제출이 끝났으면 평문을 메모리에 들고 있을 이유가 없다.

비밀번호 찾기와 소셜 버튼은 아직 기능이 없어서 "준비 중" 토스트를 띄운다. 토스트는 `fixed` 라서 framer-motion 이 `transform` 을 거는 패널 **바깥**에 두고, 가운데 정렬도 래퍼가 맡는다(motion 이 transform 을 덮어쓰기 때문).

#### `src/app/[locale]/login/page.tsx` (전문)

로그인 화면 본체.

```tsx
'use client';

import { useEffect, useRef, useState } from 'react';
import { IconBrandGoogle, IconBrandLine, IconBrandWechat } from '@tabler/icons-react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { AnimatePresence, motion } from 'framer-motion';
import { useLocale, useTranslations } from 'next-intl';
import AuthShell from '@/components/auth/AuthShell';
import AuthTabs from '@/components/auth/AuthTabs';
import Button from '@/components/ui/Button';
import Input from '@/components/ui/Input';
import LanguageSwitcher from '@/components/ui/LanguageSwitcher';
import { Link, useRouter } from '@/i18n/navigation';
import type { AuthErrorKey } from '@/i18n/types';
import { isDemoAccount } from '@/lib/auth/demoAccount';
import { loginSchema } from '@/lib/validation/auth';
import type { LoginFormValues } from '@/lib/validation/auth';
import { useAuthFormStore } from '@/stores/authFormStore';

const DRAFT_KEY = 'routy.draftLogin';

/** 로그인 화면에는 온보딩(피부 타입·알레르기·설문)을 넣지 않는다. */
export default function LoginPage() {
  const router = useRouter();
  const locale = useLocale();
  const t = useTranslations('auth.login');
  const tCommon = useTranslations('common');
  const tError = useTranslations('auth.errors');

  // 언어를 바꾸면 이 페이지가 다시 마운트되므로 치던 값은 스토어에서 되살린다.
  const setLoginField = useAuthFormStore((s) => s.setLoginField);
  const remember = useAuthFormStore((s) => s.login.remember);
  const savedDraft = useAuthFormStore.getState().login;

  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const {
    register,
    handleSubmit,
    setError,
    setFocus,
    formState: { errors },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    mode: 'onSubmit',
    defaultValues: { userId: savedDraft.userId, password: savedDraft.password },
  });

  useEffect(
    () => () => {
      if (toastTimer.current) clearTimeout(toastTimer.current);
    },
    [],
  );

  const showToast = (msg: string) => {
    setToast(msg);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 2200);
  };

  const message = (key?: string) => (key ? tError(key as AuthErrorKey) : undefined);

  const onSubmit = (values: LoginFormValues) => {
    // 서버가 없어서 데모 계정과 값만 비교한다. 진짜 인증이 아니다.
    if (!isDemoAccount(values.userId, values.password)) {
      setError('password', { message: 'invalidCredentials' satisfies AuthErrorKey });
      setFocus('password');
      return;
    }

    const draft = { locale, userId: values.userId, remember };

    // 비밀번호는 찍지도 저장하지도 않는다.
    console.log('[Routy] login', draft);

    try {
      window.sessionStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
    } catch {
      // 저장이 막혀도 화면 이동은 계속한다.
    }

    // 제출이 끝났으면 평문 비밀번호를 메모리에 들고 있을 이유가 없다.
    setLoginField('password', '');

    router.push('/app');
  };

  const socials = [
    { key: 'google', label: t('social.google'), Icon: IconBrandGoogle },
    { key: 'line', label: t('social.line'), Icon: IconBrandLine },
    { key: 'wechat', label: t('social.wechat'), Icon: IconBrandWechat },
  ] as const;

  return (
    <>
      <AuthShell>
        <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex flex-col gap-4">
          <AuthTabs value="login" />

          <header className="flex flex-col gap-1">
            <h1 className="text-[26px] font-bold leading-tight text-ink-900">{t('title')}</h1>
            <p className="text-[15px] leading-relaxed text-ink-700">{t('subtitle')}</p>
          </header>

          <section className="flex flex-col gap-[13px]">
            <Input
              label={t('fields.userId.label')}
              type="text"
              autoComplete="username"
              placeholder={t('fields.userId.placeholder')}
              error={message(errors.userId?.message)}
              {...register('userId', {
                onChange: (event) => setLoginField('userId', event.target.value),
              })}
            />
            <Input
              label={t('fields.password.label')}
              autoComplete="current-password"
              placeholder={t('fields.password.placeholder')}
              reveal
              revealShowLabel={tCommon('passwordShow')}
              revealHideLabel={tCommon('passwordHide')}
              error={message(errors.password?.message)}
              {...register('password', {
                onChange: (event) => setLoginField('password', event.target.value),
              })}
            />
          </section>

          <div className="-mt-1 flex items-center justify-between">
            <label className="flex cursor-pointer items-center gap-2 text-[14px] text-ink-700">
              <input
                type="checkbox"
                checked={remember}
                onChange={(event) => setLoginField('remember', event.target.checked)}
                className="h-[18px] w-[18px] rounded border-line accent-pink-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-400 focus-visible:ring-offset-2"
              />
              {t('remember')}
            </label>

            <button
              type="button"
              onClick={() => showToast(t('soonToast'))}
              className="ui-transition rounded text-[14px] font-bold text-pink-600 underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-400 focus-visible:ring-offset-2"
            >
              {t('forgot')}
            </button>
          </div>

          <Button type="submit" variant="primary" size="cta" fullWidth>
            {t('cta')}
          </Button>

          {/* 서버가 없어서 둔 임시 계정 안내. 진짜 인증이 붙으면 지운다. */}
          <p className="-mt-2 rounded-[10px] border border-pink-200 bg-pink-50 px-3 py-2 text-[13px] font-bold text-pink-700">
            {t('demoHint')}
          </p>

          <div className="flex items-center gap-3" aria-hidden="true">
            <span className="h-px flex-1 bg-lineSoft" />
            <span className="text-[13px] text-ink-700">{t('dividerOr')}</span>
            <span className="h-px flex-1 bg-lineSoft" />
          </div>

          <div className="flex flex-col gap-1.5">
            {socials.map(({ key, label, Icon }) => (
              <Button
                key={key}
                variant="outline"
                justify="start"
                fullWidth
                onClick={() => showToast(t('soonToast'))}
              >
                <Icon size={20} stroke={1.8} aria-hidden="true" className="shrink-0 text-ink-700" />
                {label}
              </Button>
            ))}
          </div>

          <LanguageSwitcher label={tCommon('languageLabel')} />

          <p className="text-[14px] text-ink-700">
            {t('noAccount')}{' '}
            <Link
              href="/signup"
              className="ui-transition rounded font-bold text-pink-600 underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-400 focus-visible:ring-offset-2"
            >
              {t('toSignup')}
            </Link>
          </p>
        </form>
      </AuthShell>

      {/* 토스트는 fixed 라서 framer-motion 이 transform 을 거는 패널 바깥에 둔다. */}
      <div aria-live="polite" className="sr-only">
        {toast}
      </div>

      {/* 가운데 정렬은 래퍼가 맡는다. motion 이 transform 을 덮어쓰기 때문이다. */}
      <div className="pointer-events-none fixed inset-x-0 bottom-6 z-50 flex justify-center px-4">
        <AnimatePresence>
          {toast ? (
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 8 }}
              transition={{ duration: 0.18, ease: 'easeOut' }}
              className="rounded-[12px] bg-brandBlack px-5 py-2.5 text-[13.5px] font-bold text-white shadow-soft"
            >
              {toast}
            </motion.div>
          ) : null}
        </AnimatePresence>
      </div>
    </>
  );
}
```

#### `src/components/auth/AuthShell.tsx`

로그인과 회원가입이 공유하는 2단 레이아웃. 진입할 때 12px 위로 올라오며 페이드 인한다(150~250ms, ease-out).

```tsx
'use client';

import { motion } from 'framer-motion';
import type { ReactNode } from 'react';
import AuthBrandPanel from './AuthBrandPanel';

/** 진입 시 12px 위로 올라오며 페이드 인. 모션은 150~250ms, ease-out. */
const rise = {
  initial: { opacity: 0, y: 12 },
  animate: { opacity: 1, y: 0 },
};

/**
 * 두 화면이 공유하는 2단 레이아웃.
 * 화면 폭을 그대로 반씩 쓰고, 양쪽 모두 세로 가운데 정렬이라 두 단의 내용이 같은 선에서 만난다.
 * 1024px 이상에서만 2단이고 그 아래에서는 브랜드 패널이 위로 접힌다.
 */
export default function AuthShell({ children }: { children: ReactNode }) {
  return (
    <main className="min-h-screen bg-white">
      <div className="grid min-h-screen grid-cols-1 lg:grid-cols-2">
        <motion.div
          {...rise}
          transition={{ duration: 0.24, ease: 'easeOut' }}
          className="flex bg-pink-50"
        >
          <AuthBrandPanel />
        </motion.div>

        <motion.div
          {...rise}
          transition={{ duration: 0.24, ease: 'easeOut', delay: 0.06 }}
          className="flex items-center justify-center bg-white px-[36px] py-[40px]"
        >
          <div className="w-full max-w-[600px]">{children}</div>
        </motion.div>
      </div>
    </main>
  );
}
```

#### `src/components/auth/AuthBrandPanel.tsx`

좌측 브랜드 패널. 헤드라인·서브카피를 번역 파일에서 **배열**로 읽어 줄 단위로 그린다.

```tsx
'use client';

import { IconCheck } from '@tabler/icons-react';
import { useTranslations } from 'next-intl';
import PhotoSlot from '@/components/ui/PhotoSlot';
import RoutyMark from './RoutyMark';

/**
 * 로그인과 회원가입이 공유하는 좌측 브랜드 패널.
 * 사진은 패널의 정중앙, 브랜드 블록은 좌측 상단에 고정한다.
 */
export default function AuthBrandPanel() {
  const t = useTranslations('common');
  const headline = t.raw('brand.headline') as string[];
  const subcopy = t.raw('brand.subcopy') as string[];

  return (
    <aside className="relative flex w-full flex-col justify-center bg-pink-50 px-[36px] py-[44px]">
      {/*
        세로 여유가 있을 때만 상단에 고정한다. 그래야 아래 사진이 패널 정중앙에 온다.
        창이 낮으면 일반 흐름으로 돌아가 사진과 겹치지 않는다.
      */}
      <div className="mb-9 w-full max-w-[560px] lg:[@media(min-height:800px)]:absolute lg:[@media(min-height:800px)]:inset-x-[36px] lg:[@media(min-height:800px)]:top-[44px] lg:[@media(min-height:800px)]:mb-0">
        {/* 로고와 워드마크는 한 줄에 나란히 */}
        <div className="flex items-center gap-3.5">
          <RoutyMark />
          <p className="font-wordmark text-[50px] font-bold leading-none tracking-[-0.5px] text-brandBlack">
            {t('wordmark')}
          </p>
        </div>

        <h2 className="mt-7 text-[26px] font-bold leading-[1.55] text-ink-900">
          {headline.map((line) => (
            <span key={line} className="block">
              {line}
            </span>
          ))}
        </h2>

        <p className="mt-3 text-[15px] leading-[1.6] text-pink-700">
          {subcopy.map((line) => (
            <span key={line} className="block">
              {line}
            </span>
          ))}
        </p>
      </div>

      {/* 실제 매장·제품 사진이 들어올 자리. 임의 일러스트로 채우지 않는다. */}
      <div className="relative mx-auto w-full max-w-[560px]">
        <PhotoSlot
          hint={t('brand.photoHint')}
          aspect={false}
          className="h-[300px] max-sm:aspect-video max-sm:h-auto"
        />

        <div className="absolute bottom-4 right-4 flex items-center gap-2.5 rounded-[14px] bg-white px-4 py-2.5 shadow-soft max-sm:hidden">
          <span className="flex h-[28px] w-[28px] shrink-0 items-center justify-center rounded-full bg-green-50">
            <IconCheck size={16} stroke={2.4} className="text-green-600" aria-hidden="true" />
          </span>
          <span className="flex flex-col leading-tight">
            <span className="text-[13px] font-bold text-brandBlack">{t('brand.badge.title')}</span>
            <span className="text-[12px] text-ink-700">{t('brand.badge.caption')}</span>
          </span>
        </div>
      </div>
    </aside>
  );
}
```

#### `src/components/auth/AuthTabs.tsx`

로그인 / 회원가입 탭. 공통 `Tabs` 를 쓰고, 누르면 현재 언어를 유지한 채 해당 라우트로 이동한다.

```tsx
'use client';

import { useTranslations } from 'next-intl';
import Tabs from '@/components/ui/Tabs';
import { useRouter } from '@/i18n/navigation';

const ROUTES: Record<string, '/login' | '/signup'> = {
  login: '/login',
  signup: '/signup',
};

/** 로그인 / 회원가입 탭. 누르면 현재 언어를 유지한 채 해당 라우트로 이동한다. */
export default function AuthTabs({ value }: { value: 'login' | 'signup' }) {
  const router = useRouter();
  const t = useTranslations('common.tabs');

  return (
    <Tabs
      label={`${t('login')} / ${t('signup')}`}
      items={[
        { value: 'login', label: t('login') },
        { value: 'signup', label: t('signup') },
      ]}
      value={value}
      onChange={(next) => {
        if (next !== value) router.push(ROUTES[next]);
      }}
    />
  );
}
```

#### `src/components/auth/RoutyMark.tsx`

로고 심볼. 지급받은 `routy-logo.svg` 를 그대로 옮긴 것으로 색과 좌표는 원본 값이라 임의로 바꾸지 않는다. 장식용이라 `aria-hidden` 이고, 옆의 워드마크가 이름을 읽어 준다. 서비스 화면 헤더도 이 컴포넌트를 `size={40}` 으로 쓴다.

```tsx
/**
 * Routy 로고 심볼. 지급받은 routy-logo.svg 를 그대로 옮긴 것이다.
 * 색과 좌표는 원본 값이라 임의로 바꾸지 않는다.
 * 장식용이라 스크린리더에서는 감춘다. 옆의 워드마크가 이름을 읽어 준다.
 */
export default function RoutyMark({ size = 82 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 120 120"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      focusable="false"
    >
      <rect width="120" height="120" rx="30" fill="#ED93B1" />

      <g clipPath="url(#routyMarkClip)">
        {/* 매장을 잇는 동선 */}
        <path
          d="M70.5 49 C 84 62 56 66 52 80 C 49 94 66 101 82 101"
          fill="none"
          stroke="#FFFFFF"
          strokeWidth="19"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M70.5 49 C 84 62 56 66 52 80 C 49 94 66 101 82 101"
          fill="none"
          stroke="#ED93B1"
          strokeWidth="2.6"
          strokeLinecap="round"
          strokeDasharray="6 6"
        />

        {/* 도착 지점 핀 */}
        <path d="M93 106 C82 92 84 81 93 81 C102 81 104 92 93 106 Z" fill="#1D9E75" />
        <circle cx="93" cy="89" r="4.6" fill="#FFFFFF" />

        {/* 화장품 튜브 */}
        <g transform="translate(50 33) rotate(38)">
          <rect x="-42" y="-16" width="10" height="32" rx="2.5" fill="#FFFFFF" />
          <rect x="-40" y="-13" width="1.3" height="26" rx="0.6" fill="#ED93B1" />
          <rect x="-37.6" y="-13" width="1.3" height="26" rx="0.6" fill="#ED93B1" />
          <rect x="-35.2" y="-13" width="1.3" height="26" rx="0.6" fill="#ED93B1" />
          <rect x="-32.8" y="-13" width="1.3" height="26" rx="0.6" fill="#ED93B1" />
          <path
            d="M-33 -15.5 L6 -13 Q12 -12.5 12 -8 L12 8 Q12 12.5 6 13 L-33 15.5 Z"
            fill="#FFFFFF"
          />
          <rect x="-27" y="-8.5" width="21" height="17" rx="4" fill="#ED93B1" />
          <rect x="12" y="-9" width="15" height="18" rx="4" fill="#D4537E" />
          <rect x="15.5" y="-9" width="1.6" height="18" fill="#993556" opacity="0.5" />
        </g>
      </g>

      <defs>
        <clipPath id="routyMarkClip">
          <rect width="120" height="120" rx="30" />
        </clipPath>
      </defs>
    </svg>
  );
}
```

---

## 7. 화면 2 — 회원가입

### 7.1 무엇을 하는 화면인가

| 항목 | 내용 |
| --- | --- |
| 주소 | `/{locale}/signup` |
| 파일 | `src/app/[locale]/signup/page.tsx` + `src/components/auth/OnboardingFields.tsx` |
| 필수 입력 | 이메일, 비밀번호, 국가, 나이대 |
| 선택 입력(온보딩) | 피부 타입, 민감성 여부, 피하고 싶은 성분(프리셋 5개 + 직접 추가) |
| 레이아웃 | 로그인과 **같은 `AuthShell`** — 좌측 브랜드 패널도 동일 |

로그인은 아이디 방식이지만 **회원가입은 이메일을 받는다.** 로그인만 아이디로 바꾼 것은 데모 계정(`qwer`)으로 서비스 화면까지 들어갈 수 있게 하기 위해서다.

### 7.2 온보딩 진입 영역 — 이 화면의 핵심

```
┌──────────────────────────────────────────┬──────────────┐
│ ✨ 내 피부 정보 작성하기            ⌄     │  건너뛰기     │
└──────────────────────────────────────────┴──────────────┘
          ↑ 누르면 펼침/접힘                    ↑ 누르면 SKIPPED
   (WRITING 이면 건너뛰기가 dim)        (SKIPPED 면 작성하기가 dim)

펼쳐졌을 때 (Collapse 안)
├ 피부 타입 카드 4개   (하나 고르면 나머지 3개가 dim)
├ 민감성 칩 + 설명     (피부타입을 골랐는데 민감성을 안 눌렀으면 dim)
└ 알레르기 성분
   ├ 프리셋 칩 5개 (향료 · 에센셜오일 · 파라벤 · 에탄올 · 실리콘) — 다중 선택
   ├ 기타 칩 → 누르면 입력란이 열림
   └ 직접 추가한 성분 칩 목록 (각각 X 버튼)
```

**기본 상태(`IDLE`)에서는 피부타입·알레르기 입력란이 아예 보이지 않는다.** `Collapse` 가 `max-height: 0` 이고 내부는 `inert` 라서 Tab 키도 들어가지 않는다.

| 두 버튼의 차이 | `closeOnboarding()` (작성하기 재클릭) | `skipOnboarding()` (건너뛰기) |
| --- | --- | --- |
| 상태 | `IDLE` | `SKIPPED` |
| 고른 값 | **남는다** | **전부 비워진다** |

dim 은 전부 스토어 셀렉터로 계산한 파생 값이고, **`disabled` 가 아니라 시각 효과일 뿐이라 버튼은 계속 눌린다.**

### 7.3 기타 성분을 추가할 때

1. 입력란에서 **Enter** 를 누르면 폼 제출이 아니라 칩 추가로 받는다(`event.preventDefault()`).
2. `checkCustomAvoided()` 가 2~40자 · 중복 · 10개 제한을 보고, 걸리면 번역 키를 돌려주어 입력란 아래에 오류로 띄운다.
3. 통과하면 칩이 추가되고 입력란이 비워진다.

추가된 칩은 `Chip` 컴포넌트를 쓰지 않고 따로 짰다. **버튼 안에 버튼(X)을 넣을 수 없기** 때문이다.

### 7.4 제출하면 무엇이 일어나는가

필수 4개를 zod `signupSchema` 로 검사하고(온보딩 값은 전부 선택이라 검사하지 않는다), 통과하면 아래 값을 `console.log` + `sessionStorage['routy.draftSignup']` 에 넣고 `/{locale}/welcome` 으로 이동한다. **서버로 보내지 않는다.**

```
{ locale, email, password, countryCode, ageBand,
  onboardingMode, skinType, isSensitive, presetAvoided, customAvoided }
```

이동 직전에 스토어의 비밀번호를 비운다.

#### `src/app/[locale]/signup/page.tsx` (전문)

회원가입 화면 본체. 온보딩 진입 영역의 두 버튼과 `Collapse` 가 여기 있다.

```tsx
'use client';

import { IconChevronDown, IconSparkles } from '@tabler/icons-react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { useLocale, useTranslations } from 'next-intl';
import clsx from 'clsx';
import AuthShell from '@/components/auth/AuthShell';
import AuthTabs from '@/components/auth/AuthTabs';
import OnboardingFields from '@/components/auth/OnboardingFields';
import Button from '@/components/ui/Button';
import Collapse from '@/components/ui/Collapse';
import Input from '@/components/ui/Input';
import LanguageSwitcher from '@/components/ui/LanguageSwitcher';
import Select from '@/components/ui/Select';
import { useRouter } from '@/i18n/navigation';
import { AGE_BAND_CODES, COUNTRY_CODES } from '@/i18n/types';
import type { AuthErrorKey } from '@/i18n/types';
import { signupSchema } from '@/lib/validation/auth';
import type { SignupFormValues } from '@/lib/validation/auth';
import { useAuthFormStore } from '@/stores/authFormStore';
import {
  selectIsExpanded,
  selectSkipDim,
  selectWriteDim,
  useSignupStore,
} from '@/stores/signupStore';

const ONBOARDING_ID = 'signup-onboarding';
const DRAFT_KEY = 'routy.draftSignup';

const FOCUS_RING =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-400 focus-visible:ring-offset-2';

export default function SignupPage() {
  const router = useRouter();
  const locale = useLocale();
  const t = useTranslations('auth.signup');
  const tCommon = useTranslations('common');
  const tError = useTranslations('auth.errors');

  // 온보딩 상태는 전부 스토어에. dim 은 셀렉터로만 읽는다.
  const onboardingMode = useSignupStore((s) => s.onboardingMode);
  const skinType = useSignupStore((s) => s.skinType);
  const isSensitive = useSignupStore((s) => s.isSensitive);
  const presetAvoided = useSignupStore((s) => s.presetAvoided);
  const customAvoided = useSignupStore((s) => s.customAvoided);
  const openOnboarding = useSignupStore((s) => s.openOnboarding);
  const closeOnboarding = useSignupStore((s) => s.closeOnboarding);
  const skipOnboarding = useSignupStore((s) => s.skipOnboarding);
  const expanded = useSignupStore(selectIsExpanded);
  const writeDim = useSignupStore(selectWriteDim);
  const skipDim = useSignupStore(selectSkipDim);

  // 언어를 바꾸면 이 페이지가 다시 마운트되므로 치던 값은 스토어에서 되살린다.
  const setSignupField = useAuthFormStore((s) => s.setSignupField);
  const savedDraft = useAuthFormStore.getState().signup;

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<SignupFormValues>({
    resolver: zodResolver(signupSchema),
    mode: 'onSubmit',
    defaultValues: savedDraft,
  });

  const message = (key?: string) => (key ? tError(key as AuthErrorKey) : undefined);

  const onSubmit = (values: SignupFormValues) => {
    const draft = {
      locale,
      email: values.email,
      password: values.password,
      countryCode: values.countryCode,
      ageBand: values.ageBand,
      onboardingMode,
      skinType,
      isSensitive,
      presetAvoided,
      customAvoided,
    };

    console.log('[Routy] signup', draft);

    try {
      window.sessionStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
    } catch {
      // 저장이 막혀도 화면 이동은 계속한다.
    }

    // 제출이 끝났으면 평문 비밀번호를 메모리에 들고 있을 이유가 없다.
    setSignupField('password', '');

    router.push('/welcome');
  };

  return (
    <AuthShell>
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex flex-col gap-4">
        <AuthTabs value="signup" />

        <header className="flex flex-col gap-1">
          <h1 className="text-[26px] font-bold leading-tight text-ink-900">{t('title')}</h1>
          <p className="text-[15px] leading-relaxed text-ink-700">{t('subtitle')}</p>
        </header>

        <section className="flex flex-col gap-[13px]">
          <Input
            label={t('fields.email.label')}
            type="email"
            autoComplete="email"
            placeholder={t('fields.email.placeholder')}
            error={message(errors.email?.message)}
            {...register('email', {
              onChange: (event) => setSignupField('email', event.target.value),
            })}
          />
          <Input
            label={t('fields.password.label')}
            autoComplete="new-password"
            placeholder={t('fields.password.placeholder')}
            reveal
            revealShowLabel={tCommon('passwordShow')}
            revealHideLabel={tCommon('passwordHide')}
            error={message(errors.password?.message)}
            {...register('password', {
              onChange: (event) => setSignupField('password', event.target.value),
            })}
          />

          <div className="grid grid-cols-2 gap-2">
            <Select
              label={t('fields.country.label')}
              error={message(errors.countryCode?.message)}
              {...register('countryCode', {
                onChange: (event) => setSignupField('countryCode', event.target.value),
              })}
            >
              {COUNTRY_CODES.map((code) => (
                <option key={code} value={code}>
                  {t(`countries.${code}`)}
                </option>
              ))}
            </Select>

            <Select
              label={t('fields.ageRange.label')}
              error={message(errors.ageBand?.message)}
              {...register('ageBand', {
                onChange: (event) => setSignupField('ageBand', event.target.value),
              })}
            >
              <option value="">{t('fields.ageRange.placeholder')}</option>
              {AGE_BAND_CODES.map((code) => (
                <option key={code} value={code}>
                  {t(`ageRanges.${code}`)}
                </option>
              ))}
            </Select>
          </div>
        </section>

        {/* 온보딩 진입. 기본 상태에서 아래 입력란은 보이지 않는다. */}
        <section className="flex flex-col">
          <div className="flex items-stretch gap-2">
            <button
              type="button"
              onClick={expanded ? closeOnboarding : openOnboarding}
              aria-expanded={expanded}
              aria-controls={ONBOARDING_ID}
              className={clsx(
                'touch-target ui-transition flex flex-1 items-center gap-2.5 rounded-[12px] border border-pink-200 bg-pink-50 px-3 py-2.5 text-left',
                FOCUS_RING,
                writeDim && 'dimmed',
              )}
            >
              <span className="flex h-[32px] w-[32px] shrink-0 items-center justify-center rounded-full bg-[#F3D6DF]">
                <IconSparkles size={18} stroke={2} className="text-pink-600" aria-hidden="true" />
              </span>
              <span className="flex-1 text-[15px] font-bold leading-tight text-[#5B2436]">
                {t('onboarding.open')}
              </span>
              <IconChevronDown
                size={20}
                stroke={2}
                aria-hidden="true"
                className={clsx(
                  'shrink-0 text-[#5B2436] transition-transform duration-200 ease-out',
                  expanded && 'rotate-180',
                )}
              />
            </button>

            <button
              type="button"
              onClick={skipOnboarding}
              aria-pressed={onboardingMode === 'SKIPPED'}
              className={clsx(
                'touch-target ui-transition shrink-0 rounded-[14px] border px-[18px] text-[13.5px] font-bold',
                FOCUS_RING,
                onboardingMode === 'SKIPPED'
                  ? 'border-pink-600 bg-pink-600 text-white'
                  : 'border-line bg-white text-ink-700',
                skipDim && 'dimmed',
              )}
            >
              {t('onboarding.skip')}
            </button>
          </div>

          <Collapse open={expanded} id={ONBOARDING_ID}>
            <OnboardingFields />
          </Collapse>
        </section>

        <LanguageSwitcher label={tCommon('languageLabel')} />

        <Button type="submit" variant="primary" size="cta" fullWidth>
          {t('cta')}
        </Button>

        <p className="text-[13px] leading-relaxed text-ink-700">{t('notice')}</p>
      </form>
    </AuthShell>
  );
}
```

#### `src/components/auth/OnboardingFields.tsx` (전문)

펼쳤을 때 나오는 피부 타입 · 민감성 · 알레르기 성분. 맨 아래 `SkinTypeCardItem` 을 따로 둔 이유는 **카드마다 자기 dim 만 구독**하게 해서 한 카드를 고를 때 네 카드가 전부 리렌더되지 않게 하기 위해서다. 자가진단 설문은 넣지 않는다 — 선택지 4개와 건너뛰기만으로 끝난다.

```tsx
'use client';

import { useId, useState } from 'react';
import { IconX } from '@tabler/icons-react';
import { useTranslations } from 'next-intl';
import Chip from '@/components/ui/Chip';
import Collapse from '@/components/ui/Collapse';
import Input from '@/components/ui/Input';
import SkinTypeCard from '@/components/ui/SkinTypeCard';
import { ALLERGEN_CODES, SKIN_TYPE_CODES } from '@/i18n/types';
import type { AuthErrorKey, SkinTypeCode } from '@/i18n/types';
import { checkCustomAvoided } from '@/lib/validation/auth';
import { selectSensitiveDim, selectSkinTypeCardDim, useSignupStore } from '@/stores/signupStore';

const OTHER_PANEL_ID = 'signup-allergy-other';

/**
 * 피부 타입 / 민감성 / 알레르기 성분.
 * 상태는 전부 signupStore 에 있고, dim 은 스토어 셀렉터로만 계산한다.
 * 자가진단 설문은 넣지 않는다. 선택지 4개와 건너뛰기만으로 끝난다.
 */
export default function OnboardingFields() {
  const t = useTranslations('auth.signup');
  const tError = useTranslations('auth.errors');

  const isSensitive = useSignupStore((s) => s.isSensitive);
  const presetAvoided = useSignupStore((s) => s.presetAvoided);
  const customAvoided = useSignupStore((s) => s.customAvoided);
  const toggleSensitive = useSignupStore((s) => s.toggleSensitive);
  const togglePreset = useSignupStore((s) => s.togglePreset);
  const addCustom = useSignupStore((s) => s.addCustom);
  const removeCustom = useSignupStore((s) => s.removeCustom);
  const sensitiveDim = useSignupStore(selectSensitiveDim);

  const [otherOpen, setOtherOpen] = useState(false);
  const [draft, setDraft] = useState('');
  const [draftError, setDraftError] = useState<AuthErrorKey | null>(null);
  const hintId = useId();

  const commitDraft = () => {
    const problem = checkCustomAvoided(customAvoided, draft);
    if (problem) {
      setDraftError(problem);
      return;
    }
    addCustom(draft);
    setDraft('');
    setDraftError(null);
  };

  return (
    <div className="flex flex-col gap-6 pt-5">
      <section className="flex flex-col gap-2">
        <div className="flex flex-col gap-0.5">
          <h3 className="text-[15px] font-bold text-ink-900">{t('skinType.label')}</h3>
          <p className="text-[13.5px] leading-relaxed text-ink-700">{t('skinType.help')}</p>
        </div>

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {SKIN_TYPE_CODES.map((code) => (
            <SkinTypeCardItem key={code} code={code} />
          ))}
        </div>
      </section>

      <section className="flex flex-wrap items-center gap-2">
        <Chip selected={isSensitive} dim={sensitiveDim} onClick={toggleSensitive}>
          {t('sensitive.chip')}
        </Chip>
        <span className="text-[13.5px] text-ink-700">{t('sensitive.desc')}</span>
      </section>

      <section className="flex flex-col gap-2">
        <div className="flex flex-col gap-0.5">
          <h3 className="text-[15px] font-bold text-ink-900">{t('allergy.label')}</h3>
          <p className="text-[13.5px] leading-relaxed text-ink-700">{t('allergy.help')}</p>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {ALLERGEN_CODES.map((code) => (
            <Chip
              key={code}
              selected={presetAvoided.includes(code)}
              onClick={() => togglePreset(code)}
            >
              {t(`allergy.options.${code}`)}
            </Chip>
          ))}

          <Chip
            selected={otherOpen}
            onClick={() => setOtherOpen((prev) => !prev)}
            aria-expanded={otherOpen}
            aria-controls={OTHER_PANEL_ID}
          >
            {t('allergy.other')}
          </Chip>
        </div>

        {/* 직접 추가한 성분. 버튼 안에 버튼을 넣을 수 없어 칩 컴포넌트를 쓰지 않고 따로 짠다. */}
        {customAvoided.length > 0 ? (
          <ul className="flex flex-wrap gap-1.5 pt-0.5">
            {customAvoided.map((name) => (
              <li
                key={name}
                className="inline-flex h-[38px] items-center gap-1 rounded-full bg-pink-100 pl-[18px] pr-2 text-[14.5px] font-bold leading-none text-pink-600"
              >
                {name}
                <button
                  type="button"
                  onClick={() => removeCustom(name)}
                  aria-label={`${t('allergy.otherRemove')} ${name}`}
                  className="ui-transition flex h-7 w-7 items-center justify-center rounded-full text-pink-600 hover:bg-pink-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-400"
                >
                  <IconX size={15} stroke={2.2} aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        ) : null}

        <Collapse open={otherOpen} id={OTHER_PANEL_ID}>
          <div className="pt-2">
            <Input
              label={t('allergy.otherLabel')}
              placeholder={t('allergy.otherPlaceholder')}
              value={draft}
              aria-describedby={hintId}
              error={draftError ? tError(draftError) : undefined}
              onChange={(event) => {
                setDraft(event.target.value);
                if (draftError) setDraftError(null);
              }}
              onKeyDown={(event) => {
                if (event.key !== 'Enter') return;
                // 엔터는 폼 제출이 아니라 칩 추가로 받는다.
                event.preventDefault();
                commitDraft();
              }}
            />
            <p id={hintId} className="-mt-0.5 text-[13px] leading-relaxed text-ink-700">
              {t('allergy.otherEnterHint')} · {t('allergy.otherHelp')}
            </p>
          </div>
        </Collapse>
      </section>
    </div>
  );
}

/** 카드마다 자기 dim 만 구독하도록 분리한다. */
function SkinTypeCardItem({ code }: { code: SkinTypeCode }) {
  const t = useTranslations('auth.signup.skinType.options');
  const selected = useSignupStore((s) => s.skinType === code);
  const dim = useSignupStore(selectSkinTypeCardDim(code));
  const selectSkinType = useSignupStore((s) => s.selectSkinType);

  return (
    <SkinTypeCard
      title={t(`${code}.title`)}
      description={t(`${code}.desc`)}
      selected={selected}
      dim={dim}
      onClick={() => selectSkinType(code)}
    />
  );
}
```

---

## 8. 화면 3 — 메인(공유 껍데기)

### 8.1 세 화면이 공유하는 구조

로그인 이후 화면은 **전체 화면**이다. 처음엔 프로토타입대로 800px 카드로 만들었다가 "너무 작다"는 피드백을 받고 전체 화면으로 바꾸고 타이포를 약 1.2배 키웠다.

```
AppShell  h-screen
├ AppHeader  72px 고정
│   좌: 로고(40px) + Routy 워드마크(30px)  → /app 링크
│   ─ flex-1 빈 공간 ─
│   우: 언어 표시 · My Page 버튼 · 프로필 아이콘(36px 원)
└ 본문  grid lg:[40% 60%]   (1024px 이하에서는 위아래로 쌓임)
    ├ 좌 40%  화면마다 다른 패널 (children) — bg-blush-50, 세로 스크롤
    │          /app          → RankingPanel  (9장)
    │          /app/reviews  → ReviewsPanel  (10장)
    │          /app/reviews/new → 후기 작성 폼 (이 문서 범위 밖)
    └ 우 60%  ChatPanel — 세 화면 모두 동일
```

| 주소 | 좌측 패널 | 비고 |
| --- | --- | --- |
| `/{locale}/app` | `RankingPanel` | **메인** |
| `/{locale}/app/reviews` | `ReviewsPanel` | 후기 목록 |
| `/{locale}/app/reviews/new` | 세로 한 컬럼(760px) | 후기 작성 — `AppShell` 을 쓰지 않는다 |

`/{locale}/app/page.tsx` 와 `/{locale}/app/reviews/page.tsx` 는 각각 11줄·11줄짜리 서버 컴포넌트다. 하는 일이 `AppShell` 에 패널 하나를 끼우는 것뿐이기 때문이다.

### 8.2 탭을 바꿀 때 스크롤을 되돌리는 처리

두 화면이 같은 자리에서 같은 모양의 스크롤 컨테이너를 그리기 때문에, React 가 DOM 을 재사용하면서 **스크롤 위치가 남을 수 있다.** 그래서 `AppShell` 이 `pathname` 이 바뀔 때마다 좌측 패널을 맨 위로 되돌린다.

### 8.3 헤더의 결정 사항들

- **`My Page` 버튼은 헤더 우측**(언어 표시와 프로필 아이콘 사이)에 있다. 아직 어디로도 가지 않는다. 마이페이지 화면이 생기면 `Link` 로 바꾼다.
- 헤더의 언어는 **표시만** 한다. 언어 전환은 로그인·회원가입 화면의 언어 칩이 맡는다.
- 로고를 누르면 `/app` 으로 간다.

### 8.4 챗봇 패널

대화 영역은 지금 비어 있다. 나중에 메시지가 쌓이면 **그 영역만** 스크롤되도록 `flex-1 + overflow-y-auto` 로 잡아 두고 입력창은 아래에 고정했다.

- 입력창은 실제로 타이핑된다. **전송은 아직 아무 일도 하지 않고** 새로고침만 막는다.
- 우측 하단에 `저장한 지도` · `지도` 플로팅 버튼 2개가 세로로 있다. **폭 150px 고정**이고 아이콘은 왼쪽, 글자만 가운데로 모아 두 버튼의 글자가 같은 선에 놓인다.
- 입력줄은 720px 로 폭을 제한했다. 한 줄짜리가 1900px 로 늘어나면 쓰기 불편하기 때문이다.

챗봇 응답과 지도는 **원본 명세에서 범위 밖으로 지정**한 것이라 일부러 비워 둔 것이다. `StageNotice` 배지가 그 사실을 화면에서 알려 주고, 전부 연결되면 지우면 된다.

#### `src/app/[locale]/app/page.tsx` (전문)

메인 화면. 좌측은 인기 순위, 우측은 챗봇.

```tsx
import AppShell from '@/components/app/AppShell';
import RankingPanel from '@/components/app/RankingPanel';

/** 화면 1 — 메인. 좌측은 인기 순위, 우측은 챗봇. */
export default function AppMainPage() {
  return (
    <AppShell>
      <RankingPanel />
    </AppShell>
  );
}
```

#### `src/components/app/AppShell.tsx` (전문)

메인과 후기 화면이 공유하는 껍데기.

```tsx
'use client';

import { useEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import { usePathname } from '@/i18n/navigation';
import AppHeader from './AppHeader';
import ChatPanel from './ChatPanel';

/**
 * 메인 화면과 후기 화면이 공유하는 껍데기. 화면 전체를 채운다.
 * 좌측 40% / 우측 60%로 나누고, 1024px 이하에서는 위아래로 쌓인다.
 * 좌측 패널만 화면마다 다르므로 children 으로 받는다.
 */
export default function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const panelRef = useRef<HTMLDivElement>(null);

  /*
   * 탭을 바꾸면 좌측 패널을 맨 위로 되돌린다.
   * 두 화면이 같은 자리에서 같은 모양의 스크롤 컨테이너를 그리기 때문에
   * React 가 DOM 을 재사용하면서 스크롤 위치가 남을 수 있다.
   */
  useEffect(() => {
    panelRef.current?.scrollTo({ top: 0 });
  }, [pathname]);

  return (
    <div className="flex h-screen flex-col bg-white">
      <AppHeader />

      <div className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-[40%_60%]">
        <div
          ref={panelRef}
          className="flex min-h-0 flex-col overflow-y-auto bg-blush-50 lg:border-r lg:border-edge"
        >
          {children}
        </div>

        {/* 좁은 화면에서는 대화 영역이 너무 납작해지지 않게 최소 높이를 준다. */}
        <div className="flex min-h-[420px] flex-col border-t border-edge lg:min-h-0 lg:border-t-0">
          <ChatPanel />
        </div>
      </div>
    </div>
  );
}
```

#### `src/components/app/AppHeader.tsx` (전문)

세 화면이 공유하는 헤더.

```tsx
'use client';

import { IconUser } from '@tabler/icons-react';
import { useLocale, useTranslations } from 'next-intl';
import RoutyMark from '@/components/auth/RoutyMark';
import { Link } from '@/i18n/navigation';
import { LOCALE_LABELS } from '@/i18n/routing';
import type { Locale } from '@/i18n/routing';
import MyPageButton from './MyPageButton';
import { APP_TAP } from './ui/appStyles';

/**
 * 세 화면이 공유하는 헤더.
 * 좌측은 로고와 워드마크, 우측은 언어 표시 · My Page · 프로필 순으로 두고
 * 그 사이를 flex-1 빈 공간으로 벌린다.
 */
export default function AppHeader() {
  const t = useTranslations('app.header');
  const tCommon = useTranslations('common');
  const locale = useLocale() as Locale;

  return (
    <header className="flex h-[72px] shrink-0 items-center gap-3 border-b border-edge bg-white px-5">
      <Link href="/app" className={`flex items-center gap-2 rounded-[10px] ${APP_TAP}`}>
        <RoutyMark size={40} />
        <span className="font-wordmark text-[30px] font-bold leading-none tracking-[-0.5px] text-brandBlack">
          {tCommon('wordmark')}
        </span>
      </Link>

      {/* 가운데 빈 공간 */}
      <div className="flex-1" />

      {/* 표시만 한다. 언어 전환은 로그인 화면의 언어 칩이 맡는다. */}
      <span className="text-[14px] font-bold text-ink-500" lang={locale}>
        {LOCALE_LABELS[locale]}
      </span>

      <MyPageButton />

      <button
        type="button"
        aria-label={t('profile')}
        className={`flex h-[36px] w-[36px] shrink-0 items-center justify-center rounded-full bg-blush-100 text-brand ${APP_TAP}`}
      >
        <IconUser size={19} stroke={1.9} aria-hidden="true" />
      </button>
    </header>
  );
}
```

#### `src/components/app/MyPageButton.tsx`

헤더의 My Page 버튼. 명세의 28px / 좌우 14px 를 전체 화면 크기에 맞춰 36px / 18px 로 키웠다.

```tsx
'use client';

import { useTranslations } from 'next-intl';
import { APP_TAP } from './ui/appStyles';

/**
 * 헤더의 My Page 버튼. 세 화면이 같은 것을 쓴다.
 * 브랜드 배경 + 흰 텍스트, 높이 28px / 좌우 패딩 14px / 라운드 10px.
 * 아직 어디로도 가지 않는다. 마이페이지 화면이 생기면 Link 로 바꾼다.
 */
export default function MyPageButton() {
  const t = useTranslations('app.header');

  return (
    <button
      type="button"
      className={`inline-flex h-[36px] items-center rounded-[11px] bg-brand px-[18px] text-[14px] font-bold leading-none text-white ${APP_TAP}`}
    >
      {t('myPage')}
    </button>
  );
}
```

#### `src/components/app/SideTabs.tsx` (전문)

좌측 패널 상단의 인기 순위 / 후기 탭. 누르면 라우트를 옮긴다. 인증 화면의 `Tabs` 와 치수·색이 달라 여기서 직접 그리고, 화살표 키 이동은 같이 지원한다.

```tsx
'use client';

import clsx from 'clsx';
import { useTranslations } from 'next-intl';
import { useRouter } from '@/i18n/navigation';
import { APP_TAP } from './ui/appStyles';

const ROUTES = {
  ranking: '/app',
  reviews: '/app/reviews',
} as const;

type TabValue = keyof typeof ROUTES;

const ORDER: TabValue[] = ['ranking', 'reviews'];

/**
 * 좌측 패널 상단의 인기 순위 / 후기 탭.
 * 연한 배경 컨테이너 안에 2개가 나란히, 선택된 탭만 흰 배경 + 브랜드 컬러 + 굵게.
 * 인증 화면의 Tabs 와 치수·색이 달라 여기서 직접 그린다.
 */
export default function SideTabs({ value }: { value: TabValue }) {
  const router = useRouter();
  const t = useTranslations('app.tabs');

  const move = (next: TabValue) => {
    if (next !== value) router.push(ROUTES[next]);
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    const index = ORDER.indexOf(value);
    let next = -1;
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') next = (index + 1) % ORDER.length;
    else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp')
      next = (index - 1 + ORDER.length) % ORDER.length;
    if (next < 0) return;

    event.preventDefault();
    move(ORDER[next]);
  };

  return (
    <div
      role="tablist"
      aria-label={`${t('ranking')} / ${t('reviews')}`}
      onKeyDown={handleKeyDown}
      className="flex gap-1 rounded-[11px] bg-blush-100/70 p-[4px]"
    >
      {ORDER.map((tab) => {
        const selected = tab === value;
        return (
          <button
            key={tab}
            type="button"
            role="tab"
            aria-selected={selected}
            tabIndex={selected ? 0 : -1}
            onClick={() => move(tab)}
            className={clsx(
              'flex-1 rounded-[9px] py-[10px] text-[15px] leading-none',
              APP_TAP,
              selected ? 'bg-white font-bold text-brand' : 'bg-transparent font-medium text-brand-soft',
            )}
          >
            {t(tab)}
          </button>
        );
      })}
    </div>
  );
}
```

#### `src/components/app/ChatPanel.tsx` (전문)

우측 챗봇 패널.

```tsx
'use client';

import { useState } from 'react';
import { IconBookmark, IconMap2, IconSend } from '@tabler/icons-react';
import { useTranslations } from 'next-intl';
import { APP_FOCUS, APP_TAP } from './ui/appStyles';

/**
 * 우측 챗봇 패널. 메인 화면과 후기 화면이 같은 것을 쓴다.
 *
 * 대화 영역은 지금 비어 있다. 나중에 메시지가 쌓이면 이 영역만 스크롤되도록
 * flex-1 + overflow-y-auto 로 잡아 두고, 입력창은 아래에 고정한다.
 */
export default function ChatPanel() {
  const t = useTranslations('app.chat');

  // 입력은 실제로 타이핑되어야 한다. 전송은 아직 아무 일도 하지 않는다.
  const [draft, setDraft] = useState('');

  return (
    <section aria-label={t('title')} className="relative flex min-h-0 flex-1 flex-col bg-white">
      {/* 대화가 쌓일 자리. 지금은 눈에 띄지 않는 안내 문구만 둔다. */}
      <div className="flex min-h-0 flex-1 items-center justify-center overflow-y-auto p-8">
        <p className="max-w-[320px] text-center text-[14px] leading-[1.6] text-ghost">
          {t('empty')}
        </p>
      </div>

      {/* 우측 하단 플로팅 버튼 2개 (세로) */}
      <div className="pointer-events-none absolute bottom-[90px] right-5 flex flex-col gap-2">
        {[
          { key: 'savedMap', label: t('savedMap'), Icon: IconBookmark },
          { key: 'map', label: t('map'), Icon: IconMap2 },
        ].map(({ key, label, Icon }) => (
          <button
            key={key}
            type="button"
            className={`pointer-events-auto flex w-[150px] items-center gap-1.5 rounded-full border border-edge bg-white px-3.5 py-[9px] text-[13px] font-bold text-ink-500 ${APP_TAP}`}
          >
            <Icon size={16} stroke={1.9} aria-hidden="true" className="shrink-0 text-brand" />
            <span className="flex-1 text-center">{label}</span>
          </button>
        ))}
      </div>

      {/* 하단 고정 입력줄 */}
      <div className="shrink-0 border-t border-edge p-4">
        <form
          className="mx-auto flex w-full max-w-[720px] items-center gap-2"
          onSubmit={(event) => {
            // 아직 전송하지 않는다. 새로고침만 막는다.
            event.preventDefault();
          }}
        >
          <label htmlFor="chat-input" className="sr-only">
            {t('inputLabel')}
          </label>
          <input
            id="chat-input"
            type="text"
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            placeholder={t('inputPlaceholder')}
            className={`h-[44px] w-full rounded-full border border-edge bg-mist px-5 text-[14.5px] text-ink-900 placeholder:text-ghost ${APP_FOCUS}`}
          />
          <button
            type="submit"
            aria-label={t('send')}
            className={`flex h-[44px] w-[44px] shrink-0 items-center justify-center rounded-full bg-brand text-white ${APP_TAP}`}
          >
            <IconSend size={18} stroke={1.9} aria-hidden="true" />
          </button>
        </form>
      </div>
    </section>
  );
}
```

#### `src/components/app/StageNotice.tsx`

아직 동작하지 않는 버튼이 왜 반응이 없는지 알려 주는 배지.

```tsx
'use client';

import { useTranslations } from 'next-intl';

/**
 * 이 화면들이 아직 배치와 스타일만 잡은 단계라는 표시.
 * 필터·전송·별점이 눌러도 반응하지 않는 이유를 알려 준다. 동작을 붙이는 단계에서 지운다.
 */
export default function StageNotice() {
  const t = useTranslations('app');

  return (
    <p className="rounded-[9px] bg-blush-100 px-3 py-2 text-[12px] leading-[1.5] text-brand-soft">
      {t('stageNotice')}
    </p>
  );
}
```

---

## 9. 화면 4 — 인기 순위

### 9.1 무엇을 하는 화면인가

| 항목 | 내용 |
| --- | --- |
| 주소 | `/{locale}/app` — **메인 화면의 좌측 패널이다.** 별도 주소가 없다 |
| 파일 | `src/components/app/RankingPanel.tsx` + `src/lib/mock/appMock.ts` |
| 데이터 | **아직 mock.** API 가 없고 `appMock.ts` 의 배열을 그대로 그린다 |

```
RankingPanel  p-5, gap-3
├ SideTabs (인기 순위 / 후기)
├ StageNotice (챗봇·지도 미동작 안내)
├ 기준 한 줄   "복합성 · 20대 · 일본 기준"
├ 카테고리 칩 3개 (선크림 · 토너 · 크림) — 가로 스크롤, 아직 동작 안 함
├ 순위 리스트 <ol>
│   └ 각 항목: 순위 숫자 · 파스텔 썸네일(40px) · 제품명 · 가격·특징 · 재고
└ 순위 전체 보기 버튼 (아직 동작 안 함)
```

### 9.2 그리는 규칙

- **1위만 연핑크(`blush-100`)로 강조**하고 나머지는 흰 배경이다.
- 제품 사진이 아직 없어서 `pastel` 토큰 4색(blush·mint·sand·lilac) 중 제품 성격에 맞는 색을 배지로 쓴다. 색 값은 `tailwind.config.ts` 에만 있고 패널은 `TONE_BG` 로 클래스만 고른다.
- 재고가 있으면 `{n}개 매장`을 민트색(`mint-600`)으로, `storeCount: 0` 이면 `품절`을 브랜드색으로 띄운다.
- `<ol>` 을 쓰기 때문에 순위라는 사실이 스크린리더에도 전달된다.
- 제품명·가격은 사람이 쓴 **데이터라서 번역 대상이 아니다.** 그래서 `messages/*.json` 이 아니라 `appMock.ts` 에 있다. 반대로 `{count}개 매장`·`품절`·`순위 전체 보기` 같은 라벨은 전부 번역 파일에서 읽는다.

#### `src/components/app/RankingPanel.tsx` (전문)

메인 화면의 좌측 패널.

```tsx
'use client';

import clsx from 'clsx';
import { useTranslations } from 'next-intl';
import { CATEGORY_KEYS, RANKED_PRODUCTS } from '@/lib/mock/appMock';
import type { PastelTone } from '@/lib/mock/appMock';
import SideTabs from './SideTabs';
import StageNotice from './StageNotice';
import PillChip from './ui/PillChip';
import { APP_TAP } from './ui/appStyles';

/** 파스텔 토큰을 클래스로 옮긴다. 색 값은 tailwind.config.ts 에만 있다. */
const TONE_BG: Record<PastelTone, string> = {
  blush: 'bg-pastel-blush',
  mint: 'bg-pastel-mint',
  sand: 'bg-pastel-sand',
  lilac: 'bg-pastel-lilac',
};

/** 메인 화면의 좌측 패널 — 인기 순위. */
export default function RankingPanel() {
  const t = useTranslations('app.ranking');

  return (
    <div className="flex flex-col gap-3 p-5">
      <SideTabs value="ranking" />
      <StageNotice />

      {/* 어떤 기준으로 뽑은 순위인지 한 줄로 */}
      <p className="text-[14px] font-medium text-brand-soft">{t('criteria')}</p>

      {/* 카테고리 필터. 칩이 늘어나면 가로로 스크롤된다. */}
      <div
        role="group"
        aria-label={t('categoryLabel')}
        className="-mx-0.5 flex gap-1.5 overflow-x-auto px-0.5 pb-0.5"
      >
        {CATEGORY_KEYS.map((key) => (
          <PillChip key={key}>{t(`categories.${key}`)}</PillChip>
        ))}
      </div>

      <ol aria-label={t('listLabel')} className="flex flex-col gap-1">
        {RANKED_PRODUCTS.map((product, index) => (
          <li key={product.id}>
            {/* 1위만 연핑크로 강조한다. */}
            <article
              className={clsx(
                'flex items-center gap-3 rounded-[11px] px-3 py-2.5',
                index === 0 ? 'bg-blush-100' : 'bg-white',
              )}
            >
              <span className="w-[18px] shrink-0 text-center text-[15px] font-bold text-brand">
                {index + 1}
              </span>

              {/* 제품 사진이 들어올 자리 */}
              <span
                aria-hidden="true"
                className={clsx(
                  'h-[40px] w-[40px] shrink-0 rounded-[9px]',
                  TONE_BG[product.tone],
                )}
              />

              <span className="flex min-w-0 flex-1 flex-col gap-[3px]">
                <span className="truncate text-[15px] font-bold leading-none text-ink-900">
                  {product.name}
                </span>
                <span className="truncate text-[12.5px] leading-none text-ink-500">
                  {product.price} · {product.feature}
                </span>
              </span>

              <span
                className={clsx(
                  'shrink-0 text-[12.5px] font-bold',
                  product.storeCount > 0 ? 'text-mint-600' : 'text-brand',
                )}
              >
                {product.storeCount > 0 ? t('stores', { count: product.storeCount }) : t('soldOut')}
              </span>
            </article>
          </li>
        ))}
      </ol>

      <button
        type="button"
        className={`w-full rounded-[11px] border border-edge bg-mist py-[13px] text-[14.5px] font-bold text-ink-500 ${APP_TAP}`}
      >
        {t('viewAll')}
      </button>
    </div>
  );
}
```

#### `src/lib/mock/appMock.ts` (전문)

인기 순위의 임시 데이터와, 후기 화면이 쓰는 제품 ID·국가 필터 키. 후기와 작성자 프로필은 이미 서버로 옮겼고 여기 남은 제품 데이터는 추천 엔진이 붙으면 교체된다.

```ts
/**
 * 아직 API 가 없는 화면(인기 순위)의 임시 데이터와, 화면이 쓰는 코드 값들.
 *
 * 후기와 작성자 프로필은 서버(`/api/reviews`, `/api/profile/me`)로 옮겼다.
 * 여기 남은 제품 데이터는 추천 엔진이 붙으면 교체된다.
 *
 * 제품명·가격처럼 사람이 쓴 내용은 번역 대상이 아니라 데이터라서
 * messages/*.json 이 아니라 여기에 둔다. 화면 라벨과 안내 문구는 전부 messages 에서 읽는다.
 */

/** 제품 아이콘·프로필 원에 쓰는 파스텔. 실제 색은 tailwind.config.ts 의 pastel 토큰에 있다. */
export type PastelTone = 'blush' | 'mint' | 'sand' | 'lilac';

export interface RankedProduct {
  id: string;
  name: string;
  price: string;
  /** 가격 옆에 붙는 짧은 특징 한 줄 */
  feature: string;
  /** 재고가 있는 매장 수. 0 이면 품절로 표시한다. */
  storeCount: number;
  /** 썸네일이 없어 파스텔 배지로 대신하는 자리. 제품 성격에 맞는 색을 고른다. */
  tone: PastelTone;
}

export const RANKED_PRODUCTS: RankedProduct[] = [
  {
    id: 'light-sun-serum',
    name: '라이트 선세럼 SPF50+',
    price: '¥1,980',
    feature: '무기자차 · 백탁 없음',
    storeCount: 12,
    tone: 'blush',
  },
  {
    id: 'calming-toner',
    name: '시카 카밍 토너 300ml',
    price: '¥1,540',
    feature: '무향료 · 약산성',
    storeCount: 8,
    tone: 'mint',
  },
  {
    id: 'barrier-cream',
    name: '배리어 리페어 크림',
    price: '¥2,420',
    feature: '세라마이드 · 저자극',
    storeCount: 0,
    tone: 'lilac',
  },
  {
    id: 'water-fit-sun-stick',
    name: '워터핏 선스틱',
    price: '¥1,760',
    feature: '휴대용 · 끈적임 적음',
    storeCount: 5,
    tone: 'sand',
  },
];

/** 후기 화면이 다루는 제품 ID. API 요청 파라미터로 나간다. */
export const PRODUCT_ID = 'light-sun-serum';

/**
 * 후기 화면 상단에 보여줄 제품 이름.
 * 개수와 평균 별점은 API 응답에서 읽으므로 여기 두지 않는다.
 */
export const REVIEW_TARGET = {
  productName: '라이트 선세럼 SPF50+',
};

export const CATEGORY_KEYS = ['sunscreen', 'toner', 'cream'] as const;

/**
 * 국가 필터 칩. 'all' 은 브랜드 배경으로 강조하고 나머지는 흰 배경으로 둔다.
 * 국기 아이콘은 아직 넣지 않는다.
 */
export const REVIEW_COUNTRY_KEYS = ['all', 'jp', 'cn', 'kr'] as const;

/** 'all' 이거나 후기가 달린 국가 코드. 화면의 필터 상태 타입이다. */
export type ReviewCountryFilter = (typeof REVIEW_COUNTRY_KEYS)[number];
```

---

## 10. 화면 5 — 후기 목록

### 10.1 무엇을 하는 화면인가

| 항목 | 내용 |
| --- | --- |
| 주소 | `/{locale}/app/reviews` |
| 파일 | `src/app/[locale]/app/reviews/page.tsx` + `src/components/app/ReviewsPanel.tsx` |
| 데이터 | **API 연동 완료.** `GET /api/reviews` 에서 읽는다 |
| 대상 제품 | `appMock.ts` 의 `PRODUCT_ID = 'light-sun-serum'` |

헤더와 우측 챗봇 패널은 메인 화면 것을 그대로 쓰고 **좌측 패널만 교체**된다.

```
ReviewsPanel  p-5, gap-3
├ SideTabs (인기 순위 / 후기)
├ StageNotice
├ 요약 한 줄   "{제품명} · 후기 {n}개 · 평균 {x.x}점"   ← 전부 API 응답 값
├ 국가 필터 칩 4개 (전체 · 일본 · 중국 · 한국) — 누르면 서버에 재조회
├ 상태에 따라 하나
│   ├ loading : ReviewSkeleton (뼈대 2개, animate-pulse)
│   ├ failed  : 안내 문구(role="alert") + 다시 시도 버튼
│   ├ ready & 0건 : "해당 국가의 후기가 아직 없어요."
│   └ ready & n건 : 후기 리스트 + (hasMore 면) 더 보기 버튼
└ 후기 작성 버튼 → /app/reviews/new
```

### 10.2 후기 한 건을 그리는 방식

```
┌ 34px 원(이니셜, 파스텔 4색 순환) ─ 복합성 · 20대 · 일본
│                                   ★★★★★ 5.0  (+ 스크린리더용 "5점 만점에 5점")
├ 2026-09-12 · 3개월 사용 · 구매 인증
├ 본문 14.5px / line-height 1.6
├ 첨부 사진 64px 썸네일 (있을 때만)
└ 성분 태그 (민트색 필, 있을 때만)
```

- 프로필 원 배경은 `TONES[index % 4]` 로 **순환**시킨다. 사용자별 고정 색이 아니다.
- **피부타입·나이대·국가는 코드 값으로 내려오고 화면에서 `auth.signup.*` 번역 문구로 바꿔 쓴다.** 이미 회원가입 화면에 같은 문구가 있어서 중복해 두지 않았다.
- 별은 `IconStarFilled` 5개를 항상 그리고 점수 이하만 브랜드색, 나머지는 `starEmpty` 색으로 칠한다. 별 자체는 `aria-hidden` 이고 점수는 `sr-only` 문구로 따로 읽어 준다.
- 첨부 사진은 업로드 스텁이 내려주는 임의 경로라 `next/image` 를 쓸 수 없어 `img` 를 쓰고 그 줄만 eslint 규칙을 끈다.
- 국기 이모지는 **넣지 않는다.** Windows 에서 국기로 렌더되지 않고 `JP` 같은 글자 두 개로 보이기 때문이다.

### 10.3 국가 필터와 페이지네이션

- 필터를 누르면 `country` 를 **파라미터에 실어 서버에 다시 요청**한다. 클라이언트에서 거르지 않는다. '전체'일 때는 파라미터를 아예 보내지 않는다.
- `PAGE_SIZE = 2` 라서 처음에 2건만 받고, `hasMore` 면 `더 보기` 버튼이 나온다. 누르면 `offset: reviews.length` 로 이어 받아 **기존 목록 뒤에 붙인다.**
- `더 보기` 가 실패하면 **이미 받은 목록을 지우지 않고** `hasMore` 를 다시 켜서 버튼을 남긴다. 다시 누르면 재시도된다.
- 첫 페이지가 실패하면 패널 전체가 실패 상태가 되고 `다시 시도` 버튼이 같은 요청을 다시 부른다.
- `total` 과 `averageScore` 는 화면에서 계산하지 않는다. **필터를 적용한 전체 기준으로 서버가 계산한 값**을 그대로 쓴다.

#### `src/app/[locale]/app/reviews/page.tsx` (전문)

후기 탭.

```tsx
import AppShell from '@/components/app/AppShell';
import ReviewsPanel from '@/components/app/ReviewsPanel';

/** 화면 2 — 후기 탭. 헤더와 우측 챗봇 패널은 메인 화면과 같은 컴포넌트다. */
export default function AppReviewsPage() {
  return (
    <AppShell>
      <ReviewsPanel />
    </AppShell>
  );
}
```

#### `src/components/app/ReviewsPanel.tsx` (전문)

후기 목록 패널. 맨 아래 `ReviewSkeleton` 이 불러오는 동안 자리만 잡아 두는 뼈대다.

```tsx
'use client';

import { useCallback, useEffect, useState } from 'react';
import { IconStarFilled } from '@tabler/icons-react';
import clsx from 'clsx';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import type { CountryCode } from '@/i18n/types';
import { reviewApi } from '@/lib/api';
import type { ReviewDto } from '@/lib/api';
import { PRODUCT_ID, REVIEW_COUNTRY_KEYS, REVIEW_TARGET } from '@/lib/mock/appMock';
import type { PastelTone, ReviewCountryFilter } from '@/lib/mock/appMock';
import SideTabs from './SideTabs';
import StageNotice from './StageNotice';
import PillChip from './ui/PillChip';
import { APP_TAP } from './ui/appStyles';

const PAGE_SIZE = 2;

/** 프로필 원 배경. 후기마다 돌려 쓴다. */
const TONES: PastelTone[] = ['blush', 'mint', 'sand', 'lilac'];
const TONE: Record<PastelTone, string> = {
  blush: 'bg-pastel-blush text-brand',
  mint: 'bg-pastel-mint text-mint-700',
  sand: 'bg-pastel-sand text-[#8A6A3E]',
  lilac: 'bg-pastel-lilac text-[#6B5B8A]',
};

type Phase = 'loading' | 'ready' | 'failed';

/** 후기 화면의 좌측 패널. 우측 챗봇 패널과 헤더는 메인 화면 것을 그대로 쓴다. */
export default function ReviewsPanel() {
  const t = useTranslations('app.reviews');
  const tSignup = useTranslations('auth.signup');

  const [country, setCountry] = useState<ReviewCountryFilter>('all');
  const [reviews, setReviews] = useState<ReviewDto[]>([]);
  const [total, setTotal] = useState(0);
  const [average, setAverage] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [phase, setPhase] = useState<Phase>('loading');
  const [loadingMore, setLoadingMore] = useState(false);

  /** 첫 페이지를 다시 불러온다. 국가를 바꾸거나 다시 시도할 때 쓴다. */
  const loadFirstPage = useCallback(async (next: ReviewCountryFilter) => {
    setPhase('loading');
    try {
      const data = await reviewApi.list({
        productId: PRODUCT_ID,
        // '전체'면 국가 파라미터를 보내지 않는다. 거르는 일은 서버가 한다.
        country: next === 'all' ? undefined : (next as CountryCode),
        offset: 0,
        limit: PAGE_SIZE,
      });
      setReviews(data.items);
      setTotal(data.total);
      setAverage(data.averageScore);
      setHasMore(data.hasMore);
      setPhase('ready');
    } catch {
      setPhase('failed');
    }
  }, []);

  useEffect(() => {
    void loadFirstPage(country);
  }, [country, loadFirstPage]);

  const loadMore = async () => {
    setLoadingMore(true);
    try {
      const data = await reviewApi.list({
        productId: PRODUCT_ID,
        country: country === 'all' ? undefined : (country as CountryCode),
        offset: reviews.length,
        limit: PAGE_SIZE,
      });
      setReviews((prev) => [...prev, ...data.items]);
      setTotal(data.total);
      setAverage(data.averageScore);
      setHasMore(data.hasMore);
    } catch {
      // 더 보기 실패는 목록을 지우지 않는다. 버튼을 다시 누르면 재시도된다.
      setHasMore(true);
    } finally {
      setLoadingMore(false);
    }
  };

  return (
    <div className="flex flex-col gap-3 p-5">
      <SideTabs value="reviews" />
      <StageNotice />

      {/* 개수와 평균 별점은 전부 API 응답 값이다. */}
      <p className="text-[14px] font-medium text-brand-soft">
        {t('summary', { product: REVIEW_TARGET.productName, count: total })}
        {phase === 'ready' && total > 0 ? ` · ${t('average', { score: average.toFixed(1) })}` : ''}
      </p>

      {/* 국가 필터. 누르면 국가를 파라미터에 실어 서버에 다시 요청한다. */}
      <div
        role="group"
        aria-label={t('countryLabel')}
        className="-mx-0.5 flex gap-1.5 overflow-x-auto px-0.5 pb-0.5"
      >
        {REVIEW_COUNTRY_KEYS.map((key) => (
          <PillChip
            key={key}
            tone={key === country ? 'solid' : 'plain'}
            onClick={() => setCountry(key)}
          >
            {t(`countries.${key}`)}
          </PillChip>
        ))}
      </div>

      {phase === 'loading' ? <ReviewSkeleton label={t('loading')} /> : null}

      {phase === 'failed' ? (
        <div className="flex flex-col items-center gap-3 rounded-[11px] bg-white px-4 py-8">
          <p role="alert" className="text-center text-[13px] leading-[1.6] text-ink-500">
            {t('loadFailed')}
          </p>
          <button
            type="button"
            onClick={() => void loadFirstPage(country)}
            className={`rounded-full bg-brand px-5 py-2.5 text-[13px] font-bold text-white ${APP_TAP}`}
          >
            {t('retry')}
          </button>
        </div>
      ) : null}

      {phase === 'ready' && reviews.length === 0 ? (
        <p className="rounded-[11px] bg-white px-4 py-8 text-center text-[13px] leading-[1.6] text-ink-500">
          {t('empty')}
        </p>
      ) : null}

      {phase === 'ready' && reviews.length > 0 ? (
        <>
          <ul aria-label={t('listLabel')} className="flex flex-col">
            {reviews.map((review, index) => (
              <li
                key={review.id}
                className="border-b border-edge-soft py-4 first:pt-1 last:border-b-0"
              >
                <article className="flex flex-col gap-1.5">
                  <div className="flex items-center gap-2">
                    <span
                      aria-hidden="true"
                      className={clsx(
                        'flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-full text-[14px] font-bold',
                        TONE[TONES[index % TONES.length]],
                      )}
                    >
                      {review.initial}
                    </span>

                    <span className="flex min-w-0 flex-1 flex-col gap-[3px]">
                      <span className="truncate text-[14px] font-bold leading-none text-ink-900">
                        {tSignup(`skinType.options.${review.skinType}.title`)} ·{' '}
                        {tSignup(`ageRanges.${review.ageBand}`)} ·{' '}
                        {tSignup(`countries.${review.country}`)}
                      </span>

                      <span className="flex items-center gap-1 leading-none">
                        <span className="flex" aria-hidden="true">
                          {[1, 2, 3, 4, 5].map((n) => (
                            <IconStarFilled
                              key={n}
                              size={14}
                              className={n <= review.score ? 'text-brand' : 'text-starEmpty'}
                            />
                          ))}
                        </span>
                        <span className="text-[12.5px] font-bold text-ink-500">
                          {review.score.toFixed(1)}
                        </span>
                        <span className="sr-only">{t('rating', { score: review.score })}</span>
                      </span>
                    </span>
                  </div>

                  <p className="text-[12px] leading-none text-ink-400">
                    {review.date} · {t('usage', { months: review.usageMonths })}
                    {review.verified ? ` · ${t('verified')}` : ''}
                  </p>

                  <p className="text-[14.5px] leading-[1.6] text-ink-900">{review.body}</p>

                  {review.photoUrls.length > 0 ? (
                    <ul className="flex flex-wrap gap-1.5">
                      {review.photoUrls.map((url) => (
                        <li key={url}>
                          {/* 업로드 스텁이 내려주는 임의 경로라 next/image 를 쓸 수 없다. */}
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={url}
                            alt=""
                            className="h-[64px] w-[64px] rounded-[9px] border border-edge object-cover"
                          />
                        </li>
                      ))}
                    </ul>
                  ) : null}

                  {review.tags.length > 0 ? (
                    <ul className="flex flex-wrap gap-1">
                      {review.tags.map((tag) => (
                        <li
                          key={tag}
                          className="rounded-full bg-mint-50 px-2.5 py-[5px] text-[12px] font-bold leading-none text-mint-700"
                        >
                          {tSignup(`allergy.options.${tag}`)}
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </article>
              </li>
            ))}
          </ul>

          {hasMore ? (
            <button
              type="button"
              onClick={() => void loadMore()}
              aria-busy={loadingMore || undefined}
              className={`w-full rounded-[11px] border border-edge bg-white py-[12px] text-[13.5px] font-bold text-ink-500 ${APP_TAP}`}
            >
              {loadingMore ? t('loadingMore') : t('more')}
            </button>
          ) : null}
        </>
      ) : null}

      <Link
        href="/app/reviews/new"
        className={`flex w-full items-center justify-center rounded-[11px] bg-brand py-[14px] text-[15px] font-bold text-white ${APP_TAP}`}
      >
        {t('write')}
      </Link>
    </div>
  );
}

/** 불러오는 동안 자리만 잡아 두는 뼈대. */
function ReviewSkeleton({ label }: { label: string }) {
  return (
    <div aria-busy="true" aria-label={label} className="flex flex-col gap-4 py-2">
      {[0, 1].map((n) => (
        <div key={n} className="flex flex-col gap-2">
          <div className="flex items-center gap-2">
            <span className="h-[34px] w-[34px] shrink-0 animate-pulse rounded-full bg-edge" />
            <span className="h-[12px] w-[140px] animate-pulse rounded-full bg-edge" />
          </div>
          <span className="h-[10px] w-[110px] animate-pulse rounded-full bg-edge-soft" />
          <span className="h-[10px] w-full animate-pulse rounded-full bg-edge-soft" />
          <span className="h-[10px] w-4/5 animate-pulse rounded-full bg-edge-soft" />
        </div>
      ))}
    </div>
  );
}
```

---

## 11. 문구(i18n) 구조 · 동작 범위 · 수록하지 않은 파일

### 11.1 번역 파일 구조

`messages/en.json` · `ja.json` · `zh-CN.json` · `ko.json` **네 파일의 키 구조가 완전히 같다(각 180개).** 한 파일에만 키를 추가하면 다른 언어에서 영어가 나오고 개발 중 콘솔에 경고가 찍힌다.

```
common        워드마크, 탭, 브랜드 헤드라인·서브카피·배지, 비밀번호 표시/숨기기, 언어 라벨
auth.login    로그인 (아이디·비밀번호·소셜 3개·데모 계정 안내·준비 중 토스트)
auth.signup   회원가입 (국가 6개·나이대 5개·피부타입 4개·성분 이름 5개까지)
auth.errors   입력 오류 13개 — zod 가 이 키를 내보낸다
welcome       제출 확인 화면
app           서비스 화면 (header / tabs / ranking / chat / reviews / reviewForm)
```

예로 `app.reviews` 의 `ko` 값은 이렇다. `{product}`·`{count}` 같은 자리값은 next-intl 이 채운다.

```json
"reviews": {
  "summary": "{product} · 후기 {count}개",
  "countryLabel": "국가 필터",
  "countries": { "all": "전체", "jp": "일본", "cn": "중국", "kr": "한국" },
  "listLabel": "후기 목록",
  "rating": "5점 만점에 {score}점",
  "usage": "{months}개월 사용",
  "verified": "구매 인증",
  "write": "후기 작성",
  "empty": "해당 국가의 후기가 아직 없어요.",
  "average": "평균 {score}점",
  "loading": "후기를 불러오는 중…",
  "loadFailed": "후기를 불러오지 못했어요.",
  "retry": "다시 시도",
  "more": "더 보기",
  "loadingMore": "불러오는 중…"
}
```

번역하지 않는 것도 있다. 제품명·후기 본문처럼 **사람이 쓴 데이터**는 `appMock.ts` 와 서버 저장소에 두고, 피부타입·국가처럼 이미 번역 키가 있는 값은 코드 값으로 들고 다니다가 화면에서 문구로 바꿔 쓴다.

### 11.2 지금 동작하는 것과 아직 아닌 것

| 영역 | 상태 |
| --- | --- |
| 로그인 · 회원가입 · 제출 확인 | 화면과 입력·검증 완성. **인증·DB 없음** (데모 계정으로만 통과) |
| 메인(인기 순위) · 후기 · 후기 작성 | 화면·스타일·인터랙션 완성 |
| 후기 조회/등록 · 프로필 · 이미지 업로드 | **API 연동 완료.** 단 저장소가 서버 메모리라 재시작하면 초기화 |
| 챗봇 응답 · 지도 | **아직 없음** (원본 명세에서 범위 밖으로 지정) |
| 인기 순위 데이터 | 아직 mock |

| 동작함 | 아직 안 함 |
| --- | --- |
| 탭 전환 (스크롤도 상단으로 초기화) | 챗봇 응답 — 입력·전송 버튼은 비어 있음 |
| 국가 필터 — 서버 파라미터로 재조회 | 지도 · 저장한 지도 |
| 후기 개수·평균 별점 (API 응답 값) | 카테고리 필터 (선크림·토너·크림) |
| 더 보기 · 로딩 스켈레톤 · 실패 시 재시도 | 순위 전체 보기 · My Page · 프로필 |
| 후기 등록 (별점 필수, 본문 20자 이상) | 인기 순위 목록 (아직 mock) |
| 사진 업로드 (장당 10MB · 최대 5장 · 재시도) | |

### 11.3 작업할 때 지키는 규칙

원본 명세들이 공통으로 요구한 것들이다. 새 기능을 붙일 때도 그대로 따른다.

1. **명세에 없는 라이브러리를 임의로 추가하지 않는다.** 필요하면 먼저 묻는다.
2. **문구를 코드에 하드코딩하지 않는다.** `messages/*.json` 4개를 같이 고친다.
3. **디자인 토큰 값(색·폰트)은 프로토타입에서 확정된 것이라 임의로 바꾸지 않는다.**
4. **클릭 가능한 요소는 전부 `button`/`a` 태그**다. `div` 에 `onClick` 을 붙이지 않는다.
5. **dim 은 `disabled` 가 아니다.** 시각 효과일 뿐이라 버튼은 계속 눌린다.
6. 접근성: 입력마다 `label`, 선택 상태 `aria-pressed`, 접힘 `aria-expanded`+`aria-controls`, 탭 `role`+`aria-selected`, 오류 `aria-describedby`+`role="alert"`. 키보드만으로 모든 요소를 조작할 수 있어야 한다.
7. **Windows PowerShell 에서는 명령을 `&&` 로 잇지 않고 한 줄에 하나씩** 실행한다.
8. 네이티브 빌드(node-gyp)가 필요한 패키지는 쓰지 않는다.
9. 절대경로를 코드에 하드코딩하지 않는다.
10. 작업 후 `npm test` · `npm run build` · `npm run lint` 를 실제로 돌려 확인한다.

### 11.4 자주 걸리는 함정

| 증상 | 원인과 해결 |
| --- | --- |
| dev 서버가 갑자기 500, `ENOENT ... .next/server/...` | **`npm run dev` 가 켜진 채로 `npm run build` 를 돌렸거나 dev 서버가 두 개 떠 있다.** 둘 다 같은 `.next` 를 쓴다. node 프로세스를 전부 끄고 `.next` 를 지운 뒤 하나만 띄운다 |
| `tailwind.config.ts` 를 고쳤는데 색이 안 바뀜 | 실행 중인 dev 서버가 설정 변경을 못 잡는 경우가 있다. 재시작한다 |
| 글씨가 평소와 달라 보임 | Pretendard/Poppins 가 CDN 이라 오프라인·사내망에서는 시스템 폰트로 떨어진다 |
| 등록한 후기가 사라짐 | 저장소가 **서버 메모리**라 재시작 시 초기화된다. 정상이다 |
| 국기 이모지가 `JP` 로 보임 | Windows 에 국기 글리프가 없다. 그래서 국기를 아예 넣지 않았다 |
| 브라우저에서 `/api/...` 가 404 | `middleware.ts` 의 matcher 가 `api` 를 제외하는지 확인한다. 현재는 제외돼 있어 정상이다 |
| `git push` 가 거절됨 | 원격에 다른 커밋이 있다. `git pull --rebase origin main` 후 다시 push 한다 |

### 11.5 의도적으로 이렇게 한 것들

- **서비스 화면 색 토큰을 인증 화면과 분리** — 값이 미묘하게 달라서 덮어쓰면 로그인 화면 색이 같이 바뀐다.
- **`PillChip`(34px)을 `Chip`(38px)과 따로 둠** — 두 화면의 밀도가 달라 한 컴포넌트에 넣으면 prop 이 늘어난다.
- **명세는 "클릭 동작 없음"이었지만 탭·후기작성·취소 이동은 동작하게 둠** — 그러지 않으면 로그인 이후 화면 2·3 에 도달할 방법이 없다.
- **전체 화면 + 타이포 확대** — 명세 치수는 800px 카드 기준이라 전체 화면에서는 너무 작아 보였다. 비율은 유지했다.
- **후기 작성 폼(760px)과 챗봇 입력창(720px)만 폭 제한** — 한 줄짜리가 1900px 로 늘어나면 쓰기 불편하다.
- **`closeOnboarding()` 추가** — 명세 액션 목록에는 없지만 작성하기를 다시 눌러 접는 동작에 필요하다. 건너뛰기와 달리 값을 지우지 않는다.
- **`danger` 색 추가** — 오류 문구용. 원래 팔레트에 빨강이 없었다.
- **자물쇠는 이모지, 국기는 미사용** — 자물쇠(🔒)는 Windows 에서도 정상 표시되지만 국기는 아니다.
- **`StageNotice` 배지** — 아직 동작하지 않는 버튼이 왜 반응 없는지 알려 준다. 전부 연결되면 지우면 된다.

### 11.6 이 문서에 코드 전문을 싣지 않은 파일

요청받은 화면 5개의 범위 밖이라 **설명만 하고 코드는 넣지 않았다.** 필요하면 추가한다.

| 파일 | 줄 수 | 무엇 |
| --- | --- | --- |
| `src/app/[locale]/app/reviews/new/page.tsx` | 472 | **후기 작성 화면.** 별점 선택, 본문 20자 카운터, 사진 첨부(장당 10MB·최대 5장·업로드 재시도), 작성자 정보 프로필 API 자동 연동, 등록 후 목록으로 이동. `AppShell` 을 쓰지 않고 세로 한 컬럼(760px)이다 |
| `src/app/[locale]/welcome/page.tsx` | 201 | 회원가입 제출 값 확인용 임시 화면. `sessionStorage['routy.draftSignup']` 을 읽어 그대로 보여 준다 |
| `src/stores/signupStore.test.ts` | 158 | 온보딩 상태 전이, 건너뛸 때 초기화, dim 규칙 4줄 — 22개 |
| `src/lib/validation/auth.test.ts` | 145 | 이메일·비밀번호 경계값, 성분 제한, 로그인 스키마, 데모 계정 — 12개 |
| `src/lib/app/reviewRules.test.ts` | 80 | 별점·본문 20자 경계값, 사진 개수·용량 제한 — 13개 |

테스트는 화면을 렌더링하지 않는 **순수 로직 테스트**라 47개가 약 0.2초에 끝난다. 화면 렌더링 테스트는 아직 없다.

### 11.7 다음에 할 일

- **진짜 저장소** — 인메모리 `reviewStore` 를 DB 로, 업로드를 S3 등 스토리지로
- **인증** — 로그인 세션, 비밀번호 해싱, 소셜 로그인(Google · LINE · WeChat) 실제 연동. 붙이면 `src/lib/auth/demoAccount.ts` 를 지운다
- **회원가입 API** — 이메일 중복 확인, 피부 프로필 저장
- **챗봇** — 메시지 전송과 응답 (명세에서 아직 범위 밖)
- **지도 / 재고** — `지도`·`저장한 지도` 버튼 연결 (명세에서 아직 범위 밖)
- **인기 순위 API** — 지금은 `appMock.ts` 더미. 추천 엔진과 함께
- **카테고리 필터** — 선크림·토너·크림 칩 동작
- **마이페이지 / 프로필 화면** — `My Page` 버튼과 `프로필 등록하러 가기` 버튼의 목적지
- **화면 렌더링 테스트** — 현재는 순수 로직 테스트만 있다

---

## 참고 문서

| 문서 | 내용 |
| --- | --- |
| [`README.md`](README.md) | 저장소 개요 |
| [`routy-web/README.md`](routy-web/README.md) | 실행 방법, 화면·API·상태·디자인 시스템, 작업 규칙, 함정, 다음 할 일 |
| [`routy-web/docs/파일-안내.md`](routy-web/docs/파일-안내.md) | 파일 하나하나가 무슨 일을 하는지 |
| [`routy-web/docs/환경-체크리스트.txt`](routy-web/docs/환경-체크리스트.txt) | 다른 기기에서 clone 했는데 안 돌아갈 때 |
| [`login-page-도메인.txt`](login-page-도메인.txt) | 도메인 정의 — 주소 체계, 값 타입, 상태 머신, 검증 규칙, 제약 |
| [`prompt/`](prompt) | 이 프로젝트를 만든 단계별 원본 명세 8개 |
