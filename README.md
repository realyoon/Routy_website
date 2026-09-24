# Routy

내 피부에 맞는 화장품을 **가장 빠른 동선으로** 살 수 있게 돕는 웹서비스.
AI 챗봇 추천 · 근처 매장 재고 · 최단 쇼핑 루트가 핵심 기능이고, 한국을 방문한 외국인 관광객이 주 사용자라 가입 단계에서 피부 타입과 알레르기 성분을 받고 4개 언어(English / 日本語 / 简体中文 / 한국어)를 지원합니다.

## 빠른 시작

```
cd routy-web
npm install
npm run dev
```

<http://localhost:3000> → **아이디 `qwer` / 비밀번호 `12345`** 로 로그인하면 서비스 화면이 나옵니다.
Node.js 20 LTS 이상이 필요합니다.

## 지금 상태

| 영역 | 상태 |
| --- | --- |
| 로그인 · 회원가입 · 제출 확인 | 화면과 입력·검증 완성. **인증·DB 없음** (데모 계정으로만 통과) |
| 메인(인기 순위) · 후기 · 후기 작성 | 화면·스타일·인터랙션 완성 |
| 후기 조회/등록 · 프로필 · 이미지 업로드 | **API 연동 완료.** 단 저장소가 서버 메모리라 재시작하면 초기화 |
| 챗봇 응답 · 지도 | **아직 없음** (명세에서 범위 밖으로 지정) |
| 인기 순위 데이터 | 아직 mock |

## 문서

| 문서 | 내용 |
| --- | --- |
| [`routy-web/README.md`](routy-web/README.md) | **먼저 읽을 문서.** 실행 방법, 지금까지 만든 것, 화면·API·상태·디자인 시스템, 작업 규칙, 자주 걸리는 함정, 다음에 할 일 |
| [`routy-web/docs/파일-안내.md`](routy-web/docs/파일-안내.md) | 파일 하나하나가 무슨 일을 하는지 |
| [`routy-web/docs/환경-체크리스트.txt`](routy-web/docs/환경-체크리스트.txt) | 다른 기기에서 clone 했는데 안 돌아갈 때 |
| [`login-page-도메인.txt`](login-page-도메인.txt) | 도메인 정의 — 주소 체계, 값 타입, 상태 머신, 검증 규칙, 제약 |
| [`prompt/`](prompt) | 이 프로젝트를 만든 단계별 원본 명세 8개 |

## 구성

```
prompt/       단계별 명세
              routy-1~4  인증 화면 (셋업 / 화면 / 입력·검증 / 다국어)
              app-1~4    서비스 화면 (레이아웃 / 스타일 / 인터랙션 / 백엔드)
routy-web/    Next.js 15 App Router + TypeScript + Tailwind v3
              + next-intl + zustand + zod + react-hook-form + vitest
```

## 환경 변수

`.env.local` 은 **없어도 됩니다.** 같은 와이파이의 휴대폰으로 개발 서버를 열 때만 필요합니다. 필요하면 [`routy-web/.env.example`](routy-web/.env.example) 을 `.env.local` 로 복사해 쓰세요.

API 키나 외부 서비스 토큰은 현재 **하나도 없습니다.** 나중에 키를 추가할 때 지킬 규칙은 `.env.example` 과 `routy-web/README.md` 에 적어 두었습니다.
