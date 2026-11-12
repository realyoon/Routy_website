import { signToken } from './signedToken';

/** 로그인 토큰(24시간). 지금은 서버에 계정 DB 가 없어서 "Google 이 확인한 이 이메일" 만 담는다. */
export const SESSION_TTL_MS = 24 * 60 * 60 * 1000;
/** Google 확인 후 가입 마무리 화면에서 쓸 수 있는 시간 */
export const SIGNUP_TTL_MS = 15 * 60 * 1000;

export function issueSession(secret: string, email: string, now = Date.now()) {
  return {
    access_token: signToken(secret, { typ: 'session', sub: email, exp: now + SESSION_TTL_MS }),
    token_type: 'bearer',
    expires_in: SESSION_TTL_MS / 1000,
  };
}

export function issueSignupToken(secret: string, email: string, now = Date.now()): string {
  return signToken(secret, { typ: 'google_signup', e: email, exp: now + SIGNUP_TTL_MS });
}
