'use client';

import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { useTranslations } from 'next-intl';
import RoutyMark from '@/components/auth/RoutyMark';
import { Link } from '@/i18n/navigation';
import { ALLERGEN_CODES, SKIN_TYPE_CODES } from '@/i18n/types';
import type { AllergenCode, SkinTypeCode } from '@/i18n/types';

const DRAFT_KEY = 'routy.draftSignup';

interface SignupDraft {
  userId?: string;
  onboardingMode?: string;
  skinType?: SkinTypeCode | null;
  isSensitive?: boolean;
  presetAvoided?: AllergenCode[];
  customAvoided?: string[];
}

/** sessionStorage 에 담긴 값만 신뢰한다. 모양이 어긋나면 빈 상태로 취급한다. */
function readDraft(): SignupDraft | null {
  try {
    const raw = window.sessionStorage.getItem(DRAFT_KEY);
    if (!raw) return null;

    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;

    const draft = parsed as SignupDraft;
    const skinType =
      draft.skinType && SKIN_TYPE_CODES.includes(draft.skinType) ? draft.skinType : null;

    return {
      userId: typeof draft.userId === 'string' ? draft.userId : '',
      onboardingMode: typeof draft.onboardingMode === 'string' ? draft.onboardingMode : 'IDLE',
      skinType,
      isSensitive: draft.isSensitive === true,
      presetAvoided: Array.isArray(draft.presetAvoided)
        ? draft.presetAvoided.filter((code): code is AllergenCode => ALLERGEN_CODES.includes(code))
        : [],
      customAvoided: Array.isArray(draft.customAvoided)
        ? draft.customAvoided.filter((name): name is string => typeof name === 'string')
        : [],
    };
  } catch {
    return null;
  }
}

/** 제출 값 확인용 임시 화면. 나중에 홈 피드로 갈아 끼운다. */
export default function WelcomePage() {
  const t = useTranslations('welcome');
  const tSignup = useTranslations('auth.signup');
  const tCommon = useTranslations('common');

  // sessionStorage 는 서버에 없으므로 마운트 후에 읽는다.
  const [draft, setDraft] = useState<SignupDraft | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    setDraft(readDraft());
    setLoaded(true);
  }, []);

  const skipped = draft?.onboardingMode === 'SKIPPED';
  const hasProfile =
    !skipped &&
    Boolean(
      draft?.skinType ||
        draft?.isSensitive ||
        draft?.presetAvoided?.length ||
        draft?.customAvoided?.length,
    );

  return (
    <main className="flex min-h-screen flex-col items-center bg-pink-50 px-6 py-10">
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.24, ease: 'easeOut' }}
        className="flex w-full max-w-[560px] flex-col"
      >
        <p className="mb-6 rounded-[10px] border border-pink-200 bg-white px-3 py-2 text-[13px] font-bold text-pink-700">
          {t('temporaryNotice')}
        </p>

        <div className="flex items-center gap-3.5">
          <RoutyMark size={64} />
          <p className="font-wordmark text-[40px] font-bold leading-none tracking-[-0.5px] text-brandBlack">
            {tCommon('wordmark')}
          </p>
        </div>

        <h1 className="mt-7 text-[26px] font-bold leading-tight text-ink-900">{t('title')}</h1>

        {!loaded ? null : draft ? (
          <>
            <p className="mt-3 text-[15px] leading-relaxed text-ink-700">{t('body')}</p>

            <dl className="mt-7 flex flex-col gap-5 rounded-[14px] bg-white p-5 shadow-soft">
              <div className="flex flex-col gap-1">
                <dt className="text-[13px] font-bold text-ink-700">{t('userIdLabel')}</dt>
                <dd className="text-[15px] text-ink-900">{draft.userId || t('noneSelected')}</dd>
              </div>

              <div className="flex flex-col gap-2">
                <dt className="text-[13px] font-bold text-ink-700">{t('profileLabel')}</dt>
                <dd>
                  {skipped ? (
                    <p className="text-[14px] leading-relaxed text-ink-700">{t('skippedNotice')}</p>
                  ) : hasProfile ? (
                    <div className="flex flex-col gap-3">
                      <ProfileRow label={t('skinTypeLabel')}>
                        {draft.skinType ? (
                          <ReadOnlyChip>
                            {tSignup(`skinType.options.${draft.skinType}.title`)}
                          </ReadOnlyChip>
                        ) : (
                          <Muted>{t('noneSelected')}</Muted>
                        )}
                      </ProfileRow>

                      <ProfileRow label={t('sensitiveLabel')}>
                        {draft.isSensitive ? (
                          <ReadOnlyChip>{tSignup('sensitive.chip')}</ReadOnlyChip>
                        ) : (
                          <Muted>{t('noneSelected')}</Muted>
                        )}
                      </ProfileRow>

                      <ProfileRow label={t('allergyLabel')}>
                        {draft.presetAvoided?.length || draft.customAvoided?.length ? (
                          <>
                            {draft.presetAvoided?.map((code) => (
                              <ReadOnlyChip key={code}>
                                {tSignup(`allergy.options.${code}`)}
                              </ReadOnlyChip>
                            ))}
                            {draft.customAvoided?.map((name) => (
                              <ReadOnlyChip key={name}>{name}</ReadOnlyChip>
                            ))}
                          </>
                        ) : (
                          <Muted>{t('noneSelected')}</Muted>
                        )}
                      </ProfileRow>
                    </div>
                  ) : (
                    <p className="text-[14px] leading-relaxed text-ink-700">{t('skippedNotice')}</p>
                  )}
                </dd>
              </div>
            </dl>

            <Link
              href="/login"
              className="ui-transition mt-7 inline-flex h-[48px] w-fit items-center justify-center rounded-[11px] border border-line bg-white px-5 text-[15px] font-bold text-ink-900 hover:bg-pink-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-400 focus-visible:ring-offset-2"
            >
              {t('back')}
            </Link>
          </>
        ) : (
          <>
            <p className="mt-3 text-[15px] font-bold text-ink-900">{t('emptyTitle')}</p>
            <p className="mt-2 text-[15px] leading-relaxed text-ink-700">{t('emptyBody')}</p>

            <Link
              href="/signup"
              className="ui-transition mt-7 inline-flex h-[48px] w-fit items-center justify-center rounded-[11px] bg-pink-600 px-5 text-[15px] font-bold text-white hover:bg-pink-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-400 focus-visible:ring-offset-2"
            >
              {t('toSignup')}
            </Link>
          </>
        )}
      </motion.div>
    </main>
  );
}

function ProfileRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-[13px] text-ink-700">{label}</span>
      <div className="flex flex-wrap gap-1.5">{children}</div>
    </div>
  );
}

function ReadOnlyChip({ children }: { children: React.ReactNode }) {
  return (
    <span className="inline-flex h-[34px] items-center rounded-full bg-pink-100 px-4 text-[14px] font-bold leading-none text-pink-600">
      {children}
    </span>
  );
}

function Muted({ children }: { children: React.ReactNode }) {
  return <span className="text-[14px] text-ink-700">{children}</span>;
}
