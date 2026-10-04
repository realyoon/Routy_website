'use client';

import { IconArrowRight, IconBuildingStore, IconFlask, IconLanguage } from '@tabler/icons-react';
import { useTranslations } from 'next-intl';
import { GLOW_TAP } from '@/components/app/ui/appStyles';
import { Link } from '@/i18n/navigation';

const TRUST_ICONS = [IconBuildingStore, IconFlask, IconLanguage];

/**
 * 시작 화면 1 — 히어로. 사진은 쓰지 않는다.
 * 콘텐츠 전체를 세로 가운데에 두고, 화면이 낮으면 이 화면 안에서만 스크롤된다.
 * 핑크 배경 위 글자는 흰색이 아니라 ink 다.
 */
export default function HeroPanel({ onShowIntro }: { onShowIntro: () => void }) {
  const t = useTranslations('start');
  const trust = t.raw('hero.trust') as string[];

  return (
    <section className="flex h-full snap-start snap-always flex-col overflow-y-auto bg-white px-6 py-8">
      <div className="my-auto flex flex-col items-center text-center">
        <p className="inline-flex items-center gap-1.5 rounded-full border border-glow-outlineTint bg-glow-surface px-3 py-[7px] text-[11px] font-extrabold leading-none tracking-[0.4px] text-glow-ink">
          <span aria-hidden="true">✨</span>
          {t('badge')}
        </p>

        <h1 className="mt-6 flex flex-col gap-2">
          <span className="text-[15px] font-bold leading-snug text-glow-inkMuted">
            {t('hero.eyebrow')}
          </span>
          <span className="text-[34px] font-extrabold leading-[1.25] tracking-[-0.8px] text-glow-ink">
            <span className="text-glow-primary underline decoration-glow-primary/60 decoration-wavy decoration-2 underline-offset-[7px]">
              {t('hero.highlight')}
            </span>
            {t('hero.rest')}
            <span aria-hidden="true"> 🌼</span>
          </span>
        </h1>

        <p className="mt-4 max-w-[340px] text-[15px] font-medium leading-relaxed text-glow-inkMuted">
          {t('hero.subcopy')}
        </p>

        <div className="mt-8 flex w-full flex-col gap-2.5">
          <Link
            href="/login"
            className={`flex h-[56px] w-full items-center justify-center gap-2 rounded-[14px] bg-glow-primary px-4 text-[16px] font-extrabold leading-none text-glow-ink ${GLOW_TAP}`}
          >
            {t('hero.primaryCta')}
            <IconArrowRight size={20} stroke={2.4} aria-hidden="true" />
          </Link>
          <button
            type="button"
            onClick={onShowIntro}
            className={`flex h-[56px] w-full items-center justify-center rounded-[14px] border-[1.5px] border-glow-outline bg-white px-4 text-[16px] font-bold leading-none text-glow-ink ${GLOW_TAP}`}
          >
            {t('hero.secondaryCta')}
          </button>
        </div>

        <ul className="mt-6 flex flex-wrap justify-center gap-2">
          {trust.map((label, i) => {
            const Icon = TRUST_ICONS[i] ?? IconBuildingStore;
            return (
              <li
                key={label}
                className="inline-flex items-center gap-1 rounded-full border border-glow-outlineTint bg-glow-surface px-2.5 py-[6px] text-[12px] font-bold leading-none text-glow-inkMuted"
              >
                <Icon size={14} stroke={2} aria-hidden="true" className="text-glow-primary" />
                {label}
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
