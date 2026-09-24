import AppShell from '@/components/app/AppShell';
import ReviewsPanel from '@/components/app/ReviewsPanel';

/** 화면 2 — 후기 탭. 헤더와 우측 챗봇 패널은 메인 화면과 같은 컴포넌트다. */
export default function AppReviewsPage() {
  return (
    <AppShell>
      <ReviewsPanel />
    </AppShell>
  );
}
