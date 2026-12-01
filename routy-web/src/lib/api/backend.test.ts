import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { API_BASE, authApi, backend, BackendError } from './index';

/** sessionStorage 흉내. 테스트마다 새로 만든다 */
function fakeStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
    removeItem: (key: string) => void data.delete(key),
    has: (key: string) => data.has(key),
  };
}

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

describe('backend()', () => {
  let storage: ReturnType<typeof fakeStorage>;
  let fetchMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    storage = fakeStorage({ 'routy.accessToken': 'tok-1', 'routy.draftLogin': '{}' });
    vi.stubGlobal('window', { sessionStorage: storage });
    fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('토큰이 있으면 Authorization 헤더를 붙여 API_BASE 로 보낸다', async () => {
    fetchMock.mockResolvedValue(json(200, { ok: true }));
    await backend('/users/me', 'GET');

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe(`${API_BASE}/users/me`);
    expect(init.method).toBe('GET');
    expect(init.body).toBeUndefined();
    expect(new Headers(init.headers).get('Authorization')).toBe('Bearer tok-1');
  });

  it('오류 응답의 code 와 retry_after 를 BackendError 에 담는다', async () => {
    fetchMock.mockResolvedValue(json(423, { code: 'ACCOUNT_LOCKED', retry_after: 90 }));
    const error = await backend('/login', 'POST', {}).catch((e: unknown) => e);

    expect(error).toBeInstanceOf(BackendError);
    expect(error).toMatchObject({ code: 'ACCOUNT_LOCKED', status: 423, retryAfter: 90 });
  });

  it('401 이면 저장된 토큰과 로그인 기록을 지운다', async () => {
    fetchMock.mockResolvedValue(json(401, { code: 'UNAUTHORIZED' }));
    await expect(backend('/users/me', 'GET')).rejects.toMatchObject({ code: 'UNAUTHORIZED' });

    expect(storage.has('routy.accessToken')).toBe(false);
    expect(storage.has('routy.draftLogin')).toBe(false);
  });

  it('fetch 가 실패하면 network 오류', async () => {
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'));
    await expect(backend('/login', 'POST', {})).rejects.toMatchObject({ code: 'network', status: 0 });
  });

  it('login 은 remember_me 를 snake_case 로 보낸다', async () => {
    fetchMock.mockResolvedValue(json(200, { access_token: 'a', token_type: 'bearer', expires_in: 60 }));
    await authApi.login('routy01', 'pw1234abcd', true);

    const [, init] = fetchMock.mock.calls[0];
    expect(JSON.parse(init.body)).toEqual({ username: 'routy01', password: 'pw1234abcd', remember_me: true });
  });

  it('me 는 age_group 을 ageGroup 으로 바꿔 준다', async () => {
    fetchMock.mockResolvedValue(
      json(200, {
        id: 1,
        username: 'routy01',
        email: 'a@b.com',
        country: 'jp',
        language: 'ja',
        age_group: '20s',
        skin_type: null,
        sensitivity: 'NONE',
        avoided_ingredients: [],
      }),
    );
    expect(await authApi.me()).toEqual({ email: 'a@b.com', username: 'routy01', country: 'jp', ageGroup: '20s' });
  });
});
