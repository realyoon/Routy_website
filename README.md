# Routy

내 피부에 맞는 화장품을 **가장 빠른 동선으로** 살 수 있게 돕는 웹서비스.
AI 챗봇 추천 · 근처 매장 재고 · 최단 쇼핑 루트가 핵심 기능이고, 한국을 방문한 외국인 관광객이 주 사용자라 가입 단계에서 피부 타입과 알레르기 성분을 받고 4개 언어(English / 日本語 / 简体中文 / 한국어)를 지원합니다.

**현재 구현 범위는 로그인 · 회원가입 · 제출 확인 화면까지입니다. 서버 · DB · 인증은 아직 없습니다.**

## 빠른 시작

```
cd routy-web
npm install
npm run dev
```

<http://localhost:3000> → 브라우저 언어에 맞는 로그인 화면으로 이동합니다.
Node.js 20 LTS 이상이 필요합니다.

## 문서

| 문서 | 내용 |
| --- | --- |
| [`routy-web/README.md`](routy-web/README.md) | **먼저 읽을 문서.** 실행 방법, 기술 스택, 디자인 토큰, 온보딩 상태 머신, 검증 규칙, 문구 관리, 접근성 |
| [`routy-web/docs/파일-안내.md`](routy-web/docs/파일-안내.md) | 파일 하나하나가 무슨 일을 하는지 |
| [`routy-web/docs/환경-체크리스트.txt`](routy-web/docs/환경-체크리스트.txt) | 다른 기기에서 clone 했는데 안 돌아갈 때 |
| [`login-page-도메인.txt`](login-page-도메인.txt) | 도메인 정의 — 주소 체계, 값 타입, 상태 머신, 검증 규칙, 제약 |
| [`prompt/`](prompt) | 이 프로젝트를 만든 단계별 원본 명세 4개 |

## 구성

```
prompt/       단계별 명세 (셋업 / 화면 / 입력·검증 / 다국어)
routy-web/    Next.js 15 App Router + TypeScript + Tailwind v3
              + next-intl + zustand + zod + vitest
```

## 환경 변수

`.env.local` 은 **없어도 개발에 지장이 없습니다.** 같은 와이파이의 휴대폰으로 개발 서버를 열 때만 필요합니다. 필요하면 [`routy-web/.env.example`](routy-web/.env.example) 을 `.env.local` 로 복사해 쓰세요.

API 키나 외부 서비스 토큰은 현재 **하나도 없습니다.** 나중에 키를 추가할 때 지킬 규칙은 `.env.example` 과 `routy-web/README.md` 에 적어 두었습니다.

## 다음에 붙일 것

- 회원가입 API — 이메일 중복 확인, 비밀번호 해싱, 피부 프로필 저장
- 인증 — 로그인 세션, 소셜 로그인(Google · LINE · WeChat) 실제 연동
- 추천 엔진 — AI 챗봇 추천, 근처 매장 재고 조회, 최단 쇼핑 루트 계산
