'use client';

import type { ReactNode } from 'react';
import AppHeader from './AppHeader';
import ChatPanel from './ChatPanel';

/**
 * 메인 화면과 후기 화면이 공유하는 2컬럼 껍데기.
 * 데스크톱은 좌측 40% / 우측 60%, 1024px 이하에서는 위아래로 쌓인다.
 * 좌측 패널만 화면마다 다르므로 children 으로 받는다.
 */
export default function AppShell({ children }: { children: ReactNode }) {
  return (
    <div className="flex h-screen flex-col bg-white">
      <AppHeader />

      <div className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-[40%_60%]">
        <div className="flex min-h-0 flex-col overflow-y-auto border-lineSoft max-lg:border-b lg:border-r">
          {children}
        </div>

        {/* 좁은 화면에서는 대화 영역이 너무 납작해지지 않게 최소 높이를 준다. */}
        <div className="flex min-h-[420px] flex-col lg:min-h-0">
          <ChatPanel />
        </div>
      </div>
    </div>
  );
}
