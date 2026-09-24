import { createNavigation } from 'next-intl/navigation';
import { routing } from './routing';

/**
 * 언어 접두사를 자동으로 붙여 주는 Link / router.
 * 화면 코드에서는 next/link, next/navigation 대신 이쪽을 쓴다.
 */
export const { Link, redirect, usePathname, useRouter, getPathname } = createNavigation(routing);
