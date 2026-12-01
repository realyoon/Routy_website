import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { DELETE } from '@/app/api/reviews/[id]/route';
import { GET, POST } from '@/app/api/reviews/route';
import { issueSession } from './auth/session';

const SECRET = 'x'.repeat(40);
const PRODUCT = 'delete-test-product';

const tokenFor = (email: string) => issueSession(SECRET, email).access_token;
const auth = (email?: string): HeadersInit => (email ? { Authorization: `Bearer ${tokenFor(email)}` } : {});

async function write(email?: string) {
  const res = await POST(
    new Request('http://test/api/reviews', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...auth(email) },
      body: JSON.stringify({ productId: PRODUCT, score: 5, body: '좋아요', photoUrls: [] }),
    }),
  );
  return (await res.json()) as { id: string; mine: boolean; authorEmail?: string };
}

const remove = (id: string, email?: string) =>
  DELETE(new Request(`http://test/api/reviews/${id}`, { method: 'DELETE', headers: auth(email) }), {
    params: Promise.resolve({ id }),
  });

async function list(email?: string) {
  const res = await GET(new Request(`http://test/api/reviews?productId=${PRODUCT}&limit=50`, { headers: auth(email) }));
  return (await res.json()) as { items: { id: string; mine: boolean; authorEmail?: string }[] };
}

describe('후기 삭제 - 작성자 본인만', () => {
  let saved: string | undefined;
  beforeEach(() => {
    saved = process.env.AUTH_SECRET;
    process.env.AUTH_SECRET = SECRET;
  });
  afterEach(() => {
    process.env.AUTH_SECRET = saved;
  });

  it('내가 쓴 후기는 mine=true 이고, 작성자 이메일은 화면에 내려가지 않는다', async () => {
    const created = await write('me@example.com');
    expect(created.mine).toBe(true);
    expect(created.authorEmail).toBeUndefined();

    const mine = (await list('me@example.com')).items.find((r) => r.id === created.id);
    const others = (await list('other@example.com')).items.find((r) => r.id === created.id);
    const guest = (await list()).items.find((r) => r.id === created.id);
    expect(mine?.mine).toBe(true);
    expect(others?.mine).toBe(false);
    expect(guest?.mine).toBe(false);
    expect(mine?.authorEmail).toBeUndefined();
  });

  it('작성자는 지울 수 있다', async () => {
    const { id } = await write('me@example.com');
    expect((await remove(id, 'me@example.com')).status).toBe(204);
    expect((await list('me@example.com')).items.some((r) => r.id === id)).toBe(false);
  });

  it('다른 사람은 지울 수 없다', async () => {
    const { id } = await write('me@example.com');
    expect((await remove(id, 'other@example.com')).status).toBe(403);
    expect((await list()).items.some((r) => r.id === id)).toBe(true);
  });

  it('로그인하지 않으면 지울 수 없다', async () => {
    const { id } = await write('me@example.com');
    expect((await remove(id)).status).toBe(401);
  });

  it('로그인 없이 쓴 후기는 아무도 지울 수 없다', async () => {
    const { id, mine } = await write();
    expect(mine).toBe(false);
    expect((await remove(id, 'me@example.com')).status).toBe(403);
  });

  it('위조한 토큰은 로그인으로 보지 않는다', async () => {
    const { id } = await write('me@example.com');
    const forged = issueSession('y'.repeat(40), 'me@example.com').access_token;
    const res = await DELETE(
      new Request(`http://test/api/reviews/${id}`, { method: 'DELETE', headers: { Authorization: `Bearer ${forged}` } }),
      { params: Promise.resolve({ id }) },
    );
    expect(res.status).toBe(401);
  });

  it('없는 후기는 404', async () => {
    expect((await remove('no-such-id', 'me@example.com')).status).toBe(404);
  });
});
