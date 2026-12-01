import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { GET } from '@/app/api/auth/me/route';
import { issueSession, readSession } from './session';

const SECRET = 'x'.repeat(40);

const me = (token?: string) =>
  GET(new Request('http://test/api/auth/me', { headers: token ? { Authorization: `Bearer ${token}` } : {} }));

describe('내 정보', () => {
  let saved: string | undefined;
  beforeEach(() => {
    saved = process.env.AUTH_SECRET;
    process.env.AUTH_SECRET = SECRET;
  });
  afterEach(() => {
    process.env.AUTH_SECRET = saved;
  });

  it('가입 마무리 때 받은 아이디·국가·나이대를 이메일과 함께 돌려준다', async () => {
    const { access_token } = issueSession(SECRET, 'me@gmail.com', Date.now(), { username: 'routy01', country: 'jp', ageGroup: '20s' });
    const res = await me(access_token);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ email: 'me@gmail.com', username: 'routy01', country: 'jp', ageGroup: '20s' });
  });

  it('로그인 화면으로 들어와 토큰에 이메일만 있으면 나머지는 null', async () => {
    const { access_token } = issueSession(SECRET, 'me@gmail.com');
    expect(await (await me(access_token)).json()).toEqual({ email: 'me@gmail.com', username: null, country: null, ageGroup: null });
  });

  it('로그인 안 했거나 위조 토큰이면 401', async () => {
    expect((await me()).status).toBe(401);
    expect((await me(issueSession('y'.repeat(40), 'me@gmail.com').access_token)).status).toBe(401);
  });

  it('만료된 토큰은 로그인으로 보지 않는다', () => {
    const { access_token } = issueSession(SECRET, 'me@gmail.com', 0);
    expect(readSession(access_token)).toBeNull();
  });
});
