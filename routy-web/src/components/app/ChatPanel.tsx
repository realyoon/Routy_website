'use client';

import { useState } from 'react';
import { IconSend } from '@tabler/icons-react';
import { useTranslations } from 'next-intl';
import clsx from 'clsx';
import { Link } from '@/i18n/navigation';
import { APP_FOCUS, APP_TAP, GLOW_TAP } from './ui/appStyles';

/** brand 는 후기 화면이 쓰는 기존 색, glow 는 /app 메인 화면의 Glow Route 색. */
export type ChatPanelPalette = 'brand' | 'glow';

const STYLE: Record<
  ChatPanelPalette,
  { empty: string; floating: string; bar: string; input: string; send: string }
> = {
  brand: {
    empty: 'text-ghost',
    floating: `rounded-full border border-edge bg-white text-ink-500 ${APP_TAP}`,
    bar: 'border-edge',
    input: `h-[44px] rounded-full border border-edge bg-mist px-5 text-ink-900 placeholder:text-ghost ${APP_FOCUS}`,
    send: `h-[44px] w-[44px] rounded-full bg-brand text-white ${APP_TAP}`,
  },
  glow: {
    empty: 'font-medium text-glow-inkMuted',
    floating: `rounded-[14px] border-[1.5px] border-glow-outline bg-white text-glow-ink ${GLOW_TAP}`,
    bar: 'border-glow-outline',
    // 포커스는 흐릿한 번짐 없이 흰 배경 + 2px 캔디 핑크 테두리.
    input:
      'ui-transition h-[48px] rounded-[14px] border-[1.5px] border-glow-outline bg-glow-surface px-4 font-medium text-glow-ink placeholder:text-glow-ink/45 focus:border-2 focus:border-glow-primary focus:bg-white focus:outline-none',
    send: `h-[48px] w-[48px] rounded-[14px] bg-glow-primary text-glow-ink ${GLOW_TAP}`,
  },
};

/**
 * 챗봇 패널. 후기 화면(AppShell)과 메인 화면(ChatRankingPager)이 같은 것을 쓰고,
 * palette 로 색만 갈라 쓴다. 기본값은 후기 화면의 기존 색이다.
 *
 * 대화 영역은 지금 비어 있다. 나중에 메시지가 쌓이면 이 영역만 스크롤되도록
 * flex-1 + overflow-y-auto 로 잡아 두고, 입력창은 아래에 고정한다.
 */
export default function ChatPanel({ palette = 'brand' }: { palette?: ChatPanelPalette }) {
  const t = useTranslations('app.chat');
  const style = STYLE[palette];

  // 입력은 실제로 타이핑되어야 한다. 전송은 아직 아무 일도 하지 않는다.
  const [draft, setDraft] = useState('');

  return (
    <section aria-label={t('title')} className="relative flex min-h-0 flex-1 flex-col bg-white">
      {/* 대화가 쌓일 자리. 지금은 눈에 띄지 않는 안내 문구만 둔다. */}
      <div className="flex min-h-0 flex-1 items-center justify-center overflow-y-auto p-8">
        <p className={clsx('max-w-[320px] text-center text-[14px] leading-[1.6]', style.empty)}>
          {t('empty')}
        </p>
      </div>

      {/* 우측 하단 플로팅 버튼 2개 (세로) */}
      <div className="pointer-events-none absolute bottom-[90px] right-5 flex flex-col gap-2">
        {[
          { key: 'savedMap', label: t('savedMap') },
          { key: 'map', label: t('map') },
        ].map(({ key, label }) => {
          const className = clsx(
            'pointer-events-auto flex w-[150px] items-center gap-1.5 px-3.5 py-[9px] text-[13px] font-bold',
            style.floating,
          );
          // '지도'는 쇼핑 루트 지도 화면으로 간다. '저장한 지도'는 루트 저장(로그인 필요)이 붙으면 연결한다
          return key === 'map' ? (
            <Link key={key} href="/app/map" className={className}>
              <span className="flex-1 text-center">{label}</span>
            </Link>
          ) : (
            <button key={key} type="button" className={className}>
              <span className="flex-1 text-center">{label}</span>
            </button>
          );
        })}
      </div>

      {/* 하단 고정 입력줄 */}
      <div className={clsx('shrink-0 border-t p-4', style.bar)}>
        <form
          className="mx-auto flex w-full max-w-[720px] items-center gap-2"
          onSubmit={(event) => {
            // 아직 전송하지 않는다. 새로고침만 막는다.
            event.preventDefault();
          }}
        >
          <label htmlFor="chat-input" className="sr-only">
            {t('inputLabel')}
          </label>
          <input
            id="chat-input"
            type="text"
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            placeholder={t('inputPlaceholder')}
            className={clsx('w-full text-[14.5px]', style.input)}
          />
          <button
            type="submit"
            aria-label={t('send')}
            className={clsx('flex shrink-0 items-center justify-center', style.send)}
          >
            <IconSend size={18} stroke={1.9} aria-hidden="true" />
          </button>
        </form>
      </div>
    </section>
  );
}
