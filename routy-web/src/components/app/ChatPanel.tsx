'use client';

import { useState } from 'react';
import { IconBookmark, IconMap2, IconSend } from '@tabler/icons-react';
import { useTranslations } from 'next-intl';

/**
 * 우측 챗봇 패널. 메인 화면과 후기 화면이 같은 것을 쓴다.
 *
 * 대화 영역은 지금 비어 있다. 나중에 메시지가 쌓이면 이 영역만 스크롤되도록
 * flex-1 + overflow-y-auto 로 잡아 두고, 입력창은 아래에 고정한다.
 */
export default function ChatPanel() {
  const t = useTranslations('app.chat');

  // 입력은 실제로 타이핑되어야 한다. 전송은 1단계라 아직 아무 일도 하지 않는다.
  const [draft, setDraft] = useState('');

  return (
    <section
      aria-label={t('title')}
      className="relative flex min-h-0 flex-1 flex-col bg-pink-50/40"
    >
      {/* 대화가 쌓일 자리. 지금은 안내 문구만 둔다. */}
      <div className="flex min-h-0 flex-1 items-center justify-center overflow-y-auto p-6">
        <p className="max-w-[320px] text-center text-[14px] leading-relaxed text-ink-500">
          {t('empty')}
        </p>
      </div>

      {/* 우측 하단 플로팅 버튼 2개 (세로) */}
      <div className="pointer-events-none absolute bottom-[96px] right-4 flex flex-col gap-2">
        {[
          { key: 'savedMap', label: t('savedMap'), Icon: IconBookmark },
          { key: 'map', label: t('map'), Icon: IconMap2 },
        ].map(({ key, label, Icon }) => (
          <button
            key={key}
            type="button"
            className="pointer-events-auto ui-transition flex items-center gap-2 rounded-full border border-line bg-white px-3.5 py-2 text-[13px] font-bold text-ink-700 shadow-soft hover:bg-pink-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-400 focus-visible:ring-offset-2"
          >
            <Icon size={17} stroke={1.8} aria-hidden="true" className="shrink-0 text-pink-600" />
            {label}
          </button>
        ))}
      </div>

      {/* 하단 고정 입력줄 */}
      <div className="shrink-0 border-t border-lineSoft bg-white p-4">
        <form
          className="flex items-center gap-2"
          onSubmit={(event) => {
            // 1단계라 전송하지 않는다. 새로고침만 막는다.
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
            className="touch-target ui-transition h-[48px] w-full rounded-full border border-line bg-white px-5 text-[15px] text-ink-900 placeholder:text-ink-400 hover:border-pink-400 focus:border-pink-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-400 focus-visible:ring-offset-2"
          />
          <button
            type="submit"
            aria-label={t('send')}
            className="ui-transition flex h-[48px] w-[48px] shrink-0 items-center justify-center rounded-full bg-pink-600 text-white hover:bg-pink-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-400 focus-visible:ring-offset-2"
          >
            <IconSend size={20} stroke={1.8} aria-hidden="true" />
          </button>
        </form>
      </div>
    </section>
  );
}
