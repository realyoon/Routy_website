import { NextResponse } from 'next/server';

/** API 오류는 화면이 code 로 문구를 고를 수 있게 { code } 로 통일한다(FastAPI 백엔드와 같은 모양). */
export const fail = (status: number, code: string) => NextResponse.json({ code }, { status });

export async function readJson(request: Request): Promise<Record<string, unknown> | null> {
  try {
    const data: unknown = await request.json();
    return data && typeof data === 'object' && !Array.isArray(data) ? (data as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}
