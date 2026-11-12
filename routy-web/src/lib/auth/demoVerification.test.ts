import { describe, expect, it } from 'vitest';
import {
  formatMmSs,
  getRemainingSec,
  getResendRemainingSec,
  sanitizeCode,
} from './demoVerification';

const SENT = 1_000_000;
const after = (sec: number) => SENT + sec * 1000;

describe('getRemainingSec', () => {
  it('남은 초를 올림해서 돌려주고 0 아래로 내려가지 않는다', () => {
    expect(getRemainingSec(SENT, after(0))).toBe(600);
    expect(getRemainingSec(SENT, after(599.2))).toBe(1);
    expect(getRemainingSec(SENT, after(700))).toBe(0);
    expect(getRemainingSec(null, after(0))).toBe(0);
  });
});

describe('getResendRemainingSec', () => {
  it('발송 후 60초 동안 남은 초를 돌려준다', () => {
    expect(getResendRemainingSec(SENT, after(0))).toBe(60);
    expect(getResendRemainingSec(SENT, after(59.5))).toBe(1);
    expect(getResendRemainingSec(SENT, after(60))).toBe(0);
    expect(getResendRemainingSec(null, after(0))).toBe(0);
  });
});

describe('formatMmSs', () => {
  it('mm:ss 로 바꾼다', () => {
    expect(formatMmSs(600)).toBe('10:00');
    expect(formatMmSs(61)).toBe('01:01');
    expect(formatMmSs(59)).toBe('00:59');
    expect(formatMmSs(0)).toBe('00:00');
  });
});

describe('sanitizeCode', () => {
  it('숫자만 남기고 6자로 자른다', () => {
    expect(sanitizeCode('12a3 45678')).toBe('123456');
  });
});
