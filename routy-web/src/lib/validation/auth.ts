import { z } from 'zod';
import type { AuthErrorKey } from '@/i18n/types';

/*
 * 서버가 없으므로 화면에 보여주기 위한 검사만 한다.
 * message 에는 문구가 아니라 번역 키를 넣고, 화면에서 auth.errors[key] 로 바꿔 쓴다.
 */

export const MAX_CUSTOM_AVOIDED = 10;
export const CUSTOM_AVOIDED_MIN = 2;
export const CUSTOM_AVOIDED_MAX = 40;

/** zod 의 내장 email 구현에 기대지 않는다. 버전이 올라가도 결과가 변하지 않게. */
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const key = (value: AuthErrorKey) => value;

export const emailSchema = z
  .string()
  .trim()
  .min(1, { message: key('emailRequired') })
  .regex(EMAIL_PATTERN, { message: key('emailInvalid') });

/**
 * 아이디. 있는지만 본다. 로그인과 회원가입이 같은 규칙을 쓴다.
 * 형식을 걸면 데모 계정(qwer)처럼 짧은 아이디가 막힌다.
 */
export const userIdSchema = z.string().trim().min(1, { message: key('userIdRequired') });

/** 8자 이상, 영문 대문자·숫자·특수문자(ASCII 기호) 각각 1자 이상. 소문자는 선택. */
export const passwordSchema = z
  .string()
  .min(8, { message: key('passwordTooShort') })
  .refine((v) => /[A-Z]/.test(v) && /[0-9]/.test(v) && /[!-\/:-@\[-`{-~]/.test(v), {
    message: key('passwordRule'),
  });

export const customAvoidedItemSchema = z
  .string()
  .trim()
  .min(CUSTOM_AVOIDED_MIN, { message: key('customTooShort') })
  .max(CUSTOM_AVOIDED_MAX, { message: key('customTooLong') });

export const customAvoidedListSchema = z
  .array(customAvoidedItemSchema)
  .max(MAX_CUSTOM_AVOIDED, { message: key('customTooMany') })
  .refine((list) => new Set(list).size === list.length, {
    message: key('customDuplicate'),
  });

/** 회원가입 폼. 가입은 아이디로 받는다. 온보딩 값은 전부 선택 사항이라 검사하지 않는다. */
export const signupSchema = z.object({
  userId: userIdSchema,
  password: passwordSchema,
  countryCode: z.string().min(1, { message: key('countryRequired') }),
  ageBand: z.string().min(1, { message: key('ageBandRequired') }),
});

/**
 * Google 가입 마무리 폼. 이메일·비밀번호는 받지 않는다(Google 이 확인한 이메일을 쓴다).
 * 이 아이디는 바로 백엔드에 저장되므로 백엔드 규칙(영문 소문자·숫자 4~20자)을 미리 맞춘다.
 * 대문자는 백엔드가 소문자로 바꿔 저장하므로 여기서도 소문자로 바꿔서 본다.
 */
export const googleSignupSchema = z.object({
  userId: z
    .string()
    .trim()
    .toLowerCase()
    .min(1, { message: key('userIdRequired') })
    .regex(/^[a-z0-9]{4,20}$/, { message: key('userIdRule') }),
  countryCode: z.string().min(1, { message: key('countryRequired') }),
  ageBand: z.string().min(1, { message: key('ageBandRequired') }),
});

export type GoogleSignupFormValues = z.infer<typeof googleSignupSchema>;

/**
 * 로그인 폼. 아이디와 비밀번호가 있는지만 본다.
 *
 * 아이디는 형식을 따지지 않는다. 형식 검사를 걸면 데모 계정(qwer)처럼 짧은 아이디가 막힌다.
 * 비밀번호도 가입 규칙을 다시 들이대지 않는다. 예전 비밀번호로 못 들어오기 때문이다.
 * 값이 맞는지는 스키마가 아니라 제출 핸들러에서 확인한다.
 */
export const loginSchema = z.object({
  userId: userIdSchema,
  password: z.string().min(1, { message: key('passwordRequired') }),
});

/** 비밀번호 확인 칸의 상태. 아직 비어 있으면 null 이라 아무 표시도 하지 않는다. */
export type PasswordConfirmState = 'match' | 'mismatch' | null;

/**
 * 비밀번호와 비밀번호 확인이 같은지. 입력하는 동안 바로바로 다시 계산한다.
 * 화면 표시용이며 제출을 막지는 않는다.
 */
export function getPasswordConfirmState(password: string, confirm: string): PasswordConfirmState {
  if (confirm === '') return null;
  return confirm === password ? 'match' : 'mismatch';
}

export type SignupFormValues = z.infer<typeof signupSchema>;
export type LoginFormValues = z.infer<typeof loginSchema>;

/**
 * 기타 성분을 칩으로 추가하기 전에 한 번 거른다.
 * 통과하면 null, 걸리면 번역 키를 돌려준다.
 */
export function checkCustomAvoided(existing: string[], candidate: string): AuthErrorKey | null {
  const parsed = customAvoidedItemSchema.safeParse(candidate);
  if (!parsed.success) {
    return parsed.error.issues[0].message as AuthErrorKey;
  }
  if (existing.includes(parsed.data)) return 'customDuplicate';
  if (existing.length >= MAX_CUSTOM_AVOIDED) return 'customTooMany';
  return null;
}

/** 회원가입 비밀번호 규칙을 만족하는지. passwordSchema 와 같은 판정을 쓴다. */
export function isPasswordValid(value: string): boolean {
  return passwordSchema.safeParse(value).success;
}
