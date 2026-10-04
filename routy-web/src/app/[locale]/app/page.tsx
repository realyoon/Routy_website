import ChatRankingPager from '@/components/app/ChatRankingPager';
import MainTopBar from '@/components/app/MainTopBar';

/**
 * 화면 1 — 메인. 상단 고정 바 아래로 챗봇 화면과 인기순위 화면이 세로로 넘어간다.
 * 데스크톱(441px 이상)에서는 440px 폭으로 가운데 고정하고 양옆은 배경색과 1px 선으로 비운다.
 * 모바일에서는 꽉 채운다. 둥근 모서리·그림자는 없다.
 */
export default function AppMainPage() {
  return (
    <main className="h-[100dvh] bg-white min-[441px]:bg-frame-canvas">
      <div className="mx-auto flex h-full w-full max-w-[440px] flex-col overflow-hidden bg-white min-[441px]:border-x min-[441px]:border-glow-outline">
        <MainTopBar />
        <ChatRankingPager />
      </div>
    </main>
  );
}
