import AppShell from '@/components/app/AppShell';
import RankingPanel from '@/components/app/RankingPanel';

/** 화면 1 — 메인. 좌측은 인기 순위, 우측은 챗봇. */
export default function AppMainPage() {
  return (
    <AppShell>
      <RankingPanel />
    </AppShell>
  );
}
