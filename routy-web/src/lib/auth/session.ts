/**
 * FastAPI 백엔드가 준 로그인 토큰을 이 탭(sessionStorage)에 둔다.
 *
 * 화면 쪽 로그인 표시는 지금까지처럼 'routy.draftLogin' 을 본다(MainTopBar 의 로그아웃도 그 키를 지운다).
 * 그래서 토큰을 저장할 때 같은 모양의 로그인 기록도 함께 남긴다.
 */

const TOKEN_KEY = 'routy.accessToken';
const LOGIN_DRAFT_KEY = 'routy.draftLogin';

export function saveSession(
  accessToken: string,
  locale: string,
  userId: string,
  provider: 'password' | 'google',
  remember = false,
): void {
  try {
    window.sessionStorage.setItem(TOKEN_KEY, accessToken);
    window.sessionStorage.setItem(LOGIN_DRAFT_KEY, JSON.stringify({ locale, userId, remember, provider }));
  } catch {
    // 저장이 막혀도 화면 이동은 계속한다.
  }
}

export function readAccessToken(): string | null {
  try {
    return window.sessionStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function clearSession(): void {
  try {
    window.sessionStorage.removeItem(TOKEN_KEY);
    window.sessionStorage.removeItem(LOGIN_DRAFT_KEY);
  } catch {
    // 무시
  }
}
