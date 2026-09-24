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
