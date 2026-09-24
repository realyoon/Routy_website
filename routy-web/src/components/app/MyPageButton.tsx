'use client';

import { useTranslations } from 'next-intl';

/**
 * 헤더의 My Page 버튼. 세 화면이 같은 것을 쓴다.
 * 1단계라 아직 어디로도 가지 않는다. 마이페이지 화면이 생기면 Link 로 바꾼다.
 */
export default function MyPageButton() {
  const t = useTranslations('app.header');

  return (
    <button
      type="button"
      className="touch-target ui-transition rounded-full border border-line px-4 py-2 text-[14px] font-bold text-ink-700 hover:bg-pink-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-400 focus-visible:ring-offset-2"
    >
      {t('myPage')}
    </button>
  );
}
