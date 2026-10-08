import { describe, expect, it } from 'vitest';
import {
  checkCustomAvoided,
  customAvoidedListSchema,
  emailSchema,
  getPasswordConfirmState,
  isPasswordValid,
  loginSchema,
  passwordSchema,
  signupSchema,
} from './auth';
import { isDemoAccount } from '../auth/demoAccount';

/** 첫 번째 오류의 번역 키만 꺼낸다. */
const firstIssue = (result: { success: boolean; error?: { issues: { message: string }[] } }) =>
  result.success ? null : result.error!.issues[0].message;

describe('이메일', () => {
  it('형식이 맞으면 통과한다', () => {
    for (const value of ['a@b.co', 'name@email.com', 'first.last@sub.example.co.kr']) {
      expect(emailSchema.safeParse(value).success).toBe(true);
    }
  });

  it('비어 있으면 emailRequired', () => {
    expect(firstIssue(emailSchema.safeParse(''))).toBe('emailRequired');
    expect(firstIssue(emailSchema.safeParse('   '))).toBe('emailRequired');
  });

  it('형식이 틀리면 emailInvalid', () => {
    for (const value of ['name', 'name@', '@email.com', 'name@email', 'a b@email.com']) {
      expect(firstIssue(emailSchema.safeParse(value))).toBe('emailInvalid');
    }
  });

  it('앞뒤 공백은 다듬어서 통과시킨다', () => {
    const parsed = emailSchema.safeParse('  name@email.com  ');
    expect(parsed.success).toBe(true);
    if (parsed.success) expect(parsed.data).toBe('name@email.com');
  });
});

describe('비밀번호 경계값', () => {
  it('7자는 짧고 8자는 통과한다', () => {
    expect(firstIssue(passwordSchema.safeParse('Routy2!'))).toBe('passwordTooShort');
    expect(passwordSchema.safeParse('Routy20!').success).toBe(true);
  });

  it('대문자·숫자·특수문자 중 하나라도 없으면 passwordRule', () => {
    expect(firstIssue(passwordSchema.safeParse('routy2026!'))).toBe('passwordRule');
    expect(firstIssue(passwordSchema.safeParse('RoutyRouty!'))).toBe('passwordRule');
    expect(firstIssue(passwordSchema.safeParse('Routy2026'))).toBe('passwordRule');
    expect(firstIssue(passwordSchema.safeParse('12345678'))).toBe('passwordRule');
  });

  it('소문자는 없어도 통과한다', () => {
    expect(passwordSchema.safeParse('ROUTY2026!').success).toBe(true);
  });

  it('isPasswordValid 는 passwordSchema 와 같은 판정을 낸다', () => {
    for (const value of ['Routy20!', 'Routy2!', 'routy2026!', 'Routy2026', 'ROUTY2026!', '12345678']) {
      expect(isPasswordValid(value)).toBe(passwordSchema.safeParse(value).success);
    }
  });
});

describe('폼 스키마', () => {
  it('회원가입은 국가와 나이대가 비면 걸린다', () => {
    const result = signupSchema.safeParse({
      userId: 'routy01',
      password: 'Routy2026!',
      countryCode: 'jp',
      ageBand: '',
    });
    expect(firstIssue(result)).toBe('ageBandRequired');
  });

  it('회원가입은 온보딩 값을 요구하지 않는다', () => {
    expect(
      signupSchema.safeParse({
        userId: 'routy01',
        password: 'Routy2026!',
        countryCode: 'jp',
        ageBand: '20s',
      }).success,
    ).toBe(true);
  });

  it('회원가입은 아이디로 받는다 — 비면 userIdRequired, 이메일 형식은 요구하지 않는다', () => {
    const base = { password: 'Routy2026!', countryCode: 'jp', ageBand: '20s' };
    expect(firstIssue(signupSchema.safeParse({ ...base, userId: '   ' }))).toBe('userIdRequired');
    expect(signupSchema.safeParse({ ...base, userId: 'qwer' }).success).toBe(true);
    expect(signupSchema.safeParse({ ...base, email: 'name@email.com' }).success).toBe(false);
  });

  it('로그인은 아이디와 비밀번호가 있는지만 본다', () => {
    expect(loginSchema.safeParse({ userId: 'qwer', password: 'x' }).success).toBe(true);
    expect(firstIssue(loginSchema.safeParse({ userId: '', password: 'x' }))).toBe('userIdRequired');
    expect(firstIssue(loginSchema.safeParse({ userId: 'qwer', password: '' }))).toBe(
      'passwordRequired',
    );
  });

  it('로그인 아이디는 이메일 형식을 요구하지 않는다', () => {
    // 데모 계정처럼 이메일이 아닌 아이디도 통과해야 한다.
    expect(loginSchema.safeParse({ userId: 'qwer', password: '12345' }).success).toBe(true);
  });
});

describe('비밀번호 확인', () => {
  it('확인 칸이 비어 있으면 아무 표시도 하지 않는다', () => {
    expect(getPasswordConfirmState('abc12345', '')).toBeNull();
    expect(getPasswordConfirmState('', '')).toBeNull();
  });

  it('같으면 match, 한 글자라도 다르면 mismatch', () => {
    expect(getPasswordConfirmState('abc12345', 'abc12345')).toBe('match');
    expect(getPasswordConfirmState('abc12345', 'abc1234')).toBe('mismatch');
    expect(getPasswordConfirmState('abc12345', 'abc123456')).toBe('mismatch');
    expect(getPasswordConfirmState('', 'a')).toBe('mismatch');
  });

  it('대소문자와 공백도 구분한다', () => {
    expect(getPasswordConfirmState('Abc12345', 'abc12345')).toBe('mismatch');
    expect(getPasswordConfirmState('abc12345', 'abc12345 ')).toBe('mismatch');
  });
});

describe('데모 계정', () => {
  it('아이디와 비밀번호가 모두 맞아야 통과한다', () => {
    expect(isDemoAccount('qwer', 'Routy2026!')).toBe(true);
    expect(isDemoAccount('qwer', 'Routy2026')).toBe(false);
    expect(isDemoAccount('qwe', 'Routy2026!')).toBe(false);
    expect(isDemoAccount('', '')).toBe(false);
  });

  it('아이디의 앞뒤 공백은 무시한다', () => {
    expect(isDemoAccount('  qwer  ', 'Routy2026!')).toBe(true);
  });

  it('비밀번호는 공백까지 그대로 비교한다', () => {
    expect(isDemoAccount('qwer', ' Routy2026! ')).toBe(false);
  });
});

describe('직접 입력 성분', () => {
  it('2자 미만과 40자 초과를 거른다', () => {
    expect(checkCustomAvoided([], 'a')).toBe('customTooShort');
    expect(checkCustomAvoided([], 'ab')).toBeNull();
    expect(checkCustomAvoided([], 'a'.repeat(40))).toBeNull();
    expect(checkCustomAvoided([], 'a'.repeat(41))).toBe('customTooLong');
  });

  it('공백만 있는 값은 짧은 것으로 본다', () => {
    expect(checkCustomAvoided([], '   ')).toBe('customTooShort');
  });

  it('중복을 막는다. 공백을 다듬은 뒤 비교한다', () => {
    expect(checkCustomAvoided(['라놀린'], '라놀린')).toBe('customDuplicate');
    expect(checkCustomAvoided(['라놀린'], '  라놀린  ')).toBe('customDuplicate');
    expect(checkCustomAvoided(['라놀린'], '레티놀')).toBeNull();
  });

  it('10개까지만 받는다', () => {
    const nine = Array.from({ length: 9 }, (_, i) => `성분${i}`);
    expect(checkCustomAvoided(nine, '성분9')).toBeNull();

    const ten = Array.from({ length: 10 }, (_, i) => `성분${i}`);
    expect(checkCustomAvoided(ten, '성분10')).toBe('customTooMany');
  });

  it('목록 스키마도 중복과 개수를 막는다', () => {
    expect(customAvoidedListSchema.safeParse(['라놀린', '레티놀']).success).toBe(true);
    expect(firstIssue(customAvoidedListSchema.safeParse(['라놀린', '라놀린']))).toBe(
      'customDuplicate',
    );
    expect(
      firstIssue(customAvoidedListSchema.safeParse(Array.from({ length: 11 }, (_, i) => `성분${i}`))),
    ).toBe('customTooMany');
  });
});
