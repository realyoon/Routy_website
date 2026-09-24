'use client';

import { IconChevronDown, IconSparkles } from '@tabler/icons-react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { useLocale, useTranslations } from 'next-intl';
import clsx from 'clsx';
import AuthShell from '@/components/auth/AuthShell';
import AuthTabs from '@/components/auth/AuthTabs';
import OnboardingFields from '@/components/auth/OnboardingFields';
import Button from '@/components/ui/Button';
import Collapse from '@/components/ui/Collapse';
import Input from '@/components/ui/Input';
import LanguageSwitcher from '@/components/ui/LanguageSwitcher';
import Select from '@/components/ui/Select';
import { useRouter } from '@/i18n/navigation';
import { AGE_BAND_CODES, COUNTRY_CODES } from '@/i18n/types';
import type { AuthErrorKey } from '@/i18n/types';
import { signupSchema } from '@/lib/validation/auth';
import type { SignupFormValues } from '@/lib/validation/auth';
import { useAuthFormStore } from '@/stores/authFormStore';
import {
  selectIsExpanded,
  selectSkipDim,
  selectWriteDim,
  useSignupStore,
} from '@/stores/signupStore';

const ONBOARDING_ID = 'signup-onboarding';
const DRAFT_KEY = 'routy.draftSignup';

const FOCUS_RING =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-400 focus-visible:ring-offset-2';

export default function SignupPage() {
  const router = useRouter();
  const locale = useLocale();
  const t = useTranslations('auth.signup');
  const tCommon = useTranslations('common');
  const tError = useTranslations('auth.errors');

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
    handleSubmit,
    formState: { errors },
  } = useForm<SignupFormValues>({
    resolver: zodResolver(signupSchema),
    mode: 'onSubmit',
    defaultValues: savedDraft,
  });

  const message = (key?: string) => (key ? tError(key as AuthErrorKey) : undefined);

  const onSubmit = (values: SignupFormValues) => {
    const draft = {
      locale,
      email: values.email,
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

    router.push('/welcome');
  };

  return (
    <AuthShell>
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex flex-col gap-4">
        <AuthTabs value="signup" />

        <header className="flex flex-col gap-1">
          <h1 className="text-[26px] font-bold leading-tight text-ink-900">{t('title')}</h1>
          <p className="text-[15px] leading-relaxed text-ink-700">{t('subtitle')}</p>
        </header>

        <section className="flex flex-col gap-[13px]">
          <Input
            label={t('fields.email.label')}
            type="email"
            autoComplete="email"
            placeholder={t('fields.email.placeholder')}
            error={message(errors.email?.message)}
            {...register('email', {
              onChange: (event) => setSignupField('email', event.target.value),
            })}
          />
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

          <div className="grid grid-cols-2 gap-2">
            <Select
              label={t('fields.country.label')}
              error={message(errors.countryCode?.message)}
              {...register('countryCode', {
                onChange: (event) => setSignupField('countryCode', event.target.value),
              })}
            >
              {COUNTRY_CODES.map((code) => (
                <option key={code} value={code}>
                  {t(`countries.${code}`)}
                </option>
              ))}
            </Select>

            <Select
              label={t('fields.ageRange.label')}
              error={message(errors.ageBand?.message)}
              {...register('ageBand', {
                onChange: (event) => setSignupField('ageBand', event.target.value),
              })}
            >
              <option value="">{t('fields.ageRange.placeholder')}</option>
              {AGE_BAND_CODES.map((code) => (
                <option key={code} value={code}>
                  {t(`ageRanges.${code}`)}
                </option>
              ))}
            </Select>
          </div>
        </section>

        {/* 온보딩 진입. 기본 상태에서 아래 입력란은 보이지 않는다. */}
        <section className="flex flex-col">
          <div className="flex items-stretch gap-2">
            <button
              type="button"
              onClick={expanded ? closeOnboarding : openOnboarding}
              aria-expanded={expanded}
              aria-controls={ONBOARDING_ID}
              className={clsx(
                'touch-target ui-transition flex flex-1 items-center gap-2.5 rounded-[12px] border border-pink-200 bg-pink-50 px-3 py-2.5 text-left',
                FOCUS_RING,
                writeDim && 'dimmed',
              )}
            >
              <span className="flex h-[32px] w-[32px] shrink-0 items-center justify-center rounded-full bg-[#F3D6DF]">
                <IconSparkles size={18} stroke={2} className="text-pink-600" aria-hidden="true" />
              </span>
              <span className="flex-1 text-[15px] font-bold leading-tight text-[#5B2436]">
                {t('onboarding.open')}
              </span>
              <IconChevronDown
                size={20}
                stroke={2}
                aria-hidden="true"
                className={clsx(
                  'shrink-0 text-[#5B2436] transition-transform duration-200 ease-out',
                  expanded && 'rotate-180',
                )}
              />
            </button>

            <button
              type="button"
              onClick={skipOnboarding}
              aria-pressed={onboardingMode === 'SKIPPED'}
              className={clsx(
                'touch-target ui-transition shrink-0 rounded-[14px] border px-[18px] text-[13.5px] font-bold',
                FOCUS_RING,
                onboardingMode === 'SKIPPED'
                  ? 'border-pink-600 bg-pink-600 text-white'
                  : 'border-line bg-white text-ink-700',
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

        <p className="text-[13px] leading-relaxed text-ink-700">{t('notice')}</p>
      </form>
    </AuthShell>
  );
}
