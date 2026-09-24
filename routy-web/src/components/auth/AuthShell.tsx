'use client';

import { motion } from 'framer-motion';
import type { ReactNode } from 'react';
import AuthBrandPanel from './AuthBrandPanel';

/** 진입 시 12px 위로 올라오며 페이드 인. 모션은 150~250ms, ease-out. */
const rise = {
  initial: { opacity: 0, y: 12 },
  animate: { opacity: 1, y: 0 },
};

/**
 * 두 화면이 공유하는 2단 레이아웃.
 * 화면 폭을 그대로 반씩 쓰고, 양쪽 모두 세로 가운데 정렬이라 두 단의 내용이 같은 선에서 만난다.
 * 1024px 이상에서만 2단이고 그 아래에서는 브랜드 패널이 위로 접힌다.
 */
export default function AuthShell({ children }: { children: ReactNode }) {
  return (
    <main className="min-h-screen bg-white">
      <div className="grid min-h-screen grid-cols-1 lg:grid-cols-2">
        <motion.div
          {...rise}
          transition={{ duration: 0.24, ease: 'easeOut' }}
          className="flex bg-pink-50"
        >
          <AuthBrandPanel />
        </motion.div>

        <motion.div
          {...rise}
          transition={{ duration: 0.24, ease: 'easeOut', delay: 0.06 }}
          className="flex items-center justify-center bg-white px-[36px] py-[40px]"
        >
          <div className="w-full max-w-[600px]">{children}</div>
        </motion.div>
      </div>
    </main>
  );
}
