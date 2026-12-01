import { readSession } from './session';
import type { SessionUser } from './session';

/** 요청의 Authorization: Bearer <로그인 토큰> 에서 로그인한 사람을 꺼낸다. 없거나 틀리면 null */
export function currentUser(request: Request, now = Date.now()): SessionUser | null {
  const header = request.headers.get('authorization') ?? '';
  const match = header.match(/^Bearer\s+(.+)$/i);
  return match ? readSession(match[1].trim(), now) : null;
}

/**
 * 요청의 Authorization: Bearer <로그인 토큰> 에서 로그인한 사람의 이메일을 꺼낸다.
 * 토큰이 없거나, 서명이 틀리거나, 만료됐거나, 서버 비밀키가 없으면 null (= 로그인 안 함).
 */
export function currentUserEmail(request: Request, now = Date.now()): string | null {
  return currentUser(request, now)?.email ?? null;
}
