import type { AgeBandCode, AllergenCode, CountryCode, SkinTypeCode } from '@/i18n/types';
import { AGE_BAND_CODES, ALLERGEN_CODES, COUNTRY_CODES, SKIN_TYPE_CODES } from '@/i18n/types';

/**
 * Google 로그인 흐름에서 화면 사이에 넘기는 값.
 *
 * 1) 로그인·회원가입 화면이 startGoogleLogin 으로 Google 계정 선택 화면에 보낸다.
 *    이때 위조 방지용 state 와(회원가입이면) 지금까지 쓴 가입 값을 sessionStorage 에 둔다.
 * 2) Google 이 /{locale}/auth/google/callback?code=…&state=… 로 돌려보낸다.
 * 3) 콜백 화면이 state 를 맞춰 본 뒤 code 를 백엔드(/auth/google)에 넘긴다.
 *    code 를 토큰으로 바꾸는 일(시크릿 사용)은 백엔드만 한다.
 */

// OAuth 클라이언트 ID 는 브라우저에 보여도 되는 공개 값이다(비밀키 아님). .env.local 에 넣는다.
export const GOOGLE_CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID ?? '';

const STATE_KEY = 'routy.googleState';
const DRAFT_KEY = 'routy.googleSignupDraft';
const AUTH_URL = 'https://accounts.google.com/o/oauth2/v2/auth';

/** 회원가입 화면에서 Google 로 넘어가기 전까지 쓴 값. 비밀번호·이메일은 담지 않는다. */
export interface GoogleSignupDraft {
  userId: string;
  countryCode: CountryCode | '';
  ageBand: AgeBandCode | '';
  skinType: SkinTypeCode | null;
  isSensitive: boolean;
  presetAvoided: AllergenCode[];
  customAvoided: string[];
}

export const EMPTY_GOOGLE_DRAFT: GoogleSignupDraft = {
  userId: '',
  countryCode: '',
  ageBand: '',
  skinType: null,
  isSensitive: false,
  presetAvoided: [],
  customAvoided: [],
};

export function googleRedirectUri(origin: string, locale: string): string {
  return `${origin}/${locale}/auth/google/callback`;
}

/** 위조 방지 값. 브라우저 crypto 로 만든 32자 16진수 */
export function makeState(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export function buildGoogleAuthUrl(clientId: string, redirectUri: string, state: string): string {
  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: 'code',
    scope: 'openid email profile',
    prompt: 'select_account',
    state,
  });
  return `${AUTH_URL}?${params.toString()}`;
}

/** Google 계정 선택 화면으로 보낸다. 클라이언트 ID 가 없으면 false 를 돌려주고 아무것도 하지 않는다. */
export function startGoogleLogin(locale: string, draft?: GoogleSignupDraft): boolean {
  if (!GOOGLE_CLIENT_ID) return false;
  const state = makeState();
  try {
    window.sessionStorage.setItem(STATE_KEY, state);
    if (draft) window.sessionStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
    else window.sessionStorage.removeItem(DRAFT_KEY);
  } catch {
    // sessionStorage 가 막혀 있으면 돌아와서 state 를 맞출 수 없다. 그래도 보내고 콜백에서 오류로 안내한다.
  }
  window.location.href = buildGoogleAuthUrl(
    GOOGLE_CLIENT_ID,
    googleRedirectUri(window.location.origin, locale),
    state,
  );
  return true;
}

/** 콜백에서 한 번만 쓴다. 맞춰 본 뒤 바로 지워서 같은 state 로 다시 들어오지 못하게 한다. */
export function consumeState(received: string | null): boolean {
  let saved: string | null = null;
  try {
    saved = window.sessionStorage.getItem(STATE_KEY);
    window.sessionStorage.removeItem(STATE_KEY);
  } catch {
    return false;
  }
  return Boolean(saved && received && saved === received);
}

/** 저장된 값의 모양을 믿지 않고 하나씩 걸러 낸다. 어긋난 값은 빈 값으로 바꾼다. */
export function parseGoogleDraft(raw: string | null): GoogleSignupDraft {
  if (!raw) return EMPTY_GOOGLE_DRAFT;
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return EMPTY_GOOGLE_DRAFT;
  }
  if (!value || typeof value !== 'object') return EMPTY_GOOGLE_DRAFT;
  const d = value as Record<string, unknown>;
  const pick = <T extends string>(codes: readonly T[], v: unknown): T | '' =>
    typeof v === 'string' && (codes as readonly string[]).includes(v) ? (v as T) : '';
  return {
    userId: typeof d.userId === 'string' ? d.userId : '',
    countryCode: pick(COUNTRY_CODES, d.countryCode),
    ageBand: pick(AGE_BAND_CODES, d.ageBand),
    skinType: pick(SKIN_TYPE_CODES, d.skinType) || null,
    isSensitive: d.isSensitive === true,
    presetAvoided: Array.isArray(d.presetAvoided)
      ? d.presetAvoided.filter((c): c is AllergenCode => ALLERGEN_CODES.includes(c as AllergenCode))
      : [],
    customAvoided: Array.isArray(d.customAvoided)
      ? d.customAvoided.filter((n): n is string => typeof n === 'string')
      : [],
  };
}

export function readGoogleDraft(): GoogleSignupDraft {
  try {
    return parseGoogleDraft(window.sessionStorage.getItem(DRAFT_KEY));
  } catch {
    return EMPTY_GOOGLE_DRAFT;
  }
}

/** 회원가입 화면에서 Google 로 넘어갔는지(그때만 초안을 남긴다). 콜백이 로그인/가입을 나누는 데 쓴다. */
export function hasGoogleDraft(): boolean {
  try {
    return window.sessionStorage.getItem(DRAFT_KEY) !== null;
  } catch {
    return false;
  }
}

export function clearGoogleDraft(): void {
  try {
    window.sessionStorage.removeItem(DRAFT_KEY);
  } catch {
    // 지우지 못해도 다음 Google 로그인 때 덮어쓴다.
  }
}
