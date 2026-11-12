import { createHmac, randomInt } from 'node:crypto';
import { readToken, signToken } from './signedToken';

/**
 * 회원가입 이메일 인증코드. DB 없이 동작한다.
 *
 * 발송: 6자리 코드를 만들어 메일로 보내고, 브라우저에는 "이메일 + 코드 + 만료시각"을 비밀키로 묶은 값만 담은
 *       토큰을 준다. 토큰 안에 코드 자체는 없어서 토큰을 봐도 코드를 알 수 없다.
 * 확인: 사용자가 넣은 코드로 같은 값을 다시 계산해 토큰과 맞춰 본다.
 */

export const CODE_TTL_MS = 10 * 60 * 1000;
const TOKEN_TYPE = 'email_code';

/** 화면과 같은 규칙. 공백·줄바꿈이 들어가면 안 된다(메일 머리글 끼워 넣기 방지). */
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function normalizeEmail(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const email = value.trim().toLowerCase();
  return email.length <= 254 && EMAIL_PATTERN.test(email) ? email : null;
}

export function makeCode(): string {
  return String(randomInt(0, 1_000_000)).padStart(6, '0');
}

const digest = (secret: string, email: string, code: string, exp: number) =>
  createHmac('sha256', secret).update(`${email}\n${code}\n${exp}`).digest('base64url');

export function issueCodeToken(secret: string, email: string, code: string, now = Date.now()): string {
  const exp = now + CODE_TTL_MS;
  return signToken(secret, { typ: TOKEN_TYPE, e: email, d: digest(secret, email, code, exp), exp });
}

export type CodeCheck = 'ok' | 'mismatch' | 'expired' | 'invalid';

export function checkCode(secret: string, token: unknown, email: string, code: unknown, now = Date.now()): CodeCheck {
  const payload = readToken(secret, token, TOKEN_TYPE);
  if (!payload || payload.e !== email) return 'invalid';
  if (now > payload.exp) return 'expired';
  if (typeof code !== 'string' || !/^\d{6}$/.test(code)) return 'mismatch';
  return digest(secret, email, code, payload.exp) === payload.d ? 'ok' : 'mismatch';
}

/* ------------------------------------------------------------------ 메일 문구 */

type Lang = 'ko' | 'en' | 'ja' | 'zh-CN';

const TEMPLATES: Record<Lang, { subject: string; body: (code: string, minutes: number) => string }> = {
  ko: {
    subject: '[Routy] 이메일 인증 코드',
    body: (code, m) => `인증 코드: ${code}\n\n이 코드는 ${m}분 후 만료됩니다.\n본인이 요청하지 않았다면 이 메일을 무시해 주세요.`,
  },
  en: {
    subject: '[Routy] Email verification code',
    body: (code, m) =>
      `Verification code: ${code}\n\nThis code expires in ${m} minutes.\nIf you didn't request this, you can ignore this email.`,
  },
  ja: {
    subject: '[Routy] メール認証コード',
    body: (code, m) =>
      `認証コード: ${code}\n\nこのコードは${m}分後に無効になります。\nお心当たりがない場合は、このメールを無視してください。`,
  },
  'zh-CN': {
    subject: '[Routy] 邮箱验证码',
    body: (code, m) => `验证码：${code}\n\n此验证码将在${m}分钟后失效。\n如果不是您本人操作，请忽略此邮件。`,
  },
};

export function codeMail(lang: unknown, code: string): { subject: string; text: string } {
  const template = TEMPLATES[(typeof lang === 'string' && lang in TEMPLATES ? lang : 'en') as Lang];
  return { subject: template.subject, text: template.body(code, CODE_TTL_MS / 60_000) };
}
