# 쇼핑 루트 지도 — 인계 메모 (`feature/map` 브랜치)

살 제품을 고르면 백엔드가 매장 조합·방문 순서·도보 경로를 계산하고, 프론트가 TMAP 웹 지도에 그려 준다.
로그인·후기·순위는 지금처럼 Vercel(Next.js)이 맡고, **지도용 루트 계산만 FastAPI 백엔드**를 부른다.

> ⚠️ 매장 데이터는 아직 **테스트 매장**(명동역 근처 "[테스트] 명동 매장 A~F", 실제 매장 아님)뿐이다.
> 시연·출시 전에 실제 매장 데이터로 바꿔야 한다 (아래 "실제 매장 데이터로 바꾸기").

## 무엇이 바뀌었나

| 위치 | 내용 |
|---|---|
| `routy-web/src/app/[locale]/app/map/page.tsx` | 새 화면 `/app/map`. 제품 고르기 → 루트 찾기 → 지도 + 목록 |
| `routy-web/src/components/app/map/*` | 지도(`RouteMap`), 제품 고르기, 결과 목록 |
| `routy-web/src/lib/api/routes.ts` | 백엔드 `POST /routes/preview` 호출 (토큰 없이) |
| `routy-web/src/lib/map/*` | TMAP 지도 SDK 불러오기, 핀 이미지, 선·시각 계산(테스트 있음) |
| `routy-web/src/components/app/ChatPanel.tsx` | 메인 화면 '지도' 버튼 → `/app/map` (기존 파일에서 바뀐 곳은 여기뿐) |
| `routy-web/messages/*.json` | `app.map` 문구 추가 (4개 언어, 기존 문구는 그대로) |
| `routy-backend/app/routers/routes.py` | `POST /routes/preview`: 로그인 없이 계산, 저장 안 함, IP당 10분 10번·하루 40번 |
| `routy-backend/app/models.py` 등 | 제품 id 최대 길이 20 → 64 (프론트 제품 id를 그대로 쓰기 위해) |
| `routy-backend/scripts/seed_test_map_data.py` | 프론트 제품 61개 + 테스트 매장 6곳 넣기 |
| `render.yaml` | 백엔드 Render 배포 설정 |

로그인을 FastAPI로 바꾸는 작업(`backend-review-photos` 브랜치)은 **이 브랜치에 들어 있지 않다.** main에 합쳐도 지금 로그인은 그대로다.

## 환경 변수

### Vercel (윤서님)
| 이름 | 값 | 비고 |
|---|---|---|
| `NEXT_PUBLIC_API_BASE` | 백엔드 주소 (예: `https://routy-api.onrender.com`) | 카톡으로 전달 |
| `NEXT_PUBLIC_TMAP_MAP_KEY` | TMAP 지도 표시용 앱 키 | 카톡으로 전달. 공개되는 값 (길찾기 키와 다른 앱) |

두 값 모두 `NEXT_PUBLIC_` 이라 **넣은 뒤 다시 배포해야** 반영된다.

### 백엔드 (Render, 민재)
| 이름 | 값 |
|---|---|
| `CORS_ORIGINS` | Vercel 사이트 주소 (예: `https://routy.vercel.app`). 여러 개면 쉼표 |
| `WALKING_API_KEY` | TMAP 길찾기용 앱 키 (비밀). 비우면 직선거리 추정만 (지도에 점선) |
| `SECRET_KEY` | Render가 자동 생성 |

### TMAP 키 두 개
SK open API(openapi.sk.com)에서 **앱을 두 개** 만든다. 하나는 지도 표시용(브라우저에 공개, Vercel), 하나는 길찾기용(비밀, 백엔드).
같은 키를 쓰면 공개된 키로 누군가 길찾기를 불러 하루 무료 한도를 다 쓸 수 있다.
앱 설정에 허용 도메인 항목이 있으면 `http://localhost:3000` 과 Vercel 주소를 넣는다. 발급할 때 이용약관(경로 표시·저장 조건)도 확인한다.

## 순서

1. (민재) TMAP 앱 키 2개 발급 (지도 표시용, 길찾기용)
2. (민재) Render → New → Blueprint → 이 저장소 → `render.yaml` 로 백엔드 생성, `CORS_ORIGINS`·`WALKING_API_KEY` 입력
   - `render.yaml` 은 `main` 브랜치를 배포한다. main에 합치기 전에 먼저 확인하려면 Render 화면에서 브랜치를 `feature/map` 으로 바꿔서 띄운다
3. (민재) 백엔드 주소·지도 표시용 TMAP 키를 카톡으로 전달
4. (윤서) `feature/map` 코드 확인 → main에 합치기 → Vercel에 환경 변수 2개 넣고 재배포
5. Vercel 사이트에서 메인 → '지도' → 제품 몇 개 고르기 → 루트 찾기 확인

## 로컬에서 돌려 보기

```powershell
cd routy-backend; .\venv\Scripts\activate; python scripts/seed_test_map_data.py; uvicorn app.main:app --reload --port 8000
```
```powershell
cd routy-web; npm run dev
```
`routy-web/.env.local` 에 `NEXT_PUBLIC_API_BASE=http://localhost:8000` (`NEXT_PUBLIC_TMAP_MAP_KEY` 는 있으면 넣기). http://localhost:3000/ko/app/map

## 알아 둘 점

- **Render 무료 플랜**: 15분 동안 안 쓰면 잠들고, 첫 요청에 30~60초 걸린다 (그동안 화면은 "루트를 찾는 중…"). 시연 직전에 한 번 열어 두면 된다.
- **DB가 남지 않는다**: 무료 플랜은 디스크가 저장되지 않아 다시 켜질 때마다 테스트 데이터를 다시 넣는다. 지도 미리보기는 저장하지 않으므로 문제없다. 회원·루트 저장까지 백엔드로 옮길 때는 PostgreSQL(`DATABASE_URL`)이 필요하다.
- **TMAP 하루 한도**: 무료 1,000건 중 900건까지만 쓰도록 세지만, 서버가 다시 켜지면 그날 센 숫자가 0으로 돌아간다. 시연 수준에서는 괜찮다.
- **Vercel 미리보기 배포 주소**(`*-git-*.vercel.app`)는 `CORS_ORIGINS` 에 없으면 루트 요청이 막힌다. 필요하면 주소를 추가한다.
- **'내 위치'**: 테스트 매장이 명동에만 있어서 명동 3km 밖에서는 "파는 매장이 없어요"가 정상이다.
- **'저장한 지도' 버튼**은 아직 연결하지 않았다 (루트 저장은 로그인이 백엔드로 옮겨진 뒤에).

## 실제 매장 데이터로 바꾸기

1. `python scripts/make_store_template.py` 로 매장 엑셀 양식을 만든다
2. 매장(이름·주소·위도·경도·영업시간)과 취급 제품을 채운다. **제품 id는 프론트와 같은 값**(`routy-web/data/ranking-products.json` 의 `id`, 예: `vt-pdrn-sunscreen`)을 쓴다
3. `python scripts/import_stores.py 엑셀.xlsx` 로 넣고, 테스트 매장은 `python scripts/seed_test_map_data.py --remove` 로 지운다
4. 배포 서버는 `render.yaml` 의 시작 명령에서 `seed_test_map_data.py` 대신 실제 데이터 넣는 명령으로 바꾼다
5. 화면의 테스트 안내 문구(`app.map.testDataNotice`)와 기본 출발 위치(`TEST_ORIGIN`)를 정리한다

## 확인한 것

- 백엔드 테스트 396개 통과 (미리보기 4개 추가), 프론트 테스트 96개 통과 (8개 추가), `npm run build` 성공
- 로컬에서 백엔드 + 프론트를 띄워 제품 3개로 루트 찾기 → 테스트 매장 3곳·시각·도보 거리 표시, '내 위치' 실패 시 명동역으로 돌아감, 메인 '지도' 버튼 연결 확인
- TMAP 키 2개로 로컬에서 확인 (2026-12-02): TMAP 지도가 뜨고, 제품 6개 → 테스트 매장 3곳 루트에서
  번호 핀 1~3, 출발 핀, 실제 도보 경로(핑크 실선)가 지도에 그려지고 범위도 맞춰짐
  - TMAP 로더의 `document.write` 를 가로채 SDK(`tmapjs2.min.js`)를 붙이는 방식이 실제로 동작함
  - `fitBounds(bounds, {left, top, right, bottom})`, `setCenter`, `setZoom` 은 실제 SDK 에서 확인
- **아직 확인 못 한 것**: 점선(추정 구간)은 TMAP 키가 있으면 거의 나오지 않아 화면에서 보지 못했다. Vercel·Render 배포 후 화면도 아직이다
