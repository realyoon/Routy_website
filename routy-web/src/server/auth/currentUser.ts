import { authSecret, readToken } from './signedToken';

/**
 * 요청의 Authorization: Bearer <로그인 토큰> 에서 로그인한 사람의 이메일을 꺼낸다.
 * 토큰이 없거나, 서명이 틀리거나, 만료됐거나, 서버 비밀키가 없으면 null (= 로그인 안 함).
 */
export function currentUserEmail(request: Request, now = Date.now()): string | null {
  const secret = authSecret();
  if (!secret) return null;

  const header = request.headers.get('authorization') ?? '';
  const match = header.match(/^Bearer\s+(.+)$/i);
  if (!match) return null;

  const payload = readToken(secret, match[1].trim(), 'session');
  if (!payload || payload.exp < now) return null;
  return typeof payload.sub === 'string' && payload.sub.length > 0 ? payload.sub : null;
}
