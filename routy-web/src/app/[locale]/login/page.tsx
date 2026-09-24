'use client';

import { useEffect, useRef, useState } from 'react';
import { IconBrandGoogle, IconBrandLine, IconBrandWechat } from '@tabler/icons-react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { AnimatePresence, motion } from 'framer-motion';
import { useLocale, useTranslations } from 'next-intl';
import AuthShell from '@/components/auth/AuthShell';
import AuthTabs from '@/components/auth/AuthTabs';
import Button from '@/components/ui/Button';
import Input from '@/components/ui/Input';
import LanguageSwitcher from '@/components/ui/LanguageSwitcher';
import { Link, useRouter } from '@/i18n/navigation';
import type { AuthErrorKey } from '@/i18n/types';
import { isDemoAccount } from '@/lib/auth/demoAccount';
import { loginSchema } from '@/lib/validation/auth';
import type { LoginFormValues } from '@/lib/validation/auth';
import { useAuthFormStore } from '@/stores/authFormStore';

const DRAFT_KEY = 'routy.draftLogin';

/** 로그인 화면에는 온보딩(피부 타입·알레르기·설문)을 넣지 않는다. */
export default function LoginPage() {
  const router = useRouter();
  const locale = useLocale();
  const t = useTranslations('auth.login');
  const tCommon = useTranslations('common');
  const tError = useTranslations('auth.errors');

  // 언어를 바꾸면 이 페이지가 다시 마운트되므로 치던 값은 스토어에서 되살린다.
  const setLoginField = useAuthFormStore((s) => s.setLoginField);
  const remember = useAuthFormStore((s) => s.login.remember);
  const savedDraft = useAuthFormStore.getState().login;

  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const {
    register,
    handleSubmit,
    setError,
    setFocus,
    formState: { errors },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    mode: 'onSubmit',
    defaultValues: { userId: savedDraft.userId, password: savedDraft.password },
  });

  useEffect(
    () => () => {
      if (toastTimer.current) clearTimeout(toastTimer.current);
    },
    [],
  );

  const showToast = (msg: string) => {
    setToast(msg);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 2200);
  };

  const message = (key?: string) => (key ? tError(key as AuthErrorKey) : undefined);

  const onSubmit = (values: LoginFormValues) => {
    // 서버가 없어서 데모 계정과 값만 비교한다. 진짜 인증이 아니다.
    if (!isDemoAccount(values.userId, values.password)) {
      setError('password', { message: 'invalidCredentials' satisfies AuthErrorKey });
      setFocus('password');
      return;
    }

    const draft = { locale, userId: values.userId, remember };

    // 비밀번호는 찍지도 저장하지도 않는다.
    console.log('[Routy] login', draft);

    try {
      window.sessionStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
    } catch {
      // 저장이 막혀도 화면 이동은 계속한다.
    }

    // 제출이 끝났으면 평문 비밀번호를 메모리에 들고 있을 이유가 없다.
    setLoginField('password', '');

    router.push('/app');
  };

  const socials = [
    { key: 'google', label: t('social.google'), Icon: IconBrandGoogle },
    { key: 'line', label: t('social.line'), Icon: IconBrandLine },
    { key: 'wechat', label: t('social.wechat'), Icon: IconBrandWechat },
  ] as const;

  return (
    <>
      <AuthShell>
        <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex flex-col gap-4">
          <AuthTabs value="login" />

          <header className="flex flex-col gap-1">
            <h1 className="text-[26px] font-bold leading-tight text-ink-900">{t('title')}</h1>
            <p className="text-[15px] leading-relaxed text-ink-700">{t('subtitle')}</p>
          </header>

          <section className="flex flex-col gap-[13px]">
            <Input
              label={t('fields.userId.label')}
              type="text"
              autoComplete="username"
              placeholder={t('fields.userId.placeholder')}
              error={message(errors.userId?.message)}
              {...register('userId', {
                onChange: (event) => setLoginField('userId', event.target.value),
              })}
            />
            <Input
              label={t('fields.password.label')}
              autoComplete="current-password"
              placeholder={t('fields.password.placeholder')}
              reveal
              revealShowLabel={tCommon('passwordShow')}
              revealHideLabel={tCommon('passwordHide')}
              error={message(errors.password?.message)}
              {...register('password', {
                onChange: (event) => setLoginField('password', event.target.value),
              })}
            />
          </section>

          <div className="-mt-1 flex items-center justify-between">
            <label className="flex cursor-pointer items-center gap-2 text-[14px] text-ink-700">
              <input
                type="checkbox"
                checked={remember}
                onChange={(event) => setLoginField('remember', event.target.checked)}
                className="h-[18px] w-[18px] rounded border-line accent-pink-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-400 focus-visible:ring-offset-2"
              />
              {t('remember')}
            </label>

            <button
              type="button"
              onClick={() => showToast(t('soonToast'))}
              className="ui-transition rounded text-[14px] font-bold text-pink-600 underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-400 focus-visible:ring-offset-2"
            >
              {t('forgot')}
            </button>
          </div>

          <Button type="submit" variant="primary" size="cta" fullWidth>
            {t('cta')}
          </Button>

          {/* 서버가 없어서 둔 임시 계정 안내. 진짜 인증이 붙으면 지운다. */}
          <p className="-mt-2 rounded-[10px] border border-pink-200 bg-pink-50 px-3 py-2 text-[13px] font-bold text-pink-700">
            {t('demoHint')}
          </p>

          <div className="flex items-center gap-3" aria-hidden="true">
            <span className="h-px flex-1 bg-lineSoft" />
            <span className="text-[13px] text-ink-700">{t('dividerOr')}</span>
            <span className="h-px flex-1 bg-lineSoft" />
          </div>

          <div className="flex flex-col gap-1.5">
            {socials.map(({ key, label, Icon }) => (
              <Button
                key={key}
                variant="outline"
                justify="start"
                fullWidth
                onClick={() => showToast(t('soonToast'))}
              >
                <Icon size={20} stroke={1.8} aria-hidden="true" className="shrink-0 text-ink-700" />
                {label}
              </Button>
            ))}
          </div>

          <LanguageSwitcher label={tCommon('languageLabel')} />

          <p className="text-[14px] text-ink-700">
            {t('noAccount')}{' '}
            <Link
              href="/signup"
              className="ui-transition rounded font-bold text-pink-600 underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-400 focus-visible:ring-offset-2"
            >
              {t('toSignup')}
            </Link>
          </p>
        </form>
      </AuthShell>

      {/* 토스트는 fixed 라서 framer-motion 이 transform 을 거는 패널 바깥에 둔다. */}
      <div aria-live="polite" className="sr-only">
        {toast}
      </div>

      {/* 가운데 정렬은 래퍼가 맡는다. motion 이 transform 을 덮어쓰기 때문이다. */}
      <div className="pointer-events-none fixed inset-x-0 bottom-6 z-50 flex justify-center px-4">
        <AnimatePresence>
          {toast ? (
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 8 }}
              transition={{ duration: 0.18, ease: 'easeOut' }}
              className="rounded-[12px] bg-brandBlack px-5 py-2.5 text-[13.5px] font-bold text-white shadow-soft"
            >
              {toast}
            </motion.div>
          ) : null}
        </AnimatePresence>
      </div>
    </>
  );
}
