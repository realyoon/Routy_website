'use client';

import { useTranslations } from 'next-intl';
import RoutyMark from '@/components/auth/RoutyMark';
import { Link, useRouter } from '@/i18n/navigation';
import { clearSession } from '@/lib/auth/session';
import { useAuthFormStore } from '@/stores/authFormStore';
import { GLOW_TAP } from './ui/appStyles';

/**
 * 메인 화면(/app) 전용 상단 고정 바. 페이저 바깥에 있어서 화면이 전환돼도 움직이지 않는다.
 * 좌측은 로고와 워드마크, 우측은 내정보 버튼 하나.
 * 후기는 상단 바가 아니라 인기 순위에서 제품을 눌러 들어간 제품 화면에서 보고 쓴다.
 */
export default function MainTopBar() {
  const t = useTranslations('app');
  const tCommon = useTranslations('common');
  const router = useRouter();
  const resetLogin = useAuthFormStore((state) => state.resetLogin);

  /**
   * 로그인 상태는 sessionStorage 의 로그인 기록과 토큰뿐이다. 그걸 지우고 로그인 화면으로 보낸다.
   * replace 라서 뒤로가기로 메인에 다시 들어오지 않는다.
   */
  const logout = () => {
    // 로그인 기록(routy.draftLogin)과 백엔드 토큰(Google 로그인)을 함께 지운다.
    clearSession();
    resetLogin();
    router.replace('/login');
  };

  return (
    <header className="flex h-[60px] shrink-0 items-center gap-2 border-b border-glow-outline bg-white px-4 font-glow">
      <Link href="/app" className={`flex items-center gap-2 rounded-[10px] ${GLOW_TAP}`}>
        <RoutyMark size={28} />
        <span className="font-wordmark text-[22px] font-bold leading-none tracking-[-0.5px] text-glow-ink">
          {tCommon('wordmark')}
        </span>
      </Link>

      <div className="flex-1" />

      {/* 마이페이지 화면이 생기기 전까지는 로그아웃 버튼으로 쓴다. */}
      <button
        type="button"
        onClick={logout}
        className={`inline-flex h-[34px] items-center rounded-full bg-glow-primary px-[14px] text-[13.5px] font-extrabold leading-none text-glow-ink ${GLOW_TAP}`}
      >
        {t('header.myInfo')}
      </button>
    </header>
  );
}
