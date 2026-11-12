'use client';

import { useEffect, useRef, useState } from 'react';
import { IconBrandGoogle, IconChevronDown, IconSparkles } from '@tabler/icons-react';
import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { AnimatePresence, motion } from 'framer-motion';
import { useLocale, useTranslations } from 'next-intl';
import clsx from 'clsx';
import AuthShell from '@/components/auth/AuthShell';
import EmailVerifyField from '@/components/auth/EmailVerifyField';
import OnboardingFields from '@/components/auth/OnboardingFields';
import Button from '@/components/ui/Button';
import Collapse from '@/components/ui/Collapse';
import Input from '@/components/ui/Input';
import LanguageSwitcher from '@/components/ui/LanguageSwitcher';
import Select from '@/components/ui/Select';
import { useRouter } from '@/i18n/navigation';
import { AGE_BAND_CODES, COUNTRY_CODES } from '@/i18n/types';
import type { AuthErrorKey } from '@/i18n/types';
import { getPasswordConfirmState, signupSchema } from '@/lib/validation/auth';
import type { SignupFormValues } from '@/lib/validation/auth';
import { useAuthFormStore } from '@/stores/authFormStore';
import { selectIsVerified, useEmailVerifyStore } from '@/stores/emailVerifyStore';
import {
  selectIsExpanded,
  selectSkipDim,
  selectWriteDim,
  useSignupStore,
} from '@/stores/signupStore';

const ONBOARDING_ID = 'signup-onboarding';
const DRAFT_KEY = 'routy.draftSignup';
// OAuth 클라이언트 ID 는 브라우저에 보여도 되는 공개 값이다(비밀키 아님). .env.local 에 넣는다.
const GOOGLE_CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID ?? '';

const FOCUS_RING =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-glow-primary focus-visible:ring-offset-2';

export default function SignupPage() {
  const router = useRouter();
  const locale = useLocale();
  const t = useTranslations('auth.signup');
  const tLogin = useTranslations('auth.login');
  const tCommon = useTranslations('common');
  const tError = useTranslations('auth.errors');

  // 소셜 가입은 아직 없어서 로그인 화면과 같은 "준비 중" 토스트를 띄운다.
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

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

  // 온보딩 상태는 전부 스토어에. dim 은 셀렉터로만 읽는다.
  const onboardingMode = useSignupStore((s) => s.onboardingMode);
  const skinType = useSignupStore((s) => s.skinType);
  const isSensitive = useSignupStore((s) => s.isSensitive);
  const presetAvoided = useSignupStore((s) => s.presetAvoided);
  const customAvoided = useSignupStore((s) => s.customAvoided);
  const openOnboarding = useSignupStore((s) => s.openOnboarding);
  const closeOnboarding = useSignupStore((s) => s.closeOnboarding);
  const skipOnboarding = useSignupStore((s) => s.skipOnboarding);
  const expanded = useSignupStore(selectIsExpanded);
  const writeDim = useSignupStore(selectWriteDim);
  const skipDim = useSignupStore(selectSkipDim);

  // 언어를 바꾸면 이 페이지가 다시 마운트되므로 치던 값은 스토어에서 되살린다.
  const setSignupField = useAuthFormStore((s) => s.setSignupField);
  const savedDraft = useAuthFormStore.getState().signup;

  const {
    register,
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<SignupFormValues>({
    resolver: zodResolver(signupSchema),
    mode: 'onSubmit',
    defaultValues: savedDraft,
  });

  const message = (key?: string) => (key ? tError(key as AuthErrorKey) : undefined);

  // 비밀번호 확인 — 비밀번호를 고쳐도, 확인 칸을 고쳐도 바로 다시 비교한다.
  const password = useWatch({ control, name: 'password' });
  const [passwordConfirm, setPasswordConfirm] = useState('');
  const confirmState = getPasswordConfirmState(password ?? '', passwordConfirm);

  // 이메일 인증 — 인증 전이면 가입을 막고 이메일 칸으로 보낸다.
  const emailFieldRef = useRef<HTMLInputElement>(null);
  const [emailRequired, setEmailRequired] = useState(false);
  const isEmailVerified = useEmailVerifyStore(selectIsVerified);

  useEffect(() => {
    if (isEmailVerified) setEmailRequired(false);
  }, [isEmailVerified]);

  /** 미인증이면 안내를 띄우고 이메일 칸으로 옮긴 뒤 true 를 돌려준다. */
  const blockIfEmailUnverified = () => {
    if (selectIsVerified(useEmailVerifyStore.getState())) return false;
    setEmailRequired(true);
    emailFieldRef.current?.scrollIntoView({ block: 'center' });
    emailFieldRef.current?.focus();
    return true;
  };

  const onInvalid = () => {
    blockIfEmailUnverified();
  };

  const onSubmit = (values: SignupFormValues) => {
    if (blockIfEmailUnverified()) return;

    const draft = {
      locale,
      userId: values.userId,
      email: useEmailVerifyStore.getState().email,
      password: values.password,
      countryCode: values.countryCode,
      ageBand: values.ageBand,
      onboardingMode,
      skinType,
      isSensitive,
      presetAvoided,
      customAvoided,
    };

    console.log('[Routy] signup', draft);

    try {
      window.sessionStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
    } catch {
      // 저장이 막혀도 화면 이동은 계속한다.
    }

    // 제출이 끝났으면 평문 비밀번호를 메모리에 들고 있을 이유가 없다.
    setSignupField('password', '');

    useEmailVerifyStore.getState().reset();
    router.push('/welcome');
  };

  /**
   * Google로 계속하기. 피부타입 작성하기나 건너뛰기를 고르기 전에는 막는다.
   * 고른 뒤에는 Google 계정 선택 화면으로 보낸다. 돌아올 주소(콜백)는 백엔드 연동 때 만든다.
   */
  const onGoogle = () => {
    const chosen = onboardingMode !== 'IDLE' || skinType !== null;
    if (!chosen) {
      showToast(t('googleNeedOnboarding'));
      return;
    }
    if (!GOOGLE_CLIENT_ID) {
      showToast(t('googleNotConfigured'));
      return;
    }
    const params = new URLSearchParams({
      client_id: GOOGLE_CLIENT_ID,
      redirect_uri: `${window.location.origin}/${locale}/auth/google/callback`,
      response_type: 'code',
      scope: 'openid email profile',
      prompt: 'select_account',
    });
    window.location.href = `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
  };

  return (
    <>
      <AuthShell tab="signup">
        <form onSubmit={handleSubmit(onSubmit, onInvalid)} noValidate className="flex flex-col gap-4">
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
                onChange: (event) => setSignupField('userId', event.target.value),
              })}
              trailing={
                // 중복 확인 API 가 아직 없어서 다른 미구현 버튼처럼 "준비 중" 토스트만 띄운다.
                <button
                  type="button"
                  onClick={() => showToast(tLogin('soonToast'))}
                  className={clsx(
                    // 가입 버튼(Button primary)과 같은 색 — 캔디 핑크 배경 + 다크 슬레이트 글자. 건너뛰기와 같은 모서리·글자 크기다.
                    'touch-target ui-transition hover-fade h-[48px] shrink-0 rounded-[14px] bg-glow-primary px-[18px] text-[13.5px] font-bold text-glow-ink',
                    FOCUS_RING,
                  )}
                >
                  {t('checkDuplicate')}
                </button>
              }
            />
            <EmailVerifyField ref={emailFieldRef} required={emailRequired} />
            <Input
              label={t('fields.password.label')}
              autoComplete="new-password"
              placeholder={t('fields.password.placeholder')}
              reveal
              revealShowLabel={tCommon('passwordShow')}
              revealHideLabel={tCommon('passwordHide')}
              error={message(errors.password?.message)}
              {...register('password', {
                onChange: (event) => setSignupField('password', event.target.value),
              })}
            />
            {/*
              비밀번호 확인. 다르면 빨간 글씨, 같아지면 초록 글씨로 아래에 알려 준다.
              표시만 하고 폼 값·스키마에는 묶지 않아서 제출 값과 검증은 이전과 같다.
            */}
            <Input
              label={t('fields.passwordConfirm.label')}
              autoComplete="new-password"
              placeholder={t('fields.passwordConfirm.placeholder')}
              reveal
              revealShowLabel={tCommon('passwordShow')}
              revealHideLabel={tCommon('passwordHide')}
              value={passwordConfirm}
              onChange={(event) => setPasswordConfirm(event.target.value)}
              error={confirmState === 'mismatch' ? t('fields.passwordConfirm.mismatch') : undefined}
              success={confirmState === 'match' ? t('fields.passwordConfirm.match') : undefined}
            />

            {/*
              국가·나이대는 커스텀 드롭다운이라 Controller 로 폼에 잇는다.
              값 계약(필드 이름·값·zod 오류 키)과 스토어 동기화는 register 를 쓰던 때와 같다.
            */}
            <div className="grid grid-cols-2 gap-2">
              <Controller
                name="countryCode"
                control={control}
                render={({ field }) => (
                  <Select
                    ref={field.ref}
                    name={field.name}
                    label={t('fields.country.label')}
                    value={field.value}
                    onBlur={field.onBlur}
                    onChange={(next) => {
                      field.onChange(next);
                      setSignupField('countryCode', next);
                    }}
                    options={COUNTRY_CODES.map((code) => ({
                      value: code,
                      label: t(`countries.${code}`),
                    }))}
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
                    label={t('fields.ageRange.label')}
                    placeholder={t('fields.ageRange.placeholder')}
                    value={field.value}
                    onBlur={field.onBlur}
                    onChange={(next) => {
                      field.onChange(next);
                      setSignupField('ageBand', next);
                    }}
                    options={AGE_BAND_CODES.map((code) => ({
                      value: code,
                      label: t(`ageRanges.${code}`),
                    }))}
                    error={message(errors.ageBand?.message)}
                  />
                )}
              />
            </div>
          </section>

          {/* 필수 칸(아이디~나이대)과 선택 칸(피부타입·알레르기)을 옅은 선으로 나눈다. */}
          <div className="flex flex-col gap-1.5">
            <span className="h-px w-full bg-glow-outline/30" aria-hidden="true" />
            <p className="text-[12.5px] font-medium leading-[18px] text-glow-inkMuted">{t('requiredNote')}</p>
          </div>

          {/* 온보딩 진입. 기본 상태에서 아래 입력란은 보이지 않는다. */}
          <section className="flex flex-col">
            <div className="flex items-stretch gap-2">
              <button
                type="button"
                onClick={expanded ? closeOnboarding : openOnboarding}
                aria-expanded={expanded}
                aria-controls={ONBOARDING_ID}
                className={clsx(
                  'touch-target ui-transition hover-fade flex flex-1 items-center gap-2.5 rounded-[14px] border-[1.5px] border-glow-outlineTint bg-glow-surface px-3 py-2.5 text-left',
                  FOCUS_RING,
                  writeDim && 'dimmed',
                )}
              >
                <span className="flex h-[32px] w-[32px] shrink-0 items-center justify-center rounded-full border border-glow-ink bg-glow-accent">
                  <IconSparkles size={18} stroke={2} className="text-glow-ink" aria-hidden="true" />
                </span>
                <span className="flex-1 text-[15px] font-bold leading-tight text-glow-ink">
                  {t('onboarding.open')}
                </span>
                <IconChevronDown
                  size={20}
                  stroke={2}
                  aria-hidden="true"
                  className={clsx(
                    'shrink-0 text-glow-ink transition-transform duration-200 ease-out',
                    expanded && 'rotate-180',
                  )}
                />
              </button>

              <button
                type="button"
                onClick={skipOnboarding}
                aria-pressed={onboardingMode === 'SKIPPED'}
                className={clsx(
                  'touch-target ui-transition hover-fade shrink-0 rounded-[14px] border-[1.5px] px-[18px] text-[13.5px] font-bold',
                  FOCUS_RING,
                  onboardingMode === 'SKIPPED'
                    ? 'border-glow-ink bg-glow-accent text-glow-ink'
                    : 'border-glow-outline bg-white text-glow-ink',
                  skipDim && 'dimmed',
                )}
              >
                {t('onboarding.skip')}
              </button>
            </div>

            <Collapse open={expanded} id={ONBOARDING_ID}>
              <OnboardingFields />
            </Collapse>
          </section>

          <LanguageSwitcher label={tCommon('languageLabel')} />

          <Button type="submit" variant="primary" size="cta" fullWidth>
            {t('cta')}
          </Button>
          <p role="alert" className="mt-2 min-h-[19px] text-center text-[13px] font-bold leading-[19px] text-glow-danger">
            {emailRequired && !isEmailVerified ? t('emailVerify.required') : null}
          </p>

          <div className="flex items-center gap-3" aria-hidden="true">
            <span className="h-px flex-1 bg-glow-outline" />
            <span className="text-[13px] font-medium text-glow-inkMuted">{tLogin('dividerOr')}</span>
            <span className="h-px flex-1 bg-glow-outline" />
          </div>

          <Button variant="outline" fullWidth onClick={onGoogle}>
            <IconBrandGoogle size={20} stroke={1.8} aria-hidden="true" className="shrink-0 text-glow-ink" />
            {tLogin('social.google')}
          </Button>

          <p className="text-[13px] font-medium leading-relaxed text-glow-inkMuted">{t('notice')}</p>
        </form>
      </AuthShell>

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
