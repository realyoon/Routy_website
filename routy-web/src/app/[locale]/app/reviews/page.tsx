import { redirect } from '@/i18n/navigation';

/**
 * 예전 후기 화면 주소. 후기는 이제 인기 순위에서 제품을 눌러 들어간 제품 화면
 * (/app/products/[id])에서 보고 쓴다. 북마크나 예전 링크로 들어오면 인기 순위로 보낸다.
 */
export default async function LegacyReviewsPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  redirect({ href: '/app', locale });
}
