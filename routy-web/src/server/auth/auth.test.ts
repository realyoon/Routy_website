import { beforeEach, describe, expect, it } from 'vitest';
import { checkCode, codeMail, issueCodeToken, makeCode, normalizeEmail } from './emailCode';
import { emailFromIdToken, isAllowedRedirect } from './google';
import { allow, resetRateLimit } from './rateLimit';
import { readToken, signToken } from './signedToken';
import { buildMessage } from './smtp';

const SECRET = 'test-secret-0123456789abcdef0123456789';
const OTHER = 'other-secret-0123456789abcdef012345678';
const NOW = 1_800_000_000_000;

describe('signedToken', () => {
  it('서명이 맞고 종류가 같을 때만 읽힌다', () => {
    const token = signToken(SECRET, { typ: 'a', exp: NOW, v: 1 });
    expect(readToken(SECRET, token, 'a')?.v).toBe(1);
    expect(readToken(SECRET, token, 'b')).toBeNull();
    expect(readToken(OTHER, token, 'a')).toBeNull();
  });

  it('내용을 바꾸면 거절한다', () => {
    const [, sig] = signToken(SECRET, { typ: 'a', exp: NOW, v: 1 }).split('.');
    const forged = Buffer.from(JSON.stringify({ typ: 'a', exp: NOW, v: 2 })).toString('base64url');
    expect(readToken(SECRET, `${forged}.${sig}`, 'a')).toBeNull();
    expect(readToken(SECRET, 'garbage', 'a')).toBeNull();
    expect(readToken(SECRET, 42, 'a')).toBeNull();
  });
});

describe('emailCode', () => {
  it('이메일을 소문자로 다듬고 이상한 값은 거절한다', () => {
    expect(normalizeEmail('  User@Gmail.COM ')).toBe('user@gmail.com');
    expect(normalizeEmail('a@b.c')).toBeNull();
    expect(normalizeEmail('a b@c.com')).toBeNull();
    expect(normalizeEmail('a@b.com\r\nBcc: x@y.com')).toBeNull();
    expect(normalizeEmail(3)).toBeNull();
  });

  it('6자리 숫자 코드를 만든다', () => {
    for (let i = 0; i < 20; i += 1) expect(makeCode()).toMatch(/^\d{6}$/);
  });

  it('맞는 코드만 통과하고, 토큰에는 코드가 들어 있지 않다', () => {
    const token = issueCodeToken(SECRET, 'u@g.com', '123456', NOW);
    expect(Buffer.from(token.split('.')[0], 'base64url').toString()).not.toContain('123456');
    expect(checkCode(SECRET, token, 'u@g.com', '123456', NOW + 1000)).toBe('ok');
    expect(checkCode(SECRET, token, 'u@g.com', '654321', NOW + 1000)).toBe('mismatch');
    expect(checkCode(SECRET, token, 'u@g.com', 'abc', NOW + 1000)).toBe('mismatch');
  });

  it('10분이 지나면 만료, 다른 이메일·다른 키면 무효', () => {
    const token = issueCodeToken(SECRET, 'u@g.com', '123456', NOW);
    expect(checkCode(SECRET, token, 'u@g.com', '123456', NOW + 10 * 60_000 + 1)).toBe('expired');
    expect(checkCode(SECRET, token, 'x@g.com', '123456', NOW)).toBe('invalid');
    expect(checkCode(OTHER, token, 'u@g.com', '123456', NOW)).toBe('invalid');
  });

  it('메일 문구는 언어를 따르고 모르는 언어는 영어', () => {
    expect(codeMail('ko', '111222').text).toContain('111222');
    expect(codeMail('ko', '111222').subject).toContain('인증');
    expect(codeMail('fr', '111222').subject).toBe('[Routy] Email verification code');
  });
});

describe('smtp.buildMessage', () => {
  it('제목은 UTF-8 인코딩, 본문은 base64 로 싣는다', () => {
    const message = buildMessage('from@gmail.com', 'to@gmail.com', '[Routy] 인증', '코드: 123456', new Date(NOW));
    expect(message).toContain('Subject: =?UTF-8?B?');
    expect(message).toContain('Content-Transfer-Encoding: base64');
    const body = message.split('\r\n\r\n')[1].replace(/\r\n/g, '');
    expect(Buffer.from(body, 'base64').toString()).toBe('코드: 123456');
  });

  it('주소에 줄바꿈이 있으면 거절한다', () => {
    expect(() => buildMessage('a@b.com', 'x@y.com\r\nBcc: z@w.com', 's', 't')).toThrow();
  });
});

describe('google', () => {
  const site = 'https://routy-website-e7c2.vercel.app';
  it('이 사이트의 언어별 콜백 주소만 받는다', () => {
    expect(isAllowedRedirect(`${site}/ko/auth/google/callback`, site)).toBe(true);
    expect(isAllowedRedirect(`${site}/zh-CN/auth/google/callback`, site)).toBe(true);
    expect(isAllowedRedirect('https://evil.example.com/ko/auth/google/callback', site)).toBe(false);
    expect(isAllowedRedirect(`${site}/fr/auth/google/callback`, site)).toBe(false);
    expect(isAllowedRedirect(`${site}/ko/auth/google/callback?x=1`, site)).toBe(false);
    expect(isAllowedRedirect('not a url', site)).toBe(false);
  });

  const idToken = (claims: Record<string, unknown>) =>
    `h.${Buffer.from(JSON.stringify(claims)).toString('base64url')}.s`;
  const good = {
    iss: 'https://accounts.google.com',
    aud: 'cid',
    exp: NOW / 1000 + 600,
    email: 'Me@Gmail.com',
    email_verified: true,
  };

  it('발급자·대상·만료·이메일 확인을 모두 통과해야 이메일을 준다', () => {
    expect(emailFromIdToken(idToken(good), 'cid', NOW)).toBe('me@gmail.com');
    expect(emailFromIdToken(idToken({ ...good, aud: 'other' }), 'cid', NOW)).toBeNull();
    expect(emailFromIdToken(idToken({ ...good, iss: 'evil' }), 'cid', NOW)).toBeNull();
    expect(emailFromIdToken(idToken({ ...good, email_verified: false }), 'cid', NOW)).toBeNull();
    expect(emailFromIdToken(idToken({ ...good, exp: NOW / 1000 - 1 }), 'cid', NOW)).toBeNull();
    expect(emailFromIdToken('broken', 'cid', NOW)).toBeNull();
  });
});

describe('rateLimit', () => {
  beforeEach(() => resetRateLimit());
  it('기간 안 횟수를 넘으면 막고, 기간이 지나면 다시 허용한다', () => {
    expect(allow('k', 2, 1000, 0)).toBe(true);
    expect(allow('k', 2, 1000, 10)).toBe(true);
    expect(allow('k', 2, 1000, 20)).toBe(false);
    expect(allow('k', 2, 1000, 1500)).toBe(true);
  });
});
