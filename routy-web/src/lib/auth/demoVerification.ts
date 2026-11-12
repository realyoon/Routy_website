/**
 * 이메일 인증 칸의 화면용 도우미(남은 시간·코드 다듬기). 코드가 맞는지는 백엔드가 판단한다.
 * 시간 값은 백엔드 규칙(코드 10분, 재발송 60초)과 맞춘다.
 * 시각(now, sentAt)은 전부 밀리초(Date.now())이고, 테스트에서 고정할 수 있게 항상 인자로 받는다.
 */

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

