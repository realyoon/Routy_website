import createMiddleware from 'next-intl/middleware';
import { routing } from '@/i18n/routing';

export default createMiddleware(routing);

export const config = {
  // 정적 파일과 _next 를 뺀 모든 경로에서 언어를 결정한다.
  matcher: ['/', '/((?!api|_next|_vercel|.*\\..*).*)'],
};
