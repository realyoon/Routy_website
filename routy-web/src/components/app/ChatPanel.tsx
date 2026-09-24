'use client';

import { useState } from 'react';
import { IconBookmark, IconMap2, IconSend } from '@tabler/icons-react';
import { useTranslations } from 'next-intl';
import { APP_FOCUS, APP_TAP } from './ui/appStyles';

/**
 * 우측 챗봇 패널. 메인 화면과 후기 화면이 같은 것을 쓴다.
 *
 * 대화 영역은 지금 비어 있다. 나중에 메시지가 쌓이면 이 영역만 스크롤되도록
 * flex-1 + overflow-y-auto 로 잡아 두고, 입력창은 아래에 고정한다.
 */
export default function ChatPanel() {
  const t = useTranslations('app.chat');

  // 입력은 실제로 타이핑되어야 한다. 전송은 아직 아무 일도 하지 않는다.
  const [draft, setDraft] = useState('');

  return (
    <section aria-label={t('title')} className="relative flex min-h-0 flex-1 flex-col bg-white">
      {/* 대화가 쌓일 자리. 지금은 눈에 띄지 않는 안내 문구만 둔다. */}
      <div className="flex min-h-0 flex-1 items-center justify-center overflow-y-auto p-8">
        <p className="max-w-[320px] text-center text-[14px] leading-[1.6] text-ghost">
          {t('empty')}
        </p>
      </div>

      {/* 우측 하단 플로팅 버튼 2개 (세로) */}
      <div className="pointer-events-none absolute bottom-[90px] right-5 flex flex-col gap-2">
        {[
          { key: 'savedMap', label: t('savedMap'), Icon: IconBookmark },
          { key: 'map', label: t('map'), Icon: IconMap2 },
        ].map(({ key, label, Icon }) => (
          <button
            key={key}
            type="button"
            className={`pointer-events-auto flex w-[150px] items-center gap-1.5 rounded-full border border-edge bg-white px-3.5 py-[9px] text-[13px] font-bold text-ink-500 ${APP_TAP}`}
          >
            <Icon size={16} stroke={1.9} aria-hidden="true" className="shrink-0 text-brand" />
            <span className="flex-1 text-center">{label}</span>
          </button>
        ))}
      </div>

      {/* 하단 고정 입력줄 */}
      <div className="shrink-0 border-t border-edge p-4">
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
            className={`h-[44px] w-full rounded-full border border-edge bg-mist px-5 text-[14.5px] text-ink-900 placeholder:text-ghost ${APP_FOCUS}`}
          />
          <button
            type="submit"
            aria-label={t('send')}
            className={`flex h-[44px] w-[44px] shrink-0 items-center justify-center rounded-full bg-brand text-white ${APP_TAP}`}
          >
            <IconSend size={18} stroke={1.9} aria-hidden="true" />
          </button>
        </form>
      </div>
    </section>
  );
}
