import StartScreen from '@/components/start/StartScreen';

/**
 * 로그인 전 첫 화면 — 서비스 소개(온보딩). 예전에는 여기서 바로 /login 으로 보냈다.
 * 로그인 화면은 그대로고, 이 화면의 CTA·시작하기 버튼이 /login 으로 이동시킨다.
 */
export default function Home() {
  return <StartScreen />;
}
