import { createHash } from 'node:crypto';
import { NextResponse } from 'next/server';
import { checkCode, normalizeEmail } from '@/server/auth/emailCode';
import { allow, clientIp } from '@/server/auth/rateLimit';
import { fail, readJson } from '@/server/auth/respond';
import { authSecret } from '@/server/auth/signedToken';

/**
 * 인증코드 확인. body: { email, code, token }
 * 오류 code: CODE_MISMATCH · CODE_EXPIRED · VERIFICATION_NOT_FOUND · TOO_MANY_ATTEMPTS · RATE_LIMITED
 */

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const MINUTE = 60_000;

export async function POST(request: Request) {
  const secret = authSecret();
  if (!secret) return fail(503, 'NOT_CONFIGURED');

  const body = await readJson(request);
  const email = normalizeEmail(body?.email);
  if (!email || typeof body?.token !== 'string') return fail(404, 'VERIFICATION_NOT_FOUND');

  if (!allow(`verify:ip:${clientIp(request)}`, 30, 10 * MINUTE)) return fail(429, 'RATE_LIMITED');
  // 발송 한 번(토큰 하나)에 5번까지만 맞춰 볼 수 있다. 넘으면 다시 발송해야 한다.
  const tokenKey = createHash('sha256').update(body.token).digest('base64url');
  if (!allow(`verify:token:${tokenKey}`, 5, 10 * MINUTE)) return fail(429, 'TOO_MANY_ATTEMPTS');

  const result = checkCode(secret, body.token, email, body.code);
  if (result === 'ok') return NextResponse.json({ verified: true });
  if (result === 'expired') return fail(400, 'CODE_EXPIRED');
  if (result === 'mismatch') return fail(400, 'CODE_MISMATCH');
  return fail(404, 'VERIFICATION_NOT_FOUND');
}
