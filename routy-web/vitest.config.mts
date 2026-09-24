import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: {
    // tsconfig 의 "@/*" 와 같은 별칭. 플러그인을 더 깔지 않으려고 직접 적는다.
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  test: {
    // 스토어와 zod 스키마만 검사하므로 DOM 이 필요 없다.
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
});
