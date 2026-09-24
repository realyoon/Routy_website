import { defineRouting } from 'next-intl/routing';

export const LOCALES = ['en', 'ja', 'zh-CN', 'ko'] as const;

export type Locale = (typeof LOCALES)[number];

export const DEFAULT_LOCALE: Locale = 'en';

/** 언어 칩에 쓰는 표기. 각 언어의 자기 이름이라 번역 대상이 아니다. */
export const LOCALE_LABELS: Record<Locale, string> = {
  en: 'English',
  ja: '日本語',
  'zh-CN': '简体',
  ko: '한국어',
};

/** html lang 속성과 Accept-Language 협상에 쓰는 값. */
export const HTML_LANG: Record<Locale, string> = {
  en: 'en',
  ja: 'ja',
  'zh-CN': 'zh-CN',
  ko: 'ko',
};

export const routing = defineRouting({
  locales: LOCALES,
  defaultLocale: DEFAULT_LOCALE,
  // /ja/signup 처럼 항상 경로 접두사를 붙인다.
  localePrefix: 'always',
  // 쿠키 NEXT_LOCALE -> Accept-Language -> defaultLocale 순으로 고른다.
  localeDetection: true,
  localeCookie: {
    name: 'NEXT_LOCALE',
    maxAge: 60 * 60 * 24 * 365,
  },
});
