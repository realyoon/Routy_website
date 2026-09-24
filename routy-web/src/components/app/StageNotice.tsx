'use client';

import { useTranslations } from 'next-intl';

/**
 * 이 화면들이 아직 배치만 잡은 단계라는 표시.
 * 필터·전송·별점이 눌러도 반응하지 않는 이유를 알려 준다. 다음 단계에서 지운다.
 */
export default function StageNotice() {
  const t = useTranslations('app');

  return (
    <p className="rounded-[10px] border border-pink-200 bg-pink-50 px-3 py-2 text-[12.5px] leading-relaxed text-pink-700">
      {t('stageNotice')}
    </p>
  );
}
