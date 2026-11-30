import { NextResponse } from 'next/server';
import { currentUser } from '@/server/auth/currentUser';

/**
 * 내 정보. 로그인 토큰(Authorization: Bearer)에 담긴 값을 그대로 돌려준다.
 * 아이디·국가·나이대는 Google 가입 마무리 때 받은 값이라, 로그인 화면으로 다시 로그인하면 비어 있다(계정 DB 가 없어서).
 * 401 로그인 안 함
 */

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const user = currentUser(request);
  if (!user) return NextResponse.json({ code: 'LOGIN_REQUIRED' }, { status: 401 });
  return NextResponse.json({
    email: user.email,
    username: user.username ?? null,
    country: user.country ?? null,
    ageGroup: user.ageGroup ?? null,
  });
}
