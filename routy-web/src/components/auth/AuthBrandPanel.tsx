'use client';

import { IconCheck } from '@tabler/icons-react';
import { useTranslations } from 'next-intl';
import PhotoSlot from '@/components/ui/PhotoSlot';
import RoutyMark from './RoutyMark';

/**
 * 로그인과 회원가입이 공유하는 좌측 브랜드 패널.
 * 사진은 패널의 정중앙, 브랜드 블록은 좌측 상단에 고정한다.
 */
export default function AuthBrandPanel() {
  const t = useTranslations('common');
  const headline = t.raw('brand.headline') as string[];
  const subcopy = t.raw('brand.subcopy') as string[];

  return (
    <aside className="relative flex w-full flex-col justify-center bg-pink-50 px-[36px] py-[44px]">
      {/*
        세로 여유가 있을 때만 상단에 고정한다. 그래야 아래 사진이 패널 정중앙에 온다.
        창이 낮으면 일반 흐름으로 돌아가 사진과 겹치지 않는다.
      */}
      <div className="mb-9 w-full max-w-[560px] lg:[@media(min-height:800px)]:absolute lg:[@media(min-height:800px)]:inset-x-[36px] lg:[@media(min-height:800px)]:top-[44px] lg:[@media(min-height:800px)]:mb-0">
        {/* 로고와 워드마크는 한 줄에 나란히 */}
        <div className="flex items-center gap-3.5">
          <RoutyMark />
          <p className="font-wordmark text-[50px] font-bold leading-none tracking-[-0.5px] text-brandBlack">
            {t('wordmark')}
          </p>
        </div>

        <h2 className="mt-7 text-[26px] font-bold leading-[1.55] text-ink-900">
          {headline.map((line) => (
            <span key={line} className="block">
              {line}
            </span>
          ))}
        </h2>

        <p className="mt-3 text-[15px] leading-[1.6] text-pink-700">
          {subcopy.map((line) => (
            <span key={line} className="block">
              {line}
            </span>
          ))}
        </p>
      </div>

      {/* 실제 매장·제품 사진이 들어올 자리. 임의 일러스트로 채우지 않는다. */}
      <div className="relative mx-auto w-full max-w-[560px]">
        <PhotoSlot
          hint={t('brand.photoHint')}
          aspect={false}
          className="h-[300px] max-sm:aspect-video max-sm:h-auto"
        />

        <div className="absolute bottom-4 right-4 flex items-center gap-2.5 rounded-[14px] bg-white px-4 py-2.5 shadow-soft max-sm:hidden">
          <span className="flex h-[28px] w-[28px] shrink-0 items-center justify-center rounded-full bg-green-50">
            <IconCheck size={16} stroke={2.4} className="text-green-600" aria-hidden="true" />
          </span>
          <span className="flex flex-col leading-tight">
            <span className="text-[13px] font-bold text-brandBlack">{t('brand.badge.title')}</span>
            <span className="text-[12px] text-ink-700">{t('brand.badge.caption')}</span>
          </span>
        </div>
      </div>
    </aside>
  );
}
