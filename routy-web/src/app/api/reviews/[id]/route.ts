import { NextResponse } from 'next/server';
import { currentUserEmail } from '@/server/auth/currentUser';
import { deleteReview } from '@/server/reviewStore';

/**
 * 후기 삭제. 로그인한 작성자 본인만 지울 수 있다.
 * 401 로그인 안 함 · 404 없는 후기 · 403 남의 후기(또는 로그인 없이 쓴 후기)
 */

export const dynamic = 'force-dynamic';

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const email = currentUserEmail(request);
  if (!email) return NextResponse.json({ error: 'login required' }, { status: 401 });

  const { id } = await params;
  const result = deleteReview(id, email);
  if (result === 'notFound') return NextResponse.json({ error: 'not found' }, { status: 404 });
  if (result === 'forbidden') return NextResponse.json({ error: 'not your review' }, { status: 403 });
  return new NextResponse(null, { status: 204 });
}
