'use client';

import { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import ReviewsTopBar from '@/components/app/ReviewsTopBar';
import { GLOW_TAP } from '@/components/app/ui/appStyles';
import { useRouter } from '@/i18n/navigation';
import { AGE_BAND_CODES, COUNTRY_CODES } from '@/i18n/types';
import { authApi, BackendError } from '@/lib/api';
import type { MyInfoDto } from '@/lib/api';
import { readSignupProfile } from '@/lib/auth/profileStore';
import { clearSession, readAccessToken } from '@/lib/auth/session';
import { useAuthFormStore } from '@/stores/authFormStore';

const LOGIN_DRAFT_KEY = 'routy.draftLogin';

type Phase = 'loading' | 'ready';

/**
 * 내 정보. 상단 바의 '내정보' 버튼으로 들어온다.
 *
 * 이메일·아이디·국가·나이대를 FastAPI 백엔드(GET /users/me)에서 받아 보여 준다.
 * 토큰이 없거나 만료됐으면(401) 로그인 화면으로 보낸다.
 * 서버에 연결하지 못하면 로그인 기록(routy.draftLogin)과 가입 때 이 브라우저에 남긴 값으로 채운다.
 * 피부 타입·알러지는 아직 만들지 않아서 '준비 중'으로 둔다.
 * 맨 아래 로그아웃 버튼은 로그인 기록과 토큰을 지우고 로그인 화면으로 보낸다.
 */
export default function MyInfoPage() {
  const t = useTranslations('app.myInfo');
  const tSignup = useTranslations('auth.signup');
  const router = useRouter();
  const resetLogin = useAuthFormStore((state) => state.resetLogin);

  const [info, setInfo] = useState<MyInfoDto | null>(null);
  const [phase, setPhase] = useState<Phase>('loading');

  useEffect(() => {
    let cancelled = false;

    const fromLoginDraft = (): MyInfoDto => {
      let userId: string | null = null;
      try {
        const draft = JSON.parse(window.sessionStorage.getItem(LOGIN_DRAFT_KEY) ?? 'null') as { userId?: unknown } | null;
        if (typeof draft?.userId === 'string' && draft.userId) userId = draft.userId;
      } catch {
        // 기록이 깨졌으면 빈 값으로 보여 준다.
      }
      return { email: null, username: userId, country: null, ageGroup: null };
    };

    const load = async () => {
      if (!readAccessToken()) {
        router.replace('/login');
        return;
      }
      let next = fromLoginDraft();
      try {
        const me = await authApi.me();
        next = { ...me, username: me.username ?? next.username };
      } catch (error) {
        // 토큰이 만료됐으면 세션은 이미 지워졌다. 다시 로그인하게 한다.
        if (error instanceof BackendError && error.status === 401) {
          router.replace('/login');
          return;
        }
        // 서버에 연결하지 못했으면 이 브라우저에 남은 값으로 보여 준다.
      }

      // 토큰에 없는 값은 가입할 때 이 브라우저에 남긴 값으로 채운다.
      const saved = readSignupProfile(next.email);
      if (saved) {
        next = {
          ...next,
          username: next.username ?? saved.userId,
          country: next.country ?? saved.countryCode,
          ageGroup: next.ageGroup ?? saved.ageBand,
        };
      }
      if (!cancelled) {
        setInfo(next);
        setPhase('ready');
      }
    };

    void load();
    return () => {
      cancelled = true;
    };
  }, [router]);

  const logout = () => {
    // 로그인 기록(routy.draftLogin)과 Google 로그인 토큰을 함께 지운다. replace 라서 뒤로가기로 돌아오지 않는다.
    clearSession();
    resetLogin();
    router.replace('/login');
  };

  const countryLabel = (code: string | null) =>
    code && (COUNTRY_CODES as readonly string[]).includes(code) ? tSignup(`countries.${code as (typeof COUNTRY_CODES)[number]}`) : null;
  const ageLabel = (code: string | null) =>
    code && (AGE_BAND_CODES as readonly string[]).includes(code) ? tSignup(`ageRanges.${code as (typeof AGE_BAND_CODES)[number]}`) : null;

  const countryAndAge = info
    ? [countryLabel(info.country), ageLabel(info.ageGroup)].filter(Boolean).join(' · ') || null
    : null;

  const rows: { key: string; label: string; value: string | null; soon?: boolean }[] = [
    { key: 'email', label: t('email'), value: info?.email ?? null },
    { key: 'userId', label: t('userId'), value: info?.username ?? null },
    { key: 'countryAge', label: t('countryAge'), value: countryAndAge },
    { key: 'skinType', label: t('skinType'), value: null, soon: true },
    { key: 'allergy', label: t('allergy'), value: null, soon: true },
  ];

  return (
    <main className="h-[100dvh] bg-white min-[441px]:bg-frame-canvas">
      <div className="relative mx-auto flex h-full w-full max-w-[440px] flex-col overflow-hidden bg-white font-glow text-glow-ink min-[441px]:border-x min-[441px]:border-glow-outline">
        <ReviewsTopBar title={t('title')} backHref="/app" backLabel={t('back')} />

        <div className="relative flex min-h-0 flex-1 flex-col overflow-y-auto px-5 pb-6 pt-5">
          <dl aria-busy={phase === 'loading' || undefined} className="flex flex-col rounded-[20px] border border-glow-outline">
            {rows.map((row) => (
              <div
                key={row.key}
                className="flex items-center justify-between gap-4 border-b border-glow-outline px-4 py-4 last:border-b-0"
              >
                <dt className="shrink-0 text-[13.5px] font-medium text-glow-inkMuted">{row.label}</dt>
                <dd className="min-w-0 break-all text-right text-[14.5px] font-bold text-glow-ink">
                  {phase === 'loading' ? (
                    <span className="inline-block h-[12px] w-[110px] animate-pulse rounded-full bg-glow-surface" />
                  ) : row.soon ? (
                    <span className="rounded-full bg-glow-surface px-2.5 py-[5px] text-[12px] font-bold text-glow-inkMuted">
                      {t('soon')}
                    </span>
                  ) : (
                    (row.value ?? <span className="font-medium text-glow-inkMuted">{t('empty')}</span>)
                  )}
                </dd>
              </div>
            ))}
          </dl>

          {phase === 'ready' && info && !info.email ? (
            <p className="mt-3 text-[12.5px] font-medium leading-[1.6] text-glow-inkMuted">{t('demoNotice')}</p>
          ) : null}

          <div className="flex-1" />

          <button
            type="button"
            onClick={logout}
            className={`mt-8 flex h-[52px] w-full items-center justify-center gap-2 rounded-[14px] border border-glow-outline bg-white text-[15px] font-bold text-glow-danger ${GLOW_TAP}`}
          >
            {t('logout')}
          </button>
        </div>
      </div>
    </main>
  );
}
