import { NextResponse } from 'next/server';
import { MAX_PHOTO_MB, isPhotoTooLarge } from '@/lib/app/reviewRules';
import { nextUploadId, putUpload } from '@/server/reviewStore';

/**
 * 이미지 업로드. 지금은 서버 메모리에 담아 두고 /api/uploads/{id} 로 돌려준다.
 * S3 같은 실제 스토리지가 붙으면 이 파일만 바꾸면 되고, 화면은 url 만 쓰므로 영향이 없다.
 */
export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  const form = await request.formData();
  const file = form.get('file');

  if (!(file instanceof File)) {
    return NextResponse.json({ error: 'file is required' }, { status: 400 });
  }

  if (!file.type.startsWith('image/')) {
    return NextResponse.json({ error: 'image only' }, { status: 415 });
  }

  if (isPhotoTooLarge(file.size)) {
    return NextResponse.json({ error: 'too large', maxMb: MAX_PHOTO_MB }, { status: 413 });
  }

  const id = nextUploadId();
  putUpload({
    id,
    contentType: file.type,
    bytes: Buffer.from(await file.arrayBuffer()),
  });

  return NextResponse.json({ url: `/api/uploads/${id}` }, { status: 201 });
}
