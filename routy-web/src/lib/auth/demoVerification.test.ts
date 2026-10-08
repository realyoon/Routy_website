import { describe, expect, it } from 'vitest';
import {
  checkDemoCode,
  formatMmSs,
  getRemainingSec,
  getResendRemainingSec,
  sanitizeCode,
} from './demoVerification';

const SENT = 1_000_000;
const after = (sec: number) => SENT + sec * 1000;

describe('checkDemoCode', () => {
  it('유효시간 안에 맞는 코드면 success — 정확히 600초까지 유효', () => {
    expect(checkDemoCode('123456', SENT, after(0))).toBe('success');
    expect(checkDemoCode('123456', SENT, after(600))).toBe('success');
  });

  it('600초를 넘으면 expired', () => {
    expect(checkDemoCode('123456', SENT, after(600.001))).toBe('expired');
  });

  it('코드가 틀리면 wrong', () => {
    expect(checkDemoCode('654321', SENT, after(10))).toBe('wrong');
  });

  it('발송한 적이 없으면 expired', () => {
    expect(checkDemoCode('123456', null, after(0))).toBe('expired');
  });

  it('만료 판정이 먼저다 — 만료 + 틀린 코드는 expired', () => {
    expect(checkDemoCode('654321', SENT, after(700))).toBe('expired');
  });
});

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
