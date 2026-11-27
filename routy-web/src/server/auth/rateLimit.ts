/**
 * 메모리 요청 제한. 키마다 최근 요청 시각을 들고 있다가 기간 안 횟수를 센다.
 *
 * Vercel 서버는 요청마다 다른 인스턴스가 뜰 수 있어서 이 제한은 "최선 노력"이다.
 * 정확한 제한은 아니지만, 한 사람이 같은 인스턴스로 버튼을 연타하거나 짧은 시간에 몰아 보내는 건 막는다.
 */

type Store = Map<string, number[]>;
const globalRef = globalThis as typeof globalThis & { __routyRateLimit?: Store };
const store: Store = (globalRef.__routyRateLimit ??= new Map());

const MAX_KEYS = 10_000;

/** 허용이면 true(이번 요청도 센다), 넘었으면 false(세지 않는다). */
export function allow(key: string, limit: number, windowMs: number, now = Date.now()): boolean {
  const recent = (store.get(key) ?? []).filter((t) => now - t < windowMs);
  if (recent.length >= limit) {
    store.set(key, recent);
    return false;
  }
  recent.push(now);
  store.set(key, recent);
  if (store.size > MAX_KEYS) {
    // 오래된 키부터 지운다(Map 은 넣은 순서를 지킨다).
    for (const old of store.keys()) {
      store.delete(old);
      if (store.size <= MAX_KEYS / 2) break;
    }
  }
  return true;
}

/** 요청한 사람의 IP. Vercel 은 x-forwarded-for 첫 칸에 실제 IP 를 넣는다. */
export function clientIp(request: Request): string {
  const forwarded = request.headers.get('x-forwarded-for');
  return forwarded?.split(',')[0]?.trim() || request.headers.get('x-real-ip') || 'unknown';
}

/** 테스트용 */
export function resetRateLimit(): void {
  store.clear();
}
