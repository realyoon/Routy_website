# Routy 1단계 — 프로젝트 셋업과 디자인 시스템

## 작업 개요
Windows에서 Next.js 웹사이트를 새로 만들고, 디자인 토큰과 공통 컴포넌트까지 세팅해줘.

이번 단계에서는 실제 화면을 만들지 않는다. 프로젝트 골격과 재사용 컴포넌트만 준비하고, 로그인·회원가입 화면은 다음 단계에서 조립한다.

## 서비스 배경 (색과 문구를 이해하는 데만 참고)
Routy는 내 피부에 맞는 화장품을 가장 빠른 동선으로 살 수 있게 해주는 웹서비스다. AI 챗봇 추천, 근처 매장 재고, 최단 쇼핑 루트가 핵심 기능이고 주 사용자는 한국을 방문한 외국인 관광객이다. 그래서 가입 단계에서 피부 타입과 알레르기 성분을 받고 4개 언어를 지원한다.

## 실행 환경
- Windows 11, 터미널은 PowerShell, Node.js 20 LTS 이상
- 명령을 연달아 실행할 때 `&&`로 잇지 말고 한 줄에 하나씩 실행한다. Windows PowerShell에서 `&&`가 동작하지 않는다.
- 네이티브 빌드가 필요한 패키지(node-gyp를 쓰는 것들)는 쓰지 않는다. Windows에서 빌드 툴체인 설치가 필요해진다.
- 파일 경로는 슬래시로 쓰고 절대경로를 코드에 하드코딩하지 않는다.

## 진행 방식
- 아래를 순서대로 진행하고, 끝나면 만든 파일 목록을 한 줄로 알려줘.
- 마지막에 `npm run build`로 타입 오류가 없는지 확인한다.
- 명세에 없는 라이브러리를 임의로 추가하지 않는다. 필요하면 먼저 물어봐.
- 아래 디자인 토큰 값은 프로토타입에서 확정된 것이다. 보기 좋아 보인다는 이유로 색이나 크기를 바꾸지 않는다.

## 1. 프로젝트 생성

```
npx create-next-app@latest routy-web --typescript --tailwind --app --eslint --src-dir --import-alias "@/*"
```

추가 설치: `framer-motion`, `@tabler/icons-react`, `clsx`

프로젝트 루트에 `.gitattributes`를 만들고 `* text=auto eol=lf` 를 넣는다.

## 2. 폰트
`src/app/globals.css` 상단에서 두 폰트를 불러온다.

- Pretendard: `https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/static/pretendard.css`
- Poppins 700: `https://fonts.googleapis.com/css2?family=Poppins:wght@700&display=swap`

body 기본 폰트는 Pretendard로 설정한다. Poppins는 워드마크 Routy에만 쓰고 다른 곳에는 절대 쓰지 않는다.

## 3. 디자인 토큰
`tailwind.config.ts`의 `theme.extend`에 등록한다.

**colors**
```
pink   700 #8F4F66 / 600 #C85D82 / 400 #E598B0 / 200 #F1DDE4 / 100 #F7E7EC / 50 #FBF2F5
ink    900 #1E2230 / 700 #5F5E5A / 500 #84808A / 400 #9A94A0
line       #E7E2E5
lineSoft   #EFEBEC
green  700 #0C4F3F / 600 #166B57 / 50 #E3F1EC
brandBlack #111111
```

**fontFamily**
```
sans     : Pretendard 및 시스템 폰트 폴백
wordmark : Poppins
```

pink-600이 메인 액션 색이고, green은 알레르기 필터 표시에만 쓴다.

## 4. 공통 컴포넌트
`src/components/ui/` 아래에 만든다. 아래 목록만 만들고 그 이상은 만들지 않는다.

- **Button.tsx** — variant `primary`(pink-600 배경 흰 글씨) / `outline`(흰 배경 보더) / `ghost`. `dim`과 `loading`을 prop으로 받는다.
- **Input.tsx** — 라벨, placeholder, 에러 메시지 슬롯. 높이 34px, 라운드 8px, 보더 1px line, 폰트 12px
- **Select.tsx** — chevron-down 아이콘 포함. Input과 같은 치수
- **Chip.tsx** — 단일·다중 선택 모두 지원. `selected`와 `dim`을 prop으로 받는다. 기본 배경 `#F7F4F5`, selected는 pink-100 배경에 pink-600 텍스트
- **SkinTypeCard.tsx** — 제목(11.5px/700)과 설명(9.5px) 두 줄, `selected`와 `dim`. 기본 배경 `#F7F4F5`, selected는 pink-100
- **Collapse.tsx** — max-height 트랜지션으로 접고 펼친다. transition .18s ease
- **PhotoSlot.tsx** — `src`가 없으면 점선 플레이스홀더(1.5px dashed `#E0B9C6`, 배경 `#F7ECF0`, 라운드 14px, 가운데에 photo 아이콘과 안내 문구), 있으면 `object-fit: cover`로 사진을 채운다. 사진 경로 하나만 넘기면 바로 반영되어야 한다.
- **Tabs.tsx** — 세그먼티드 컨트롤. 배경 `#F7F4F5`, 라운드 9px, 패딩 3px. 활성 탭은 흰 배경에 pink-600 텍스트
- **LanguageSwitcher.tsx** — English / 日本語 / 简体 / 한국어 4등분 칩. 선택된 칩만 pink-100 배경에 pink-600 텍스트

### 공통 규칙
- 모든 버튼 텍스트는 `font-weight: 700`
- dim 상태는 `opacity .62` 와 `grayscale(.15)`, `transition .13s`. 시각 효과일 뿐이므로 disabled로 처리하지 않고 여전히 클릭된다.
- 포커스 링은 2px pink-400, offset 2px. 키보드 포커스에서 반드시 보인다.
- 라운드는 입력 8px, 카드 10~12px, 패널 14px, 칩은 완전히 둥글게
- 클릭 가능한 요소는 전부 `button` 태그로 만든다. `div`에 onClick을 붙이지 않는다.
- 선택 상태는 `aria-pressed`로 전달한다.
- 모션은 150~250ms, ease-out. 바운스나 과한 애니메이션은 쓰지 않는다.

## 5. 확인용 페이지
`src/app/kitchen-sink/page.tsx`를 임시로 만들어 위 컴포넌트를 상태별로 전부 늘어놓는다. 기본, 호버, 선택, dim 상태를 눈으로 확인할 수 있어야 한다. 이 페이지는 4단계 끝에 지운다.

## 완료 기준
- `npm run build`가 경고 없이 통과한다
- `/kitchen-sink`에서 모든 컴포넌트의 기본·선택·dim 상태가 보인다
- 워드마크만 Poppins로, 나머지는 모두 Pretendard로 렌더된다
- PhotoSlot에 src를 넘기면 사진이, 안 넘기면 점선 플레이스홀더가 보인다
