import { NextResponse } from 'next/server';
import { CODE_TTL_MS, codeMail, issueCodeToken, makeCode, normalizeEmail } from '@/server/auth/emailCode';
import { allow, clientIp } from '@/server/auth/rateLimit';
import { fail, readJson } from '@/server/auth/respond';
import { authSecret } from '@/server/auth/signedToken';
import { mailConfig, sendMail, SmtpError } from '@/server/auth/smtp';

/**
 * 회원가입 인증코드 발송. body: { email, lang }
 * 성공하면 { token, expires_in } — 화면은 token 을 들고 있다가 확인할 때 같이 보낸다.
 *
 * 오류 code: VALIDATION_ERROR · CODE_RESEND_TOO_SOON · RATE_LIMITED · EMAIL_SEND_FAILED · NOT_CONFIGURED
 */

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const MINUTE = 60_000;

export async function POST(request: Request) {
  const secret = authSecret();
  const mail = mailConfig();
  if (!secret || !mail) return fail(503, 'NOT_CONFIGURED');

  const body = await readJson(request);
  const email = normalizeEmail(body?.email);
  if (!email) return fail(422, 'VALIDATION_ERROR');

  // 아무나 이 주소로 메일을 계속 보내게 만들 수 없도록 막는다(메모리 기준, 최선 노력).
  const ip = clientIp(request);
  if (!allow(`send:cool:${email}`, 1, MINUTE)) return fail(429, 'CODE_RESEND_TOO_SOON');
  if (
    !allow(`send:email:${email}`, 5, 10 * MINUTE) ||
    !allow(`send:ip:${ip}`, 10, 10 * MINUTE) ||
    !allow(`send:ip-day:${ip}`, 30, 24 * 60 * MINUTE) ||
    !allow('send:all', 200, 60 * MINUTE)
  ) {
    return fail(429, 'RATE_LIMITED');
  }

  const code = makeCode();
  const { subject, text } = codeMail(body?.lang, code);
  try {
    await sendMail(mail, email, subject, text);
  } catch (error) {
    // 받는 주소·코드는 남기지 않고 어느 단계에서 실패했는지만 남긴다.
    console.error('[email] send failed:', error instanceof SmtpError ? `${error.step} ${error.code}` : (error as Error)?.name);
    return fail(503, 'EMAIL_SEND_FAILED');
  }

  return NextResponse.json({ token: issueCodeToken(secret, email, code), expires_in: CODE_TTL_MS / 1000 });
}
