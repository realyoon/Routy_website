import type { AgeBandCode, AllergenCode, CountryCode, SkinTypeCode } from '@/i18n/types';
import { clearSession, readAccessToken } from '@/lib/auth/session';
import type { CategoryKey, RankedProduct } from '@/lib/mock/appMock';

/**
 * 서버와 이야기하는 유일한 통로.
 *
 * 화면은 fetch 를 직접 부르지 않고 여기 함수만 쓴다. 엔드포인트가 정해지면
 * BASE 와 각 함수 안쪽만 바꾸면 되고 화면 코드는 건드리지 않아도 된다.
 * 인증은 FastAPI 백엔드를 부른다. 후기·제품·업로드(/api/*)는 아직 인메모리 저장소를 쓰는 임시 구현이다.
 */

const BASE = '';

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  // 로그인했으면 토큰을 붙인다. 서버는 이걸로 '내가 쓴 후기'를 구분한다.
  const token = typeof window === 'undefined' ? null : readAccessToken();
  const headers = new Headers(init?.headers);
  if (token && !headers.has('Authorization')) headers.set('Authorization', `Bearer ${token}`);

  let response: Response;
  try {
    response = await fetch(`${BASE}${path}`, { ...init, headers });
  } catch {
    // 네트워크가 끊겼거나 서버가 죽은 경우. 화면에서는 둘을 구분하지 않는다.
    throw new ApiError('network', 0);
  }

  if (!response.ok) {
    throw new ApiError(`http ${response.status}`, response.status);
  }

  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}

/* ------------------------------------------------------------- 인증 API */

/**
 * 로그인·Google 가입·내 정보는 FastAPI 백엔드(routy-backend)가 처리한다.
 * 주소는 .env.local 의 NEXT_PUBLIC_API_BASE (비우면 http://localhost:8000).
 * 메일 인증(sendVerificationEmail·verifyEmail)은 아직 이 Next.js 앱의 /api/auth/* 를 쓴다.
 */
export const API_BASE = (process.env.NEXT_PUBLIC_API_BASE ?? 'http://localhost:8000').replace(/\/$/, '');
const LOCAL_AUTH_BASE = '/api/auth';

/** 오류 응답 { code, retry_after? } 를 담는다. 네트워크 오류는 'network'. */
export class BackendError extends Error {
  constructor(
    readonly code: string,
    readonly status: number,
    /** 잠금·요청 제한일 때 다시 시도할 수 있기까지 남은 초 */
    readonly retryAfter?: number,
  ) {
    super(code);
    this.name = 'BackendError';
  }
}

async function call<T>(url: string, method: 'GET' | 'POST', body?: unknown): Promise<T> {
  const headers = new Headers();
  if (body !== undefined) headers.set('Content-Type', 'application/json');
  const token = typeof window === 'undefined' ? null : readAccessToken();
  if (token) headers.set('Authorization', `Bearer ${token}`);

  let response: Response;
  try {
    response = await fetch(url, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new BackendError('network', 0);
  }
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    const code = typeof data?.code === 'string' ? data.code : 'UNKNOWN';
    // 토큰이 만료됐거나 다른 곳에서 로그아웃됐다. 남은 로그인 기록을 지운다.
    if (response.status === 401 && token) clearSession();
    const retryAfter = typeof data?.retry_after === 'number' ? data.retry_after : undefined;
    throw new BackendError(code, response.status, retryAfter);
  }
  return data as T;
}

/** FastAPI 백엔드 호출 */
export function backend<T>(path: string, method: 'GET' | 'POST' = 'POST', body?: unknown): Promise<T> {
  return call<T>(`${API_BASE}${path}`, method, body);
}

/** 화면에서 쓰는 내 정보 모양. 값이 없으면 null. */
export interface MyInfoDto {
  email: string | null;
  username: string | null;
  /** 국가 코드 (소문자, 예: jp) */
  country: string | null;
  /** 나이대 코드 (예: 20s) */
  ageGroup: string | null;
}

/** 백엔드 GET /users/me 응답 */
export interface BackendUser {
  id: number;
  username: string;
  email: string;
  country: string;
  language: string;
  age_group: string;
  skin_type: SkinTypeCode | null;
  sensitivity: 'NONE' | 'SOMETIMES' | 'OFTEN';
  avoided_ingredients: string[];
}

export const authApi = {
  /** 내 정보 (GET /users/me). 로그인 안 했거나 토큰이 만료됐으면 BackendError(401) */
  async me(): Promise<MyInfoDto> {
    const user = await backend<BackendUser>('/users/me', 'GET');
    return { email: user.email, username: user.username, country: user.country, ageGroup: user.age_group };
  },

  /** 아이디 로그인. 틀리면 INVALID_CREDENTIALS, 잠기면 ACCOUNT_LOCKED(+retryAfter) */
  login(username: string, password: string, rememberMe: boolean): Promise<TokenResult> {
    return backend('/login', 'POST', { username, password, remember_me: rememberMe });
  },

  /**
   * 가입용 인증 코드를 메일로 보낸다(Next.js 임시 서버). lang 은 메일 문구 언어(ko·en·ja·zh-CN).
   * 받은 token 은 확인할 때 같이 보내야 한다.
   */
  sendVerificationEmail(email: string, lang: string): Promise<{ token: string; expires_in: number }> {
    return call(`${LOCAL_AUTH_BASE}/email/send`, 'POST', { email, lang });
  },
  /** 메일로 받은 6자리 코드를 확인한다. 틀리면 CODE_MISMATCH, 만료면 CODE_EXPIRED. */
  verifyEmail(email: string, code: string, token: string): Promise<{ verified: boolean }> {
    return call(`${LOCAL_AUTH_BASE}/email/verify`, 'POST', { email, code, token });
  },
  /**
   * Google 인가 코드로 로그인한다.
   * 백엔드가 이메일로 판단해서, 가입한 계정이면 로그인 토큰, 처음이면 가입 마무리용 토큰을 준다.
   */
  googleLogin(code: string, redirectUri: string): Promise<GoogleAuthResult> {
    return backend('/auth/google', 'POST', { code, redirect_uri: redirectUri });
  },
  /** Google 가입 마무리. 이메일은 가입 토큰 안에 있어서 따로 보내지 않는다. */
  googleSignup(body: GoogleSignupBody): Promise<SignupResult> {
    return backend('/auth/google/signup', 'POST', body);
  },
};

export interface TokenResult {
  access_token: string;
  token_type: string;
  expires_in: number;
}

export interface SignupResult extends TokenResult {
  user: BackendUser;
}

export type GoogleAuthResult =
  | ({ status: 'login' } & TokenResult)
  | { status: 'signup'; email: string; signup_token: string };

export interface GoogleSignupBody {
  signup_token: string;
  username: string;
  /** 국가 코드(소문자): jp·kr·cn·tw·us·other */
  country: CountryCode;
  language: string;
  age_group: AgeBandCode;
  skin_type: SkinTypeCode | null;
  sensitivity: 'NONE' | 'SOMETIMES' | 'OFTEN';
  avoided_ingredients: string[];
  agreements: {
    terms: boolean;
    privacy: boolean;
    age_over_14: boolean;
    sensitive_info: boolean;
    marketing: boolean;
  };
}

/* ------------------------------------------------------------------ 후기 */

export interface ReviewDto {
  id: string;
  productId: string;
  nickname: string;
  initial: string;
  country: CountryCode;
  skinType: SkinTypeCode;
  ageBand: AgeBandCode;
  score: number;
  date: string;
  usageMonths: number;
  verified: boolean;
  body: string;
  tags: AllergenCode[];
  photoUrls: string[];
  /** 로그인한 내가 쓴 후기면 true (삭제 버튼을 보여 준다) */
  mine: boolean;
}

export interface ReviewListDto {
  items: ReviewDto[];
  total: number;
  averageScore: number;
  hasMore: boolean;
}

export interface ReviewListParams {
  productId: string;
  /** 비우면 전체 국가. 서버에서 거른다. */
  country?: CountryCode;
  offset?: number;
  limit?: number;
}

export interface CreateReviewParams {
  productId: string;
  score: number;
  body: string;
  /** 업로드가 끝난 URL 만 넣는다. */
  photoUrls: string[];
}

export const reviewApi = {
  list({ productId, country, offset = 0, limit = 2 }: ReviewListParams): Promise<ReviewListDto> {
    const params = new URLSearchParams({
      productId,
      offset: String(offset),
      limit: String(limit),
    });
    // '전체'는 국가 파라미터를 아예 보내지 않는다.
    if (country) params.set('country', country);

    return request<ReviewListDto>(`/api/reviews?${params.toString()}`);
  },

  /** 내가 쓴 후기 삭제. 남의 후기면 ApiError(403), 로그인 안 했으면 401 */
  remove(id: string): Promise<void> {
    return request<void>(`/api/reviews/${encodeURIComponent(id)}`, { method: 'DELETE' });
  },

  create(payload: CreateReviewParams): Promise<ReviewDto> {
    return request<ReviewDto>('/api/reviews', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
  },
};

/* ------------------------------------------------------------------ 제품 */

export interface ReviewSummaryDto {
  count: number;
  average: number;
  /** 별점별 후기 수. [5점, 4점, 3점, 2점, 1점] */
  distribution: [number, number, number, number, number];
}

export interface ProductDto extends RankedProduct {
  /** 목록이면 목록 안 순위, 상세면 카테고리 안 순위 */
  rank: number;
  summary: ReviewSummaryDto;
}

export const productApi = {
  /** 인기 순위. category 를 비우면 전체 */
  list(category?: CategoryKey): Promise<{ items: ProductDto[] }> {
    const query = category ? `?category=${encodeURIComponent(category)}` : '';
    return request<{ items: ProductDto[] }>(`/api/products${query}`);
  },

  /** 없는 제품이면 ApiError(status 404) */
  get(id: string): Promise<ProductDto> {
    return request<ProductDto>(`/api/products/${encodeURIComponent(id)}`);
  },
};

/* ---------------------------------------------------------------- 프로필 */

export interface ProfileDto {
  nickname: string;
  country: CountryCode;
  skinType: SkinTypeCode;
}

export const profileApi = {
  /** 프로필을 아직 등록하지 않은 사용자는 null 이 온다. */
  async getMe(): Promise<ProfileDto | null> {
    const data = await request<{ profile: ProfileDto | null }>('/api/profile/me');
    return data.profile;
  },
};

/* ---------------------------------------------------------------- 업로드 */

export const uploadApi = {
  async uploadImage(file: File): Promise<string> {
    const form = new FormData();
    form.append('file', file);

    const data = await request<{ url: string }>('/api/uploads', { method: 'POST', body: form });
    return data.url;
  },
};
