'use client';

import { useTranslations } from 'next-intl';
import Tabs from '@/components/ui/Tabs';
import { useRouter } from '@/i18n/navigation';

const ROUTES: Record<string, '/login' | '/signup'> = {
  login: '/login',
  signup: '/signup',
};

/** 로그인 / 회원가입 탭. 누르면 현재 언어를 유지한 채 해당 라우트로 이동한다. */
export default function AuthTabs({ value }: { value: 'login' | 'signup' }) {
  const router = useRouter();
  const t = useTranslations('common.tabs');

  return (
    <Tabs
      label={`${t('login')} / ${t('signup')}`}
      items={[
        { value: 'login', label: t('login') },
        { value: 'signup', label: t('signup') },
      ]}
      value={value}
      onChange={(next) => {
        if (next !== value) router.push(ROUTES[next]);
      }}
    />
  );
}
