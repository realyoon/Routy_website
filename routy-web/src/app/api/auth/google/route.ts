import { NextResponse } from 'next/server';
import { exchangeCode, googleConfig, isAllowedRedirect } from '@/server/auth/google';
import { allow, clientIp } from '@/server/auth/rateLimit';
import { fail, readJson } from '@/server/auth/respond';
import { issueSession, issueSignupToken } from '@/server/auth/session';
import { authSecret } from '@/server/auth/signedToken';

/**
 * Google 로그인. body: { code, redirect_uri, intent: 'login' | 'signup' }
 *
 * 아직 계정 DB 가 없어서 "이미 가입한 사람인지"는 서버가 알 수 없다. 그래서 화면이 어디서 왔는지(intent)로 나눈다.
 *   login  (로그인 화면)   → 바로 로그인 토큰 { status: 'login', access_token, email }
 *   signup (회원가입 화면) → 가입 마무리용 토큰 { status: 'signup', email, signup_token }
 *
 * 오류 code: GOOGLE_NOT_CONFIGURED · GOOGLE_AUTH_FAILED · RATE_LIMITED
 */

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  const secret = authSecret();
  const config = googleConfig();
  if (!secret || !config) return fail(503, 'GOOGLE_NOT_CONFIGURED');

  if (!allow(`google:ip:${clientIp(request)}`, 30, 10 * 60_000)) return fail(429, 'RATE_LIMITED');

  const body = await readJson(request);
  const code = body?.code;
  const redirectUri = body?.redirect_uri;
  if (typeof code !== 'string' || !code || code.length > 2048) return fail(400, 'GOOGLE_AUTH_FAILED');
  if (!isAllowedRedirect(redirectUri, new URL(request.url).origin)) return fail(400, 'GOOGLE_AUTH_FAILED');

  const email = await exchangeCode(config, code, redirectUri);
  if (!email) return fail(400, 'GOOGLE_AUTH_FAILED');

  if (body?.intent === 'signup') {
    return NextResponse.json({ status: 'signup', email, signup_token: issueSignupToken(secret, email) });
  }
  return NextResponse.json({ status: 'login', email, ...issueSession(secret, email) });
}
