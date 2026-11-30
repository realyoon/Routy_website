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

        /*
         * 로그인·회원가입 앱 프레임. 기존 토큰은 그대로 두고 새로 추가만 한다.
         * canvas 는 데스크톱에서 프레임 바깥을 채우는 옅은 중성 배경이다.
         */
        frame: {
          canvas: 'rgb(var(--frame-canvas) / <alpha-value>)',
        },

        /*
         * Glow Route 팔레트 — 로그인·회원가입과 /app 메인(챗봇·인기순위) 전용. 서비스 화면 토큰(brand/blush/mint/ink)과 섞지 않는다.
         * 핑크·라임 배경 위 글자는 항상 ink(다크 슬레이트)를 쓴다. 흰 글자를 올리지 않는다.
         */
        /*
         * 값은 globals.css 의 CSS 변수에 있다. 기본값(:root)은 로그인·회원가입의 캔디 톤이고,
         * 앱 화면(/app)은 .app-theme 이 차분한 톤으로 덮어쓴다. 클래스 이름은 그대로라 화면 구조는 바뀌지 않는다.
         */
        glow: {
          primary: 'rgb(var(--glow-primary) / <alpha-value>)', // 캔디 핑크 — 메인 CTA, 활성 탭, 포인트
          ink: 'rgb(var(--glow-ink) / <alpha-value>)', // 본문·제목 텍스트, 핑크·라임 배경 위 글자
          inkMuted: 'rgb(var(--glow-ink-muted) / <alpha-value>)', // 보조 텍스트(라벨, 서브카피)
          accent: 'rgb(var(--glow-accent) / <alpha-value>)', // 레몬라임 — 포인트 마커, 장식
          surface: 'rgb(var(--glow-surface) / <alpha-value>)', // 연핑크 서페이스 — 카드·탭 배경·선택 상태
          outline: 'rgb(var(--glow-outline) / calc(var(--glow-outline-a) * <alpha-value>))',
          outlineTint: 'rgb(var(--glow-outline-tint) / calc(var(--glow-outline-tint-a) * <alpha-value>))',
          outlineStrong: 'rgb(var(--glow-outline) / calc(var(--glow-outline-strong-a) * <alpha-value>))',
          danger: 'rgb(var(--glow-danger) / <alpha-value>)',
          success: '#1A7F45', // 확인·일치 안내. 흰 배경 대비 약 5:1
        },
        // 인기순위 썸네일 전용. pastel-* 는 후기 화면 아바타와 공유하므로 값을 바꾸지 않고 따로 둔다.
        glowPastel: {
          pink: 'rgb(var(--glow-pastel-pink) / <alpha-value>)',
          mint: 'rgb(var(--glow-pastel-mint) / <alpha-value>)',
          lavender: 'rgb(var(--glow-pastel-lavender) / <alpha-value>)',
          lemon: 'rgb(var(--glow-pastel-lemon) / <alpha-value>)',
        },
        // 시작(온보딩) 화면 사진 콜라주 장식 전용. 공유 토큰과 섞이지 않게 따로 둔다.
        startDeco: {
          blob: '#FFD6EA', // 사진 뒤 꽃 블롭
          sparkle: '#C9D6FF', // 라벤더 블루 반짝이
        },
      },
      boxShadow: {
        soft: '0 8px 32px rgba(75, 21, 40, 0.06)',
        // 데스크톱 앱 프레임의 은은한 그림자
        frame: '0 12px 48px rgba(40, 30, 80, 0.10), 0 2px 8px rgba(40, 30, 80, 0.04)',
        // Glow Route Level 2 — 떠 있는 요소(드롭다운 리스트)의 캔디 핑크 마이크로 섀도
        glow: '0 6px 16px -2px rgba(255, 112, 184, 0.16)',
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
        /*
         * 로그인·회원가입 스코프 전용(AuthShell 최상위에 font-glow). 전역 sans 는 서비스 화면도 쓰므로 그대로 둔다.
         * 라틴 글자는 Plus Jakarta Sans, 한글은 Noto Sans KR(설치돼 있을 때) → Pretendard 로 떨어진다.
         * Noto Sans SC 는 전역 스택과 같은 이유로 简体 글리프 보강용으로 남긴다.
         */
        glow: ['"Plus Jakarta Sans"', '"Noto Sans KR"', 'Pretendard', '"Noto Sans SC"', 'sans-serif'],
      },
    },
  },
  plugins: [],
};

export default config;
