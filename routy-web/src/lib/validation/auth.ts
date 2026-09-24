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

/** 8자 이상, 영문과 숫자 각각 1자 이상 */
export const passwordSchema = z
  .string()
  .min(8, { message: key('passwordTooShort') })
  .refine((value) => /[A-Za-z]/.test(value) && /[0-9]/.test(value), {
    message: key('passwordNeedsLetterAndDigit'),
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

/** 회원가입 폼. 온보딩 값은 전부 선택 사항이라 검사하지 않는다. */
export const signupSchema = z.object({
  email: emailSchema,
  password: passwordSchema,
  countryCode: z.string().min(1, { message: key('countryRequired') }),
  ageBand: z.string().min(1, { message: key('ageBandRequired') }),
});

/**
 * 로그인 폼. 비밀번호는 있는지만 본다.
 * 이미 만든 비밀번호에 가입 규칙을 다시 들이대면 예전 비밀번호로 못 들어온다.
 */
export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, { message: key('passwordRequired') }),
});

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
