'use client';

import { useTranslations } from 'next-intl';
import { APP_TAP } from './ui/appStyles';

/**
 * 헤더의 My Page 버튼. 세 화면이 같은 것을 쓴다.
 * 브랜드 배경 + 흰 텍스트, 높이 28px / 좌우 패딩 14px / 라운드 10px.
 * 아직 어디로도 가지 않는다. 마이페이지 화면이 생기면 Link 로 바꾼다.
 */
export default function MyPageButton() {
  const t = useTranslations('app.header');

  return (
    <button
      type="button"
      className={`inline-flex h-[34px] items-center rounded-[11px] bg-brand px-[18px] text-[13px] font-bold leading-none text-white ${APP_TAP}`}
    >
      {t('myPage')}
    </button>
  );
}
