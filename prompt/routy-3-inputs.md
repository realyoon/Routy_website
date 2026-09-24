# Routy 3단계 — 입력과 상태 연결

## 작업 개요
로그인과 회원가입 화면의 입력을 실제로 동작하게 만들어줘. 글자를 치면 보이고, 선택한 값이 유지되면 된다.

**중요: 서버는 만들지 않는다.** 데이터베이스, API 라우트, 회원가입 처리, 로그인 인증, 세션, 비밀번호 해싱 어느 것도 만들지 않는다. Prisma나 DB 관련 패키지도 설치하지 않는다. 입력한 값은 브라우저 메모리에만 있으면 되고, 새로고침하면 사라져도 괜찮다.

## 현재 상태
`routy-web` 프로젝트에 `/signup`과 `/login` 화면이 이미 있다. 피부 타입 선택, 알레르기 칩, 작성하기와 건너뛰기의 접힘과 dim이 화면 안 useState로 동작하고 있다. 입력 필드는 아직 모양만 있고 타이핑이 안 될 수 있다.

## 실행 환경
- Windows 11, PowerShell. 명령은 한 줄에 하나씩 실행한다.
- 끝나면 `npm run build`와 `npm test`를 실행하고, `npm run dev`로 직접 타이핑해본 뒤 결과를 알려줘.

## 설치
```
zustand, react-hook-form, zod, @hookform/resolvers, vitest
```
이 다섯 개만 설치한다. `prisma`, `bcryptjs` 같은 서버 패키지는 설치하지 않는다.

## 1. 입력 필드를 실제로 타이핑되게
프로토타입에서 입력란이 div로 흉내 낸 것이면 전부 진짜 `input`과 `select`로 바꾼다.

- **이메일**: `type=email`, `autoComplete=email`
- **비밀번호**: `type=password`, `autoComplete=new-password`. 눈 모양 버튼을 오른쪽 끝에 두어 값을 보이고 숨길 수 있게 한다.
- **국가**: select. 일본, 한국, 중국, 대만, 미국, 기타 정도로 충분하다. 기본값은 일본.
- **나이대**: select. 10대, 20대, 30대, 40대, 50대 이상. 기본값은 미선택.
- **알레르기 기타 입력**: input. 엔터를 치면 칩으로 추가되고, 칩의 x 버튼으로 지울 수 있다.

모두 controlled component로 만들고, 타이핑한 값이 화면에 바로 보이고 탭을 이동해도 유지되어야 한다. 입력 중에 보더가 pink-400으로 바뀌는 포커스 상태를 넣는다.

## 2. 온보딩 상태 스토어
`src/stores/signupStore.ts`에 zustand 스토어를 만들고 화면의 useState를 이것으로 옮긴다. **동작과 생김새는 지금과 똑같아야 한다.**

**상태**
```
onboardingMode : IDLE | WRITING | SKIPPED
skinType       : DRY | OILY | COMBINATION | NORMAL | null
isSensitive    : boolean
presetAvoided  : string[]
customAvoided  : string[]
```

**액션**
```
openOnboarding()  mode를 WRITING으로 바꿔 펼친다
skipOnboarding()  mode를 SKIPPED로 토글한다. SKIPPED가 되면 skinType, isSensitive, 알레르기 선택을 모두 초기화한다.
selectSkinType(type)
toggleSensitive()
togglePreset(key)
addCustom(name) / removeCustom(name)
reset()
```

dim은 파생 값으로 계산한다. 개별 클릭 핸들러에서 직접 클래스를 붙이지 않고, 아래 네 줄을 명시적인 셀렉터 함수로 빼낸다.
```
건너뛰기 dim      = mode가 WRITING일 때
작성하기 dim      = mode가 SKIPPED일 때
피부타입 카드 X dim = skinType이 있고 그것이 X가 아닐 때
민감성 dim        = skinType이 있고 isSensitive가 false일 때
```

## 3. 간단한 입력 검사
서버가 없으므로 화면에서 보여주는 용도만 만든다. 이메일 중복 확인 같은 서버 검증은 하지 않는다.

`src/lib/validation/auth.ts`에 zod 스키마를 두고 react-hook-form의 zodResolver로 연결한다.

- `email` — 형식만 검사
- `password` — 8자 이상, 영문과 숫자 각각 1자 이상
- `countryCode`, `ageBand` — 비어있지 않음
- 온보딩 값 — 전부 선택 사항이라 검사하지 않는다
- `customAvoided` 항목 — 2~40자, 중복 불가, 최대 10개

**오류 표시**
- 필드 아래 10.5px 빨간 텍스트로 보여주고 `aria-describedby`로 연결한다.
- 제출 실패 시 첫 번째 오류 필드로 포커스를 옮긴다.
- 오류 문구는 번역 키로 뺀다. 하드코딩하지 않고 `auth.errors` 네임스페이스에 4개 언어 모두 추가한다.

## 4. 제출 동작
`가입하고 시작하기`를 누르면

1. 검증을 통과한 값을 하나의 객체로 묶어 `console.log`로 찍는다
2. 그 값을 `sessionStorage`에 `routy.draftSignup` 키로 넣는다
3. `/welcome`으로 이동한다

로그인 버튼도 같은 방식으로 값만 찍고 `/welcome`으로 보낸다. 인증은 하지 않는다.

건너뛰기 상태에서 제출하면 온보딩 필드가 빈 값으로 나가는지 확인한다.

## 5. 테스트
vitest로 두 가지만 덮는다.

- **온보딩 상태 머신** — IDLE에서 WRITING과 SKIPPED로의 전이, 각 상태의 dim 계산 네 줄, SKIPPED로 바뀔 때 선택값이 초기화되는지
- **zod 스키마** — 이메일과 비밀번호 경계값, customAvoided 중복과 길이 제한

## 완료 기준
- `npm run build`와 `npm test`가 모두 통과한다
- 이메일, 비밀번호, 알레르기 기타 입력란에 글자가 직접 써지고 화면에 보인다
- 국가와 나이대 셀렉트가 열리고 선택한 값이 남는다
- 비밀번호 보기 버튼이 동작한다
- 화면의 dim 동작이 이전과 똑같다. 스토어로 옮기면서 생김새가 바뀌지 않았다
- 잘못된 이메일이나 짧은 비밀번호로 제출하면 해당 필드 아래에 오류가 나온다
- 정상 제출 시 콘솔에 온보딩 값까지 포함된 객체가 찍히고 `/welcome`으로 이동한다
