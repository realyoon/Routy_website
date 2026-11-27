import { describe, expect, it } from 'vitest';
import { buildGoogleAuthUrl, EMPTY_GOOGLE_DRAFT, googleRedirectUri, makeState, parseGoogleDraft } from './google';

describe('buildGoogleAuthUrl', () => {
  it('코드 방식으로 이메일만 묻고, state 와 돌아올 주소를 그대로 싣는다', () => {
    const redirect = googleRedirectUri('http://localhost:3000', 'ja');
    const url = new URL(buildGoogleAuthUrl('client-1', redirect, 'abc'));
    expect(url.origin + url.pathname).toBe('https://accounts.google.com/o/oauth2/v2/auth');
    expect(url.searchParams.get('client_id')).toBe('client-1');
    expect(url.searchParams.get('redirect_uri')).toBe('http://localhost:3000/ja/auth/google/callback');
    expect(url.searchParams.get('response_type')).toBe('code');
    expect(url.searchParams.get('scope')).toBe('openid email profile');
    expect(url.searchParams.get('state')).toBe('abc');
  });
});

describe('makeState', () => {
  it('32자 16진수이고 매번 다르다', () => {
    const a = makeState();
    expect(a).toMatch(/^[0-9a-f]{32}$/);
    expect(makeState()).not.toBe(a);
  });
});

describe('parseGoogleDraft', () => {
  it('비었거나 깨진 값은 빈 초안', () => {
    expect(parseGoogleDraft(null)).toEqual(EMPTY_GOOGLE_DRAFT);
    expect(parseGoogleDraft('{oops')).toEqual(EMPTY_GOOGLE_DRAFT);
    expect(parseGoogleDraft('"text"')).toEqual(EMPTY_GOOGLE_DRAFT);
  });

  it('맞는 코드만 남기고 나머지는 버린다', () => {
    const draft = parseGoogleDraft(
      JSON.stringify({
        userId: 'routy01',
        countryCode: 'kr',
        ageBand: '99s',
        skinType: 'OILY',
        isSensitive: 'yes',
        presetAvoided: ['fragrance', 'poison'],
        customAvoided: ['병풀', 3],
      }),
    );
    expect(draft).toEqual({
      userId: 'routy01',
      countryCode: 'kr',
      ageBand: '',
      skinType: 'OILY',
      isSensitive: false,
      presetAvoided: ['fragrance'],
      customAvoided: ['병풀'],
    });
  });
});
