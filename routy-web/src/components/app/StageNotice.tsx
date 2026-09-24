'use client';

import { useTranslations } from 'next-intl';

/**
 * 이 화면들이 아직 배치와 스타일만 잡은 단계라는 표시.
 * 필터·전송·별점이 눌러도 반응하지 않는 이유를 알려 준다. 동작을 붙이는 단계에서 지운다.
 */
export default function StageNotice() {
  const t = useTranslations('app');

  return (
    <p className="rounded-[8px] bg-blush-100 px-2.5 py-1.5 text-[9px] leading-[1.5] text-brand-soft">
      {t('stageNotice')}
    </p>
  );
}
