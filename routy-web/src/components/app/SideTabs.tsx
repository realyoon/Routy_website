'use client';

import { useTranslations } from 'next-intl';
import Tabs from '@/components/ui/Tabs';
import { useRouter } from '@/i18n/navigation';

const ROUTES: Record<string, '/app' | '/app/reviews'> = {
  ranking: '/app',
  reviews: '/app/reviews',
};

/**
 * 좌측 패널 상단의 인기 순위 / 후기 탭.
 * 로그인·회원가입 탭과 같은 방식으로, 언어를 유지한 채 라우트를 바꾼다.
 */
export default function SideTabs({ value }: { value: 'ranking' | 'reviews' }) {
  const router = useRouter();
  const t = useTranslations('app.tabs');

  return (
    <Tabs
      label={`${t('ranking')} / ${t('reviews')}`}
      items={[
        { value: 'ranking', label: t('ranking') },
        { value: 'reviews', label: t('reviews') },
      ]}
      value={value}
      onChange={(next) => {
        if (next !== value) router.push(ROUTES[next]);
      }}
    />
  );
}
