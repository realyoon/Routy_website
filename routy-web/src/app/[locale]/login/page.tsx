'use client';

import { useEffect, useRef, useState } from 'react';
import { IconBrandGoogle } from '@tabler/icons-react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { AnimatePresence, motion } from 'framer-motion';
import { useLocale, useTranslations } from 'next-intl';
import AuthShell from '@/components/auth/AuthShell';
import Button from '@/components/ui/Button';
import Input from '@/components/ui/Input';
import LanguageSwitcher from '@/components/ui/LanguageSwitcher';
import { Link, useRouter } from '@/i18n/navigation';
import type { AuthErrorKey } from '@/i18n/types';
import { authApi, BackendError } from '@/lib/api';
import { startGoogleLogin } from '@/lib/auth/google';
import { saveSession } from '@/lib/auth/session';
import { loginSchema } from '@/lib/validation/auth';
import type { LoginFormValues } from '@/lib/validation/auth';
import { useAuthFormStore } from '@/stores/authFormStore';

/** 로그인 화면에는 온보딩(피부 타입·알레르기·설문)을 넣지 않는다. */
export default function LoginPage() {
  const router = useRouter();
  const locale = useLocale();
  const t = useTranslations('auth.login');
  const tCommon = useTranslations('common');
  const tError = useTranslations('auth.errors');
  const tSignup = useTranslations('auth.signup');

  // 언어를 바꾸면 이 페이지가 다시 마운트되므로 치던 값은 스토어에서 되살린다.
  const setLoginField = useAuthFormStore((s) => s.setLoginField);
  const remember = useAuthFormStore((s) => s.login.remember);
  const savedDraft = useAuthFormStore.getState().login;

  const [toast, setToast] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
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

  const onSubmit = async (values: LoginFormValues) => {
    if (submitting) return;
    setSubmitting(true);
    setFormError(null);

    try {
      const userId = values.userId.trim();
      const result = await authApi.login(userId, values.password, remember);
      saveSession(result.access_token, locale, userId, 'password', remember);
      // 로그인이 끝났으면 평문 비밀번호를 메모리에 들고 있을 이유가 없다.
      setLoginField('password', '');
      router.push('/app');
    } catch (error) {
      const code = error instanceof BackendError ? error.code : 'network';
      if (code === 'INVALID_CREDENTIALS') {
        setError('password', { message: 'invalidCredentials' satisfies AuthErrorKey });
        setFocus('password');
      } else if (code === 'ACCOUNT_LOCKED' || code === 'RATE_LIMITED') {
        const seconds = error instanceof BackendError ? error.retryAfter : undefined;
        setFormError(t('errors.locked', { minutes: Math.max(1, Math.ceil((seconds ?? 60) / 60)) }));
      } else if (code === 'network') {
        setFormError(t('errors.network'));
      } else {
        setFormError(t('errors.unknown'));
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <AuthShell tab="login">
        <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex flex-col gap-4">
          <header className="flex flex-col gap-1">
            <h1 className="text-[26px] font-extrabold leading-[34px] tracking-[-0.02em] text-glow-ink">
              {t('title')}
            </h1>
            <p className="text-[14px] font-medium leading-[20px] text-glow-inkMuted">{t('subtitle')}</p>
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
            <label className="flex cursor-pointer items-center gap-2 text-[14px] font-medium text-glow-inkMuted">
              <input
                type="checkbox"
                checked={remember}
                onChange={(event) => setLoginField('remember', event.target.checked)}
                className="h-[20px] w-[20px] rounded-[6px] accent-glow-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-glow-primary focus-visible:ring-offset-2"
              />
              {t('remember')}
            </label>

            <button
              type="button"
              onClick={() => showToast(t('soonToast'))}
              className="ui-transition hover-fade rounded text-[14px] font-bold text-glow-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-glow-primary focus-visible:ring-offset-2"
            >
              {t('forgot')}
            </button>
          </div>

          {formError ? (
            <p role="alert" className="text-[13px] font-bold text-glow-danger">
              {formError}
            </p>
          ) : null}

          <Button type="submit" variant="primary" size="cta" fullWidth loading={submitting}>
            {t('cta')}
          </Button>

          <div className="flex items-center gap-3" aria-hidden="true">
            <span className="h-px flex-1 bg-glow-outline" />
            <span className="text-[13px] font-medium text-glow-inkMuted">{t('dividerOr')}</span>
            <span className="h-px flex-1 bg-glow-outline" />
          </div>

          <Button
            variant="outline"
            fullWidth
            onClick={() => {
              if (!startGoogleLogin(locale)) showToast(tSignup('googleNotConfigured'));
            }}
          >
            <IconBrandGoogle size={20} stroke={1.8} aria-hidden="true" className="shrink-0 text-glow-ink" />
            {t('social.google')}
          </Button>

          <LanguageSwitcher label={tCommon('languageLabel')} />

          <p className="text-[14px] font-medium text-glow-inkMuted">
            {t('noAccount')}{' '}
            <Link
              href="/signup"
              className="ui-transition hover-fade rounded font-bold text-glow-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-glow-primary focus-visible:ring-offset-2"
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
              className="rounded-[14px] bg-glow-ink px-5 py-2.5 font-glow text-[13.5px] font-bold text-white shadow-soft"
            >
              {toast}
            </motion.div>
          ) : null}
        </AnimatePresence>
      </div>
    </>
  );
}
