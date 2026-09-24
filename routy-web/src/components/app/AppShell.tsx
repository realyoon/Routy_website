'use client';

import type { ReactNode } from 'react';
import AppHeader from './AppHeader';
import ChatPanel from './ChatPanel';

/**
 * 메인 화면과 후기 화면이 공유하는 껍데기.
 *
 * 프로토타입이 데스크톱 기준 800px 카드라서 화면 전체를 채우지 않고 가운데 카드로 둔다.
 * 카드 안에서 좌측 40% / 우측 60%로 나누고, 1024px 이하에서는 위아래로 쌓인다.
 * 좌측 패널만 화면마다 다르므로 children 으로 받는다.
 */
export default function AppShell({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen justify-center bg-mist p-4">
      <div className="flex h-[calc(100vh-32px)] max-h-[680px] w-full max-w-[800px] flex-col overflow-hidden rounded-[11px] border border-edge bg-white">
        <AppHeader />

        <div className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-[40%_60%]">
          <div className="flex min-h-0 flex-col overflow-y-auto bg-blush-50 lg:border-r lg:border-edge">
            {children}
          </div>

          <div className="flex min-h-0 flex-col border-t border-edge lg:border-t-0">
            <ChatPanel />
          </div>
        </div>
      </div>
    </div>
  );
}
