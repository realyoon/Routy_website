'use client';

import { useTranslations } from 'next-intl';
import RoutyMark from '@/components/auth/RoutyMark';
import { Link, useRouter } from '@/i18n/navigation';
import { useAuthFormStore } from '@/stores/authFormStore';
import { GLOW_TAP } from './ui/appStyles';

/** 로그인 화면이 로그인 기록을 남기는 sessionStorage 키. login/page.tsx 의 DRAFT_KEY 와 같은 값이다. */
const LOGIN_DRAFT_KEY = 'routy.draftLogin';

/**
 * 메인 화면(/app) 전용 상단 고정 바. 페이저 바깥에 있어서 화면이 전환돼도 움직이지 않는다.
 * 좌측은 로고와 워드마크, 우측은 후기 · 내정보 버튼.
 * 후기 화면은 아직 AppHeader 를 쓴다. 두 헤더가 달라 보이는 건 의도된 것이다.
 */
export default function MainTopBar() {
  const t = useTranslations('app');
  const tCommon = useTranslations('common');
  const router = useRouter();
  const resetLogin = useAuthFormStore((state) => state.resetLogin);

  /**
   * 서버 세션이 없어서 로그인 상태는 sessionStorage 의 로그인 기록뿐이다. 그걸 지우고 로그인 화면으로 보낸다.
   * replace 라서 뒤로가기로 메인에 다시 들어오지 않는다.
   */
  const logout = () => {
    try {
      window.sessionStorage.removeItem(LOGIN_DRAFT_KEY);
    } catch {
      // 저장소 접근이 막혀도 화면 이동은 계속한다.
    }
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

      <Link
        href="/app/reviews"
        className={`inline-flex h-[34px] items-center rounded-full border-[1.5px] border-glow-primary bg-glow-surface px-[14px] text-[13.5px] font-bold leading-none text-glow-primary ${GLOW_TAP}`}
      >
        {t('tabs.reviews')}
      </Link>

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
