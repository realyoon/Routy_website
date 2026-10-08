/**
 * 서버가 없어 클라이언트에서 값만 비교하는 임시 구현. 진짜 인증 아님. 백엔드 연동 시 삭제.
 *
 * demoAccount.ts 와 같은 성격이다. 실제 메일은 보내지 않고, 고정 코드와 시간만 비교한다.
 * 시각(now, sentAt)은 전부 밀리초(Date.now())이고, 테스트에서 고정할 수 있게 항상 인자로 받는다.
 */

export const DEMO_VERIFICATION_CODE = '123456';
export const CODE_TTL_SEC = 600;
export const RESEND_COOLDOWN_SEC = 60;

const CODE_LENGTH = 6;

/** 기준 시각부터 limitSec 까지 남은 초. 올림하고 0 아래로 내려가지 않는다. */
function remainingSec(sentAt: number | null, now: number, limitSec: number): number {
  if (sentAt === null) return 0;
  const left = (sentAt + limitSec * 1000 - now) / 1000;
  return left > 0 ? Math.ceil(left) : 0;
}

/** 만료까지 남은 초. sentAt 이 null 이면 0 */
export function getRemainingSec(sentAt: number | null, now: number): number {
  return remainingSec(sentAt, now, CODE_TTL_SEC);
}

/** 재발송까지 남은 초. sentAt 이 null 이면 0 */
export function getResendRemainingSec(sentAt: number | null, now: number): number {
  return remainingSec(sentAt, now, RESEND_COOLDOWN_SEC);
}

/** 남은 초를 mm:ss 로 (예: 600 → '10:00', 59 → '00:59') */
export function formatMmSs(sec: number): string {
  const safe = Math.max(0, Math.floor(sec));
  const mm = String(Math.floor(safe / 60)).padStart(2, '0');
  const ss = String(safe % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}

/** 숫자만 남기고 최대 6자로 자른다 */
export function sanitizeCode(input: string): string {
  return input.replace(/\D/g, '').slice(0, CODE_LENGTH);
}

/**
 * 'success' | 'wrong' | 'expired' 를 돌려준다. 만료 판정이 먼저다. sentAt 이 null 이면 'expired'
 * 정확히 600초까지는 유효하고, 600초를 넘으면 expired.
 */
export function checkDemoCode(
  code: string,
  sentAt: number | null,
  now: number,
): 'success' | 'wrong' | 'expired' {
  if (sentAt === null || now - sentAt > CODE_TTL_SEC * 1000) return 'expired';
  return code === DEMO_VERIFICATION_CODE ? 'success' : 'wrong';
}
