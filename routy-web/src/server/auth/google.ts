/**
 * Google 로그인(서버). 브라우저가 받은 인가 코드(code)를 Google 에 보내 확인된 이메일을 얻는다.
 * 시크릿은 서버에서만 쓴다.
 *
 * 환경변수:
 *   NEXT_PUBLIC_GOOGLE_CLIENT_ID  클라이언트 ID(공개 값, 화면과 같이 씀)
 *   GOOGLE_CLIENT_SECRET          클라이언트 시크릿(서버 전용)
 *
 * id_token 은 Google 토큰 주소에서 HTTPS 로 직접 받은 값이라 서명 확인 대신
 * 발급자·대상(aud)·만료·이메일 확인 여부만 검사한다 (OpenID Connect Core 3.1.3.7).
 */

const TOKEN_URL = 'https://oauth2.googleapis.com/token';
const ISSUERS = ['accounts.google.com', 'https://accounts.google.com'];
const LOCALES = ['ko', 'en', 'ja', 'zh-CN'];

export interface GoogleConfig {
  clientId: string;
  clientSecret: string;
}

export function googleConfig(): GoogleConfig | null {
  const clientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID?.trim() ?? '';
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim() ?? '';
  return clientId && clientSecret ? { clientId, clientSecret } : null;
}

/** 돌아올 주소는 이 사이트 자신의 /{언어}/auth/google/callback 만 받는다. */
export function isAllowedRedirect(redirectUri: unknown, siteOrigin: string): redirectUri is string {
  if (typeof redirectUri !== 'string') return false;
  let url: URL;
  try {
    url = new URL(redirectUri);
  } catch {
    return false;
  }
  return (
    url.origin === siteOrigin &&
    LOCALES.some((locale) => url.pathname === `/${locale}/auth/google/callback`) &&
    !url.search &&
    !url.hash
  );
}

/** id_token 내용 검사. 통과하면 소문자 이메일, 아니면 null */
export function emailFromIdToken(idToken: unknown, clientId: string, now = Date.now()): string | null {
  if (typeof idToken !== 'string') return null;
  const part = idToken.split('.')[1];
  if (!part) return null;
  let claims: Record<string, unknown>;
  try {
    claims = JSON.parse(Buffer.from(part, 'base64url').toString('utf8'));
  } catch {
    return null;
  }
  const { iss, aud, exp, email, email_verified: verified } = claims;
  if (
    !ISSUERS.includes(String(iss)) ||
    aud !== clientId ||
    typeof exp !== 'number' ||
    exp * 1000 < now ||
    verified !== true ||
    typeof email !== 'string' ||
    !email.includes('@')
  ) {
    return null;
  }
  return email.trim().toLowerCase();
}

/** 인가 코드 → 확인된 이메일. Google 이 거절하거나 내용이 맞지 않으면 null */
export async function exchangeCode(config: GoogleConfig, code: string, redirectUri: string): Promise<string | null> {
  let response: Response;
  try {
    response = await fetch(TOKEN_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: config.clientId,
        client_secret: config.clientSecret,
        redirect_uri: redirectUri,
        grant_type: 'authorization_code',
      }),
      signal: AbortSignal.timeout(8000),
    });
  } catch {
    console.error('[google] token request failed');
    return null;
  }
  const data = (await response.json().catch(() => null)) as { id_token?: unknown; error?: unknown } | null;
  if (!response.ok) {
    // 코드 재사용·만료, 돌아올 주소 불일치 등. 코드·토큰은 남기지 않고 오류 이름만 남긴다.
    console.error('[google] token exchange rejected:', response.status, data?.error);
    return null;
  }
  return emailFromIdToken(data?.id_token, config.clientId);
}
