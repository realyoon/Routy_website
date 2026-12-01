import { beforeEach, describe, expect, it } from 'vitest';
import { readSignupProfile, saveSignupProfile } from './profileStore';

/** 브라우저 저장소 흉내 (테스트는 node 환경이라 window 가 없다) */
function fakeStorage() {
  const data = new Map<string, string>();
  return {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
    removeItem: (k: string) => void data.delete(k),
  };
}

describe('가입 입력값 브라우저 저장', () => {
  beforeEach(() => {
    (globalThis as unknown as { window: unknown }).window = { localStorage: fakeStorage(), sessionStorage: fakeStorage() };
  });

  it('가입 때 저장한 값을 같은 이메일로 다시 꺼낸다 (대소문자 무시)', () => {
    saveSignupProfile('Me@Gmail.com', { userId: 'routy01', countryCode: 'JP', ageBand: '20s' });
    expect(readSignupProfile('me@gmail.com')).toEqual({ userId: 'routy01', countryCode: 'jp', ageBand: '20s' });
  });

  it('다른 이메일의 값은 주지 않는다', () => {
    saveSignupProfile('me@gmail.com', { userId: 'routy01', countryCode: 'jp', ageBand: '20s' });
    expect(readSignupProfile('other@gmail.com')).toBeNull();
  });

  it('저장된 값이 없으면 이번 탭의 가입 기록에서 찾되, 다른 사람 기록은 쓰지 않는다', () => {
    const w = (globalThis as unknown as { window: { sessionStorage: ReturnType<typeof fakeStorage> } }).window;
    w.sessionStorage.setItem('routy.draftSignup', JSON.stringify({ email: 'me@gmail.com', userId: 'routy01', countryCode: 'kr', ageBand: '30s' }));
    expect(readSignupProfile('me@gmail.com')).toEqual({ userId: 'routy01', countryCode: 'kr', ageBand: '30s' });
    expect(readSignupProfile('other@gmail.com')).toBeNull();
  });

  it('저장소가 막혀 있어도 오류 없이 null', () => {
    (globalThis as unknown as { window: unknown }).window = {
      localStorage: { getItem: () => { throw new Error('blocked'); }, setItem: () => { throw new Error('blocked'); } },
      sessionStorage: { getItem: () => { throw new Error('blocked'); } },
    };
    expect(() => saveSignupProfile('me@gmail.com', { userId: 'a', countryCode: 'jp', ageBand: '20s' })).not.toThrow();
    expect(readSignupProfile('me@gmail.com')).toBeNull();
  });
});
