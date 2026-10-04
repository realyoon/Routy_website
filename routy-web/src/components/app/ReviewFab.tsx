'use client';

import { IconPlus } from '@tabler/icons-react';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { GLOW_TAP } from './ui/appStyles';

/**
 * 후기 목록 화면 우측 하단의 "후기 작성" 플로팅 버튼.
 * 프레임 안쪽에 absolute 로 고정한다. 이동 경로는 예전 하단 링크와 같은 /app/reviews/new 다.
 * 핑크 배경 위 글자·아이콘은 흰색이 아니라 ink 다.
 */
export default function ReviewFab() {
  const t = useTranslations('app.reviews');

  return (
    <Link
      href="/app/reviews/new"
      className={`absolute bottom-5 right-5 z-10 inline-flex h-[52px] items-center gap-1.5 rounded-full bg-glow-primary pl-4 pr-5 text-[15px] font-extrabold leading-none text-glow-ink shadow-[0_10px_24px_rgba(255,112,184,0.38)] ${GLOW_TAP}`}
    >
      <IconPlus size={20} stroke={2.4} aria-hidden="true" />
      {t('write')}
    </Link>
  );
}
