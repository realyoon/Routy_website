import { authSecret, readToken, signToken } from './signedToken';

/** 로그인 토큰(24시간). 지금은 서버에 계정 DB 가 없어서 "Google 이 확인한 이 이메일"과 가입 때 받은 값만 담는다. */
export const SESSION_TTL_MS = 24 * 60 * 60 * 1000;
/** Google 확인 후 가입 마무리 화면에서 쓸 수 있는 시간 */
export const SIGNUP_TTL_MS = 15 * 60 * 1000;

/** 가입 마무리 때 받은 값. 로그인 토큰에 짧은 이름(u·c·a)으로 담는다. */
export interface SessionProfile {
  /** 아이디 */
  username?: string;
  /** 국가 코드 (소문자, 예: jp) */
  country?: string;
  /** 나이대 코드 (예: 20s) */
  ageGroup?: string;
}

export interface SessionUser extends SessionProfile {
  email: string;
}

export function issueSession(secret: string, email: string, now = Date.now(), profile: SessionProfile = {}) {
  return {
    access_token: signToken(secret, {
      typ: 'session',
      sub: email,
      ...(profile.username ? { u: profile.username } : {}),
      ...(profile.country ? { c: profile.country } : {}),
      ...(profile.ageGroup ? { a: profile.ageGroup } : {}),
      exp: now + SESSION_TTL_MS,
    }),
    token_type: 'bearer',
    expires_in: SESSION_TTL_MS / 1000,
  };
}

export function issueSignupToken(secret: string, email: string, now = Date.now()): string {
  return signToken(secret, { typ: 'google_signup', e: email, exp: now + SIGNUP_TTL_MS });
}

/** 로그인 토큰 → 로그인한 사람. 서명이 틀리거나 만료됐거나 서버 비밀키가 없으면 null */
export function readSession(token: unknown, now = Date.now()): SessionUser | null {
  const secret = authSecret();
  if (!secret) return null;
  const payload = readToken(secret, token, 'session');
  if (!payload || payload.exp < now || typeof payload.sub !== 'string' || !payload.sub) return null;
  return {
    email: payload.sub,
    ...(typeof payload.u === 'string' ? { username: payload.u } : {}),
    ...(typeof payload.c === 'string' ? { country: payload.c } : {}),
    ...(typeof payload.a === 'string' ? { ageGroup: payload.a } : {}),
  };
}
