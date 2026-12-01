'use client';

import { useEffect, useRef, useState } from 'react';
import { IconAlertCircle, IconBrandGoogle, IconLoader2 } from '@tabler/icons-react';
import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useForm } from 'react-hook-form';
import { useLocale, useTranslations } from 'next-intl';
import clsx from 'clsx';
import AuthShell from '@/components/auth/AuthShell';
import Button from '@/components/ui/Button';
import Input from '@/components/ui/Input';
import Select from '@/components/ui/Select';
import { Link, useRouter } from '@/i18n/navigation';
import { AGE_BAND_CODES, COUNTRY_CODES } from '@/i18n/types';
import type { AgeBandCode, AuthErrorKey, CountryCode } from '@/i18n/types';
import { authApi, BackendError } from '@/lib/api';
import {
  clearGoogleDraft,
  consumeState,
  googleRedirectUri,
  readGoogleDraft,
  startGoogleLogin,
} from '@/lib/auth/google';
import type { GoogleSignupDraft } from '@/lib/auth/google';
import { saveSignupProfile } from '@/lib/auth/profileStore';
import { saveSession } from '@/lib/auth/session';
import { googleSignupSchema } from '@/lib/validation/auth';
import type { GoogleSignupFormValues } from '@/lib/validation/auth';

/** 회원가입 화면과 같은 키. welcome 화면이 이 값을 읽어 가입 내용을 보여 준다. */
const SIGNUP_DRAFT_KEY = 'routy.draftSignup';

const FOCUS_RING =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-glow-primary focus-visible:ring-offset-2';

const CHECKBOX = clsx('h-[20px] w-[20px] shrink-0 rounded-[6px] accent-glow-primary', FOCUS_RING);

/** 화면에 따로 문구가 있는 오류. 나머지는 GOOGLE_AUTH_FAILED 문구로 보여 준다. */
const KNOWN_ERRORS = [
  'denied',
  'state',
  'GOOGLE_NOT_CONFIGURED',
  'GOOGLE_AUTH_FAILED',
  'ACCOUNT_LOCKED',
  'RATE_LIMITED',
  'INVALID_SIGNUP_TOKEN',
  'EMAIL_TAKEN',
  'network',
] as const;
type ErrorKey = (typeof KNOWN_ERRORS)[number];

const toErrorKey = (code: string): ErrorKey =>
  (KNOWN_ERRORS as readonly string[]).includes(code) ? (code as ErrorKey) : 'GOOGLE_AUTH_FAILED';

const errorCodeOf = (error: unknown) => (error instanceof BackendError ? error.code : 'network');

type Phase =
  | { kind: 'loading' }
  | { kind: 'error'; error: ErrorKey }
  | { kind: 'signup'; email: string; signupToken: string };

const AGREEMENT_KEYS = ['terms', 'privacy', 'ageOver14', 'sensitiveInfo', 'marketing'] as const;
type AgreementKey = (typeof AGREEMENT_KEYS)[number];

/**
 * Google 이 돌려보내는 주소(/{locale}/auth/google/callback).
 *
 * 1) state 를 맞춰 보고 code 를 FastAPI 백엔드(/auth/google)에 넘긴다.
 * 2) 그 Google 이메일로 가입한 계정이 있으면 로그인 토큰을 받아 /app 으로 간다.
 * 3) 처음이면 가입 마무리 폼(아이디·국가·나이대·동의)을 보여 주고 /auth/google/signup 으로 가입한다.
 *    회원가입 화면에서 넘어왔다면 그때 쓴 값(피부 타입·피할 성분 포함)을 미리 채운다.
 */
export default function GoogleCallbackPage() {
  const router = useRouter();
  const locale = useLocale();
  const t = useTranslations('auth.google');

  const [phase, setPhase] = useState<Phase>({ kind: 'loading' });
  // code 는 한 번만 쓸 수 있다. 개발 모드(StrictMode)에서 effect 가 두 번 돌아도 한 번만 보낸다.
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;

    const params = new URLSearchParams(window.location.search);
    const code = params.get('code');
    const stateOk = consumeState(params.get('state'));
    // 주소창에서 code 를 지워 새로고침·뒤로가기로 다시 보내지 않게 한다.
    window.history.replaceState(null, '', window.location.pathname);

    if (params.get('error')) {
      setPhase({ kind: 'error', error: 'denied' });
      return;
    }
    if (!code || !stateOk) {
      setPhase({ kind: 'error', error: 'state' });
      return;
    }

    authApi
      .googleLogin(code, googleRedirectUri(window.location.origin, locale))
      .then(async (result) => {
        if (result.status === 'login') {
          clearGoogleDraft();
          // 로그인 응답에는 아이디가 없어서, 토큰을 먼저 저장하고 내 정보로 아이디를 받아 온다
          saveSession(result.access_token, locale, '', 'google');
          const me = await authApi.me();
          saveSession(result.access_token, locale, me.username ?? '', 'google');
          router.replace('/app');
          return;
        }
        setPhase({ kind: 'signup', email: result.email, signupToken: result.signup_token });
      })
      .catch((error: unknown) => setPhase({ kind: 'error', error: toErrorKey(errorCodeOf(error)) }));
  }, [locale, router]);

  return (
    <AuthShell tab={phase.kind === 'signup' ? 'signup' : 'login'}>
      {phase.kind === 'loading' ? (
        <div className="flex flex-col items-center gap-4 py-16 text-center" role="status">
          <IconLoader2 size={36} stroke={2} className="animate-spin text-glow-primary" aria-hidden="true" />
          <p className="text-[15px] font-bold text-glow-ink">{t('loading')}</p>
        </div>
      ) : phase.kind === 'error' ? (
        <ErrorView error={phase.error} />
      ) : (
        <GoogleSignupForm
          email={phase.email}
          signupToken={phase.signupToken}
          onFatal={(error) => setPhase({ kind: 'error', error })}
        />
      )}
    </AuthShell>
  );
}

function ErrorView({ error }: { error: ErrorKey }) {
  const t = useTranslations('auth.google');
  const tSignup = useTranslations('auth.signup');
  const locale = useLocale();
  const [notConfigured, setNotConfigured] = useState(false);

  return (
    <div className="flex flex-col gap-5 py-6">
      <div className="flex items-start gap-3 rounded-[16px] bg-glow-surface px-4 py-4">
        <IconAlertCircle size={22} stroke={2} className="mt-[1px] shrink-0 text-glow-danger" aria-hidden="true" />
        <div className="flex flex-col gap-1">
          <h1 className="text-[17px] font-extrabold leading-[24px] text-glow-ink">{t('errorTitle')}</h1>
          <p role="alert" className="text-[14px] font-medium leading-[20px] text-glow-inkMuted">
            {t(`errors.${error}`)}
          </p>
        </div>
      </div>

      {error !== 'GOOGLE_NOT_CONFIGURED' ? (
        <Button
          variant="outline"
          fullWidth
          onClick={() => {
            if (!startGoogleLogin(locale)) setNotConfigured(true);
          }}
        >
          <IconBrandGoogle size={20} stroke={1.8} aria-hidden="true" className="shrink-0 text-glow-ink" />
          {t('retry')}
        </Button>
      ) : null}
      {notConfigured ? (
        <p className="text-[13px] font-bold text-glow-danger">{tSignup('googleNotConfigured')}</p>
      ) : null}

      <Link
        href="/login"
        className={clsx('ui-transition hover-fade rounded text-center text-[14px] font-bold text-glow-primary', FOCUS_RING)}
      >
        {t('backToLogin')}
      </Link>
    </div>
  );
}

function GoogleSignupForm({
  email,
  signupToken,
  onFatal,
}: {
  email: string;
  signupToken: string;
  onFatal: (error: ErrorKey) => void;
}) {
  const router = useRouter();
  const locale = useLocale();
  const t = useTranslations('auth.google');
  const tSignup = useTranslations('auth.signup');
  const tError = useTranslations('auth.errors');

  // 회원가입 화면에서 넘어왔다면 그때 쓴 값. 로그인 화면에서 왔다면 빈 값이다.
  const [draft] = useState<GoogleSignupDraft>(() => readGoogleDraft());
  const hasSensitiveInfo =
    draft.isSensitive || draft.presetAvoided.length > 0 || draft.customAvoided.length > 0;

  const [agreed, setAgreed] = useState<Record<AgreementKey, boolean>>({
    terms: false,
    privacy: false,
    ageOver14: false,
    sensitiveInfo: false,
    marketing: false,
  });
  const requiredKeys: AgreementKey[] = hasSensitiveInfo
    ? ['terms', 'privacy', 'ageOver14', 'sensitiveInfo']
    : ['terms', 'privacy', 'ageOver14'];
  // 민감정보를 넣지 않았으면 민감정보 동의 줄은 보이지 않는다.
  const shownKeys = AGREEMENT_KEYS.filter((key) => key !== 'sensitiveInfo' || hasSensitiveInfo);
  const allAgreed = shownKeys.every((key) => agreed[key]);

  const [consentError, setConsentError] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const {
    register,
    control,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<GoogleSignupFormValues>({
    resolver: zodResolver(googleSignupSchema),
    mode: 'onSubmit',
    defaultValues: {
      userId: draft.userId,
      countryCode: draft.countryCode,
      ageBand: draft.ageBand,
    },
  });

  const message = (key?: string) => (key ? tError(key as AuthErrorKey) : undefined);

  const toggle = (key: AgreementKey, value: boolean) => {
    setConsentError(false);
    setAgreed((prev) => ({ ...prev, [key]: value }));
  };

  const toggleAll = (value: boolean) => {
    setConsentError(false);
    setAgreed((prev) => {
      const next = { ...prev };
      for (const key of shownKeys) next[key] = value;
      return next;
    });
  };

  const onSubmit = async (values: GoogleSignupFormValues) => {
    if (submitting) return;
    if (!requiredKeys.every((key) => agreed[key])) {
      setConsentError(true);
      return;
    }
    setFormError(null);
    setSubmitting(true);

    try {
      const result = await authApi.googleSignup({
        signup_token: signupToken,
        username: values.userId,
        country: values.countryCode as CountryCode,
        language: locale,
        age_group: values.ageBand as AgeBandCode,
        skin_type: draft.skinType,
        // 가입 화면의 "민감성도 있어요"는 한 단계뿐이라 '가끔'으로 보낸다.
        sensitivity: draft.isSensitive ? 'SOMETIMES' : 'NONE',
        avoided_ingredients: [...draft.presetAvoided, ...draft.customAvoided],
        agreements: {
          terms: agreed.terms,
          privacy: agreed.privacy,
          age_over_14: agreed.ageOver14,
          sensitive_info: hasSensitiveInfo && agreed.sensitiveInfo,
          marketing: agreed.marketing,
        },
      });

      try {
        window.sessionStorage.setItem(
          SIGNUP_DRAFT_KEY,
          JSON.stringify({
            locale,
            userId: values.userId,
            email,
            countryCode: values.countryCode,
            ageBand: values.ageBand,
            onboardingMode: draft.skinType || hasSensitiveInfo ? 'WRITING' : 'SKIPPED',
            skinType: draft.skinType,
            isSensitive: draft.isSensitive,
            presetAvoided: draft.presetAvoided,
            customAvoided: draft.customAvoided,
            provider: 'google',
          }),
        );
      } catch {
        // 저장이 막혀도 화면 이동은 계속한다.
      }
      // 내 정보 화면에 보여 줄 값을 이 브라우저에도 남긴다 (다시 로그인하면 토큰에는 이메일만 있어서).
      saveSignupProfile(email, { userId: values.userId, countryCode: values.countryCode, ageBand: values.ageBand });
      clearGoogleDraft();
      saveSession(result.access_token, locale, result.user.username, 'google');
      router.replace('/welcome');
    } catch (error) {
      const code = errorCodeOf(error);
      if (code === 'USERNAME_TAKEN' || code === 'USERNAME_OR_EMAIL_TAKEN') {
        setError('userId', { message: 'userIdTaken' });
      } else if (code === 'CONSENT_REQUIRED') {
        setConsentError(true);
      } else if (code === 'INVALID_SIGNUP_TOKEN' || code === 'EMAIL_TAKEN') {
        onFatal(code);
      } else {
        setFormError(code === 'network' || code === 'RATE_LIMITED' ? code : 'unknown');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex flex-col gap-4">
      <header className="flex flex-col gap-1">
        <h1 className="text-[26px] font-extrabold leading-[34px] tracking-[-0.02em] text-glow-ink">
          {t('signupTitle')}
        </h1>
        <p className="text-[14px] font-medium leading-[20px] text-glow-inkMuted">{t('signupSubtitle')}</p>
      </header>

      <div className="flex items-center gap-2.5 rounded-[14px] border-[1.5px] border-glow-outline bg-glow-surface px-3.5 py-3">
        <IconBrandGoogle size={20} stroke={1.8} aria-hidden="true" className="shrink-0 text-glow-ink" />
        <div className="flex min-w-0 flex-col">
          <span className="text-[12px] font-bold text-glow-inkMuted">{t('emailLabel')}</span>
          <span className="truncate text-[15px] font-bold text-glow-ink">{email}</span>
        </div>
      </div>

      <section className="flex flex-col gap-[13px]">
        <Input
          label={tSignup('fields.userId.label')}
          type="text"
          autoComplete="username"
          placeholder={t('userIdPlaceholder')}
          error={
            errors.userId?.message === 'userIdTaken' ? t('userIdTaken') : message(errors.userId?.message)
          }
          {...register('userId')}
        />

        <div className="grid grid-cols-2 gap-2">
          <Controller
            name="countryCode"
            control={control}
            render={({ field }) => (
              <Select
                ref={field.ref}
                name={field.name}
                label={tSignup('fields.country.label')}
                placeholder={t('countryPlaceholder')}
                value={field.value}
                onBlur={field.onBlur}
                onChange={field.onChange}
                options={COUNTRY_CODES.map((code) => ({ value: code, label: tSignup(`countries.${code}`) }))}
                error={message(errors.countryCode?.message)}
              />
            )}
          />
          <Controller
            name="ageBand"
            control={control}
            render={({ field }) => (
              <Select
                ref={field.ref}
                name={field.name}
                label={tSignup('fields.ageRange.label')}
                placeholder={tSignup('fields.ageRange.placeholder')}
                value={field.value}
                onBlur={field.onBlur}
                onChange={field.onChange}
                options={AGE_BAND_CODES.map((code) => ({ value: code, label: tSignup(`ageRanges.${code}`) }))}
                error={message(errors.ageBand?.message)}
              />
            )}
          />
        </div>
      </section>

      <fieldset className="flex flex-col gap-2.5 rounded-[16px] border-[1.5px] border-glow-outline px-4 py-3.5">
        <legend className="sr-only">{t('agreements.legend')}</legend>
        <label className="flex cursor-pointer items-center gap-2.5 border-b border-glow-outline pb-2.5 text-[15px] font-extrabold text-glow-ink">
          <input
            type="checkbox"
            className={CHECKBOX}
            checked={allAgreed}
            onChange={(event) => toggleAll(event.target.checked)}
          />
          {t('agreements.all')}
        </label>
        {shownKeys.map((key) => (
          <label
            key={key}
            className="flex cursor-pointer items-center gap-2.5 text-[14px] font-medium text-glow-ink"
          >
            <input
              type="checkbox"
              className={CHECKBOX}
              checked={agreed[key]}
              onChange={(event) => toggle(key, event.target.checked)}
            />
            <span>
              {t(`agreements.${key}`)}{' '}
              <span className={requiredKeys.includes(key) ? 'font-bold text-glow-primary' : 'text-glow-inkMuted'}>
                {requiredKeys.includes(key) ? t('agreements.required') : t('agreements.optional')}
              </span>
            </span>
          </label>
        ))}
      </fieldset>

      <Button type="submit" variant="primary" size="cta" fullWidth disabled={submitting}>
        {submitting ? t('submitting') : t('cta')}
      </Button>
      <p role="alert" className="-mt-2 min-h-[19px] text-center text-[13px] font-bold leading-[19px] text-glow-danger">
        {consentError ? t('consentRequired') : formError ? t(`submitErrors.${formError}`) : null}
      </p>
    </form>
  );
}
