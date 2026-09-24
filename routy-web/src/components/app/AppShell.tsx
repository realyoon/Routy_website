'use client';

import { useEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import { usePathname } from '@/i18n/navigation';
import AppHeader from './AppHeader';
import ChatPanel from './ChatPanel';

/**
 * 메인 화면과 후기 화면이 공유하는 껍데기. 화면 전체를 채운다.
 * 좌측 40% / 우측 60%로 나누고, 1024px 이하에서는 위아래로 쌓인다.
 * 좌측 패널만 화면마다 다르므로 children 으로 받는다.
 */
export default function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const panelRef = useRef<HTMLDivElement>(null);

  /*
   * 탭을 바꾸면 좌측 패널을 맨 위로 되돌린다.
   * 두 화면이 같은 자리에서 같은 모양의 스크롤 컨테이너를 그리기 때문에
   * React 가 DOM 을 재사용하면서 스크롤 위치가 남을 수 있다.
   */
  useEffect(() => {
    panelRef.current?.scrollTo({ top: 0 });
  }, [pathname]);

  return (
    <div className="flex h-screen flex-col bg-white">
      <AppHeader />

      <div className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-[40%_60%]">
        <div
          ref={panelRef}
          className="flex min-h-0 flex-col overflow-y-auto bg-blush-50 lg:border-r lg:border-edge"
        >
          {children}
        </div>

        {/* 좁은 화면에서는 대화 영역이 너무 납작해지지 않게 최소 높이를 준다. */}
        <div className="flex min-h-[420px] flex-col border-t border-edge lg:min-h-0 lg:border-t-0">
          <ChatPanel />
        </div>
      </div>
    </div>
  );
}
