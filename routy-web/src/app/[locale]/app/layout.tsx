import type { ReactNode } from 'react';

/**
 * 앱 화면(/app 아래 전부)에 차분한 색 테마(.app-theme, globals.css)를 입힌다.
 * display: contents 라 상자를 만들지 않아서 화면 배치는 그대로다.
 */
export default function AppLayout({ children }: { children: ReactNode }) {
  return <div className="app-theme contents">{children}</div>;
}
