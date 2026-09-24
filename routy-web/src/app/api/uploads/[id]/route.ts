import { getUpload } from '@/server/reviewStore';

/** 업로드된 이미지를 그대로 돌려준다. */
export const dynamic = 'force-dynamic';

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const upload = getUpload(id);

  if (!upload) return new Response('not found', { status: 404 });

  return new Response(new Uint8Array(upload.bytes), {
    headers: {
      'Content-Type': upload.contentType,
      'Cache-Control': 'no-store',
    },
  });
}
