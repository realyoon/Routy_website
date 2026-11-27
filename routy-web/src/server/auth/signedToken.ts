import { createHmac, timingSafeEqual } from 'node:crypto';

/**
 * DB 없이 쓰는 서명 토큰. 내용(JSON)을 base64url 로 싣고 HMAC-SHA256 으로 서명한다.
 * 비밀키(AUTH_SECRET)를 모르면 내용을 바꾸거나 새로 만들 수 없다. 내용은 누구나 읽을 수 있으니 비밀은 담지 않는다.
 */

export type TokenPayload = Record<string, unknown> & { typ: string; exp: number };

const sign = (secret: string, body: string) => createHmac('sha256', secret).update(body).digest('base64url');

export function signToken(secret: string, payload: TokenPayload): string {
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  return `${body}.${sign(secret, body)}`;
}

/** 서명이 맞고 종류(typ)가 같으면 내용을 돌려준다. 만료(exp)는 부르는 쪽이 따로 본다. */
export function readToken(secret: string, token: unknown, typ: string): TokenPayload | null {
  if (typeof token !== 'string' || token.length > 4096) return null;
  const [body, signature, extra] = token.split('.');
  if (!body || !signature || extra !== undefined) return null;

  const expected = Buffer.from(sign(secret, body));
  const given = Buffer.from(signature);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;

  try {
    const payload = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as TokenPayload;
    return payload && payload.typ === typ && typeof payload.exp === 'number' ? payload : null;
  } catch {
    return null;
  }
}

/** 서버 비밀키. 없거나 짧으면 null — 그때 API 는 '설정 안 됨'으로 답한다. */
export function authSecret(): string | null {
  const secret = process.env.AUTH_SECRET?.trim() ?? '';
  return secret.length >= 32 ? secret : null;
}
