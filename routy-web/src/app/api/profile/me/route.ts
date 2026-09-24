import { NextResponse } from 'next/server';
import { getProfile } from '@/server/reviewStore';

/**
 * 로그인한 사용자의 프로필.
 * 인증이 아직 없어서 저장소에 있는 한 명을 그대로 돌려준다.
 * 프로필을 등록하지 않은 사용자는 profile 이 null 로 내려간다.
 */
export const dynamic = 'force-dynamic';

export async function GET() {
  return NextResponse.json({ profile: getProfile() });
}
