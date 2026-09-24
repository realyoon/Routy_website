import { getRequestConfig } from 'next-intl/server';
import { hasLocale } from 'next-intl';
import { DEFAULT_LOCALE, routing } from './routing';
import type { Locale } from './routing';

type Tree = Record<string, unknown>;

/** en 을 바닥에 깔고 해당 언어 값으로 덮는다. 빠진 키는 en 문구가 그대로 남는다. */
function withFallback(base: Tree, override: Tree): Tree {
  const merged: Tree = { ...base };

  for (const [key, value] of Object.entries(override)) {
    const existing = merged[key];
    if (
      value &&
      typeof value === 'object' &&
      !Array.isArray(value) &&
      existing &&
      typeof existing === 'object' &&
      !Array.isArray(existing)
    ) {
      merged[key] = withFallback(existing as Tree, value as Tree);
    } else {
      merged[key] = value;
    }
  }

  return merged;
}

const isTree = (value: unknown): value is Tree =>
  Boolean(value) && typeof value === 'object' && !Array.isArray(value);

/** 폴백으로 메워진 키를 개발 중에만 알려 준다. */
function warnMissing(locale: Locale, base: Tree, override: unknown, path = '') {
  if (!isTree(override)) return;

  for (const [key, value] of Object.entries(base)) {
    const here = path ? `${path}.${key}` : key;
    const mine = override[key];

    if (mine === undefined) {
      console.warn(`[i18n] ${locale}: "${here}" 가 없어 en 문구로 대체했습니다.`);
      continue;
    }

    // 한쪽은 객체인데 다른 쪽은 문자열이면 구조가 어긋난 것이다.
    if (isTree(value) !== isTree(mine)) {
      console.warn(`[i18n] ${locale}: "${here}" 의 구조가 en 과 다릅니다.`);
      continue;
    }

    if (isTree(value)) warnMissing(locale, value, mine, here);
  }
}

export default getRequestConfig(async ({ requestLocale }) => {
  const requested = await requestLocale;
  const locale = hasLocale(routing.locales, requested) ? requested : DEFAULT_LOCALE;

  const base = (await import(`../../messages/${DEFAULT_LOCALE}.json`)).default as Tree;
  const own =
    locale === DEFAULT_LOCALE ? base : ((await import(`../../messages/${locale}.json`)).default as Tree);

  if (process.env.NODE_ENV === 'development' && locale !== DEFAULT_LOCALE) {
    warnMissing(locale, base, own);
  }

  return {
    locale,
    messages: withFallback(base, own),
  };
});
