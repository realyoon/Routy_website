'use client';

import { useId, useState } from 'react';
import { IconX } from '@tabler/icons-react';
import { useTranslations } from 'next-intl';
import Chip from '@/components/ui/Chip';
import Collapse from '@/components/ui/Collapse';
import Input from '@/components/ui/Input';
import SkinTypeCard from '@/components/ui/SkinTypeCard';
import { ALLERGEN_CODES, SKIN_TYPE_CODES } from '@/i18n/types';
import type { AuthErrorKey, SkinTypeCode } from '@/i18n/types';
import { checkCustomAvoided } from '@/lib/validation/auth';
import { selectSensitiveDim, selectSkinTypeCardDim, useSignupStore } from '@/stores/signupStore';

const OTHER_PANEL_ID = 'signup-allergy-other';

/**
 * 피부 타입 / 민감성 / 알레르기 성분.
 * 상태는 전부 signupStore 에 있고, dim 은 스토어 셀렉터로만 계산한다.
 * 자가진단 설문은 넣지 않는다. 선택지 4개와 건너뛰기만으로 끝난다.
 */
export default function OnboardingFields() {
  const t = useTranslations('auth.signup');
  const tError = useTranslations('auth.errors');

  const isSensitive = useSignupStore((s) => s.isSensitive);
  const presetAvoided = useSignupStore((s) => s.presetAvoided);
  const customAvoided = useSignupStore((s) => s.customAvoided);
  const toggleSensitive = useSignupStore((s) => s.toggleSensitive);
  const togglePreset = useSignupStore((s) => s.togglePreset);
  const addCustom = useSignupStore((s) => s.addCustom);
  const removeCustom = useSignupStore((s) => s.removeCustom);
  const sensitiveDim = useSignupStore(selectSensitiveDim);

  const [otherOpen, setOtherOpen] = useState(false);
  const [draft, setDraft] = useState('');
  const [draftError, setDraftError] = useState<AuthErrorKey | null>(null);
  const hintId = useId();

  const commitDraft = () => {
    const problem = checkCustomAvoided(customAvoided, draft);
    if (problem) {
      setDraftError(problem);
      return;
    }
    addCustom(draft);
    setDraft('');
    setDraftError(null);
  };

  return (
    <div className="flex flex-col gap-6 pt-5">
      <section className="flex flex-col gap-2">
        <div className="flex flex-col gap-0.5">
          <h3 className="text-[15px] font-bold text-glow-ink">{t('skinType.label')}</h3>
          <p className="text-[13.5px] font-medium leading-relaxed text-glow-inkMuted">{t('skinType.help')}</p>
        </div>

        <div className="grid grid-cols-2 gap-2">
          {SKIN_TYPE_CODES.map((code) => (
            <SkinTypeCardItem key={code} code={code} />
          ))}
        </div>
      </section>

      <section className="flex flex-wrap items-center gap-2">
        <Chip selected={isSensitive} dim={sensitiveDim} onClick={toggleSensitive}>
          {t('sensitive.chip')}
        </Chip>
        <span className="text-[13.5px] font-medium text-glow-inkMuted">{t('sensitive.desc')}</span>
      </section>

      <section className="flex flex-col gap-2">
        <div className="flex flex-col gap-0.5">
          <h3 className="text-[15px] font-bold text-glow-ink">{t('allergy.label')}</h3>
          <p className="text-[13.5px] font-medium leading-relaxed text-glow-inkMuted">{t('allergy.help')}</p>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {ALLERGEN_CODES.map((code) => (
            <Chip
              key={code}
              selected={presetAvoided.includes(code)}
              onClick={() => togglePreset(code)}
            >
              {t(`allergy.options.${code}`)}
            </Chip>
          ))}

          <Chip
            selected={otherOpen}
            onClick={() => setOtherOpen((prev) => !prev)}
            aria-expanded={otherOpen}
            aria-controls={OTHER_PANEL_ID}
          >
            {t('allergy.other')}
          </Chip>
        </div>

        {/* 직접 추가한 성분. 버튼 안에 버튼을 넣을 수 없어 칩 컴포넌트를 쓰지 않고 따로 짠다. */}
        {customAvoided.length > 0 ? (
          <ul className="flex flex-wrap gap-1.5 pt-0.5">
            {customAvoided.map((name) => (
              <li
                key={name}
                className="inline-flex h-[38px] items-center gap-1 rounded-full border-[1.5px] border-glow-primary bg-glow-surface pl-[18px] pr-2 text-[14px] font-bold leading-none text-glow-primary"
              >
                {name}
                <button
                  type="button"
                  onClick={() => removeCustom(name)}
                  aria-label={`${t('allergy.otherRemove')} ${name}`}
                  className="ui-transition hover-fade flex h-7 w-7 items-center justify-center rounded-full text-glow-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-glow-primary"
                >
                  <IconX size={15} stroke={2.2} aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        ) : null}

        <Collapse open={otherOpen} id={OTHER_PANEL_ID}>
          <div className="pt-2">
            <Input
              label={t('allergy.otherLabel')}
              placeholder={t('allergy.otherPlaceholder')}
              value={draft}
              aria-describedby={hintId}
              error={draftError ? tError(draftError) : undefined}
              onChange={(event) => {
                setDraft(event.target.value);
                if (draftError) setDraftError(null);
              }}
              onKeyDown={(event) => {
                if (event.key !== 'Enter') return;
                // 엔터는 폼 제출이 아니라 칩 추가로 받는다.
                event.preventDefault();
                commitDraft();
              }}
            />
            <p id={hintId} className="-mt-0.5 text-[13px] font-medium leading-relaxed text-glow-inkMuted">
              {t('allergy.otherEnterHint')} · {t('allergy.otherHelp')}
            </p>
          </div>
        </Collapse>
      </section>
    </div>
  );
}

/** 카드마다 자기 dim 만 구독하도록 분리한다. */
function SkinTypeCardItem({ code }: { code: SkinTypeCode }) {
  const t = useTranslations('auth.signup.skinType.options');
  const selected = useSignupStore((s) => s.skinType === code);
  const dim = useSignupStore(selectSkinTypeCardDim(code));
  const selectSkinType = useSignupStore((s) => s.selectSkinType);

  return (
    <SkinTypeCard
      title={t(`${code}.title`)}
      description={t(`${code}.desc`)}
      selected={selected}
      dim={dim}
      onClick={() => selectSkinType(code)}
    />
  );
}
