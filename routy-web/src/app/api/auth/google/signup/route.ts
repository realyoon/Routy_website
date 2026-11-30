import { NextResponse } from 'next/server';
import { fail, readJson } from '@/server/auth/respond';
import { issueSession } from '@/server/auth/session';
import { authSecret, readToken } from '@/server/auth/signedToken';

/**
 * Google 가입 마무리. body: { signup_token, username, country, language, age_group, skin_type,
 *                              sensitivity, avoided_ingredients, agreements }
 *
 * 입력값과 필수 동의를 검사한 뒤 로그인 토큰을 준다.
 * 아직 계정 DB 가 없어서 가입 정보는 서버에 저장되지 않는다(일반 회원가입 화면과 같은 데모 단계).
 * 그래서 아이디 중복(USERNAME_TAKEN)도 지금은 검사하지 못한다.
 *
 * 오류 code: INVALID_SIGNUP_TOKEN · VALIDATION_ERROR · CONSENT_REQUIRED
 */

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const COUNTRIES = ['JP', 'CN', 'TW', 'HK', 'KR', 'US', 'OTHER'];
const LANGUAGES = ['ko', 'en', 'ja', 'zh-CN', 'zh-TW'];
const AGE_GROUPS = ['teens', '20s', '30s', '40s', '50plus'];
const SKIN_TYPES = ['DRY', 'OILY', 'COMBINATION', 'NORMAL'];
const SENSITIVITIES = ['NONE', 'SOMETIMES', 'OFTEN'];

const isStringList = (value: unknown): value is string[] =>
  Array.isArray(value) && value.length <= 20 && value.every((v) => typeof v === 'string' && v.trim().length > 0 && v.length <= 40);

export async function POST(request: Request) {
  const secret = authSecret();
  if (!secret) return fail(503, 'GOOGLE_NOT_CONFIGURED');

  const body = await readJson(request);
  const token = readToken(secret, body?.signup_token, 'google_signup');
  if (!token || Date.now() > token.exp || typeof token.e !== 'string') return fail(400, 'INVALID_SIGNUP_TOKEN');

  const username = typeof body?.username === 'string' ? body.username.trim().toLowerCase() : '';
  const skinType = body?.skin_type ?? null;
  const sensitivity = body?.sensitivity ?? 'NONE';
  const avoided = body?.avoided_ingredients ?? [];
  if (
    !/^[a-z0-9]{4,20}$/.test(username) ||
    !COUNTRIES.includes(String(body?.country)) ||
    !LANGUAGES.includes(String(body?.language)) ||
    !AGE_GROUPS.includes(String(body?.age_group)) ||
    (skinType !== null && !SKIN_TYPES.includes(String(skinType))) ||
    !SENSITIVITIES.includes(String(sensitivity)) ||
    !isStringList(avoided)
  ) {
    return fail(422, 'VALIDATION_ERROR');
  }

  const agreements = (body?.agreements ?? {}) as Record<string, unknown>;
  const hasSensitiveInfo = avoided.length > 0 || sensitivity !== 'NONE';
  const required = ['terms', 'privacy', 'age_over_14', ...(hasSensitiveInfo ? ['sensitive_info'] : [])];
  if (!required.every((key) => agreements[key] === true)) return fail(400, 'CONSENT_REQUIRED');

  // 내 정보 화면에 보여 줄 아이디·국가·나이대를 로그인 토큰에 함께 담는다 (계정 DB 가 없어서).
  const session = issueSession(secret, token.e, Date.now(), {
    username,
    country: String(body?.country).toLowerCase(),
    ageGroup: String(body?.age_group),
  });
  return NextResponse.json({ ...session, email: token.e, username });
}
