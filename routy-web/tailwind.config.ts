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
        sans: [
          'Pretendard',
          'Pretendard Variable',
          '-apple-system',
          'BlinkMacSystemFont',
          'system-ui',
          'Segoe UI',
          'Roboto',
          'Helvetica Neue',
          'Apple SD Gothic Neo',
          // 简体 중국어 글리프 fallback
          'Noto Sans SC',
          'PingFang SC',
          'Microsoft YaHei',
          'Malgun Gothic',
          'sans-serif',
        ],
        wordmark: ['Poppins', 'sans-serif'],
      },
    },
  },
  plugins: [],
};

export default config;
