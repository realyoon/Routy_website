import { create } from 'zustand';
import { sanitizeCode } from '@/lib/auth/demoVerification';

/**
 * 회원가입 이메일 인증 상태. 코드 확인은 백엔드가 하고, 여기에는 그 결과만 남긴다.
 * 언어를 바꾸면 회원가입 페이지가 다시 마운트되므로 인증 진행 상태는 컴포넌트가 아니라 여기에 둔다.
 */

export type VerifyStatus = 'idle' | 'sent' | 'verified' | 'failed' | 'expired';

interface EmailVerifyState {
  email: string;
  status: VerifyStatus;
  /** 마지막 발송 시각(Date.now() 밀리초). 발송 전이면 null */
  sentAt: number | null;
  code: string;
  /** 발송 때 서버가 준 확인용 토큰. 코드를 확인할 때 같이 보낸다. */
  token: string;
  /** 인증에 성공했으면 무시한다(잠금). 그 외에는 이메일이 바뀌었으니 진행 상태를 전부 비운다. */
  setEmail: (value: string) => void;
  markSent: (now: number, token: string) => void;
  /** 발송한 뒤 입력 중일 때만 받는다. 숫자 6자로 다듬어 저장한다. */
  setCode: (value: string) => void;
  /** 백엔드 확인 결과를 반영한다. 발송한 뒤 입력 중(sent)일 때만 받는다. */
  finishCheck: (result: 'success' | 'wrong' | 'expired') => void;
  expire: () => void;
  reset: () => void;
}

const initial = {
  email: '',
  status: 'idle' as VerifyStatus,
  sentAt: null as number | null,
  code: '',
  token: '',
};

export const useEmailVerifyStore = create<EmailVerifyState>((set, get) => ({
  ...initial,
  setEmail: (value) => {
    if (get().status === 'verified') return;
    set({ email: value, status: 'idle', sentAt: null, code: '', token: '' });
  },
  markSent: (now, token) => set({ status: 'sent', sentAt: now, code: '', token }),
  setCode: (value) => {
    if (get().status !== 'sent') return;
    set({ code: sanitizeCode(value) });
  },
  finishCheck: (result) => {
    if (get().status !== 'sent') return;
    // 한 번이라도 틀리면 failed 로 잠긴다. 다시 하려면 재발송(markSent)해야 한다.
    set({ status: result === 'success' ? 'verified' : result === 'wrong' ? 'failed' : 'expired' });
  },
  expire: () => {
    if (get().status === 'sent') set({ status: 'expired' });
  },
  reset: () => set({ ...initial }),
}));

export const selectIsVerified = (s: EmailVerifyState) => s.status === 'verified';
export const selectIsCodeLocked = (s: EmailVerifyState) =>
  s.status === 'verified' || s.status === 'failed' || s.status === 'expired';
