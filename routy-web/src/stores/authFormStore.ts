import { create } from 'zustand';
import { DEFAULT_COUNTRY } from '@/i18n/types';

/**
 * 언어를 바꾸면 /en/signup -> /ja/signup 으로 라우트가 바뀌고 페이지 컴포넌트가 다시 마운트된다.
 * 그때 react-hook-form 의 내부 state 는 사라지므로, 치고 있던 값은 여기에 들고 있는다.
 * 모듈 단위 스토어라 클라이언트 내비게이션에서는 살아남는다.
 */

export interface SignupDraft {
  userId: string;
  password: string;
  countryCode: string;
  ageBand: string;
}

export interface LoginDraft {
  userId: string;
  password: string;
  remember: boolean;
}

interface AuthFormState {
  signup: SignupDraft;
  login: LoginDraft;
  setSignupField: <K extends keyof SignupDraft>(field: K, value: SignupDraft[K]) => void;
  setLoginField: <K extends keyof LoginDraft>(field: K, value: LoginDraft[K]) => void;
  resetSignup: () => void;
  resetLogin: () => void;
}

const EMPTY_SIGNUP: SignupDraft = {
  userId: '',
  password: '',
  countryCode: DEFAULT_COUNTRY,
  ageBand: '',
};

const EMPTY_LOGIN: LoginDraft = { userId: '', password: '', remember: false };

export const useAuthFormStore = create<AuthFormState>((set) => ({
  signup: { ...EMPTY_SIGNUP },
  login: { ...EMPTY_LOGIN },

  setSignupField: (field, value) =>
    set((state) => ({ signup: { ...state.signup, [field]: value } })),

  setLoginField: (field, value) => set((state) => ({ login: { ...state.login, [field]: value } })),

  resetSignup: () => set({ signup: { ...EMPTY_SIGNUP } }),
  resetLogin: () => set({ login: { ...EMPTY_LOGIN } }),
}));
