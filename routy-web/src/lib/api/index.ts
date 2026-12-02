import type { AgeBandCode, AllergenCode, CountryCode, SkinTypeCode } from '@/i18n/types';
import { readAccessToken } from '@/lib/auth/session';
import type { CategoryKey, RankedProduct } from '@/lib/mock/appMock';

/**
 * 서버와 이야기하는 유일한 통로.
 *
 * 화면은 fetch 를 직접 부르지 않고 여기 함수만 쓴다. 엔드포인트가 정해지면
 * BASE 와 각 함수 안쪽만 바꾸면 되고 화면 코드는 건드리지 않아도 된다.
 * 지금 붙어 있는 /api/* 는 인메모리 저장소를 쓰는 임시 구현이다.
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
 * 메일 인증과 Google 로그인은 지금 이 Next.js 앱의 /api/auth/* 가 처리한다(Vercel 에서 그대로 동작).
 * FastAPI 백엔드(routy-backend)에도 같은 기능이 있으니, 백엔드를 배포하면 이 주소를 그쪽으로 바꾸면 된다.
 */
const AUTH_BASE = '/api/auth';

/** 오류 응답 { code } 의 code 를 담는다. 네트워크 오류는 'network'. */
export class BackendError extends Error {
  constructor(
    readonly code: string,
    readonly status: number,
  ) {
    super(code);
    this.name = 'BackendError';
  }
}

async function backend<T>(path: string, body: unknown): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${AUTH_BASE}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
  } catch {
    throw new BackendError('network', 0);
  }
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    throw new BackendError(typeof data?.code === 'string' ? data.code : 'UNKNOWN', response.status);
  }
  return data as T;
}

/** 내 정보. 로그인 토큰에 담긴 값이라 없을 수 있다(null). */
export interface MyInfoDto {
  email: string | null;
  username: string | null;
  /** 국가 코드 (소문자, 예: jp) */
  country: string | null;
  /** 나이대 코드 (예: 20s) */
  ageGroup: string | null;
}

export const authApi = {
  /** 로그인한 내 정보 (Next.js /api/auth/me). 로그인 안 했으면 ApiError(401) */
  me(): Promise<MyInfoDto> {
    return request<MyInfoDto>('/api/auth/me');
  },

  /**
   * 가입용 인증 코드를 메일로 보낸다. lang 은 메일 문구 언어(ko·en·ja·zh-CN).
   * 받은 token 은 확인할 때 같이 보내야 한다(서버에 DB 가 없어서 코드 대신 토큰으로 맞춰 본다).
   */
  sendVerificationEmail(email: string, lang: string): Promise<{ token: string; expires_in: number }> {
    return backend('/email/send', { email, lang });
  },
  /** 메일로 받은 6자리 코드를 확인한다. 틀리면 CODE_MISMATCH, 만료면 CODE_EXPIRED. */
  verifyEmail(email: string, code: string, token: string): Promise<{ verified: boolean }> {
    return backend('/email/verify', { email, code, token });
  },
  /**
   * Google 인가 코드로 로그인한다.
   * intent 'signup'(회원가입 화면에서 시작)이면 가입 마무리용 토큰, 'login' 이면 로그인 토큰을 준다.
   */
  googleLogin(code: string, redirectUri: string, intent: 'login' | 'signup'): Promise<GoogleAuthResult> {
    return backend('/google', { code, redirect_uri: redirectUri, intent });
  },
  /** Google 가입 마무리. 이메일은 가입 토큰 안에 있어서 따로 보내지 않는다. */
  googleSignup(body: GoogleSignupBody): Promise<TokenResult> {
    return backend('/google/signup', body);
  },
};

export interface TokenResult {
  access_token: string;
  token_type: string;
  expires_in: number;
}

export type GoogleAuthResult =
  | ({ status: 'login'; email: string } & TokenResult)
  | { status: 'signup'; email: string; signup_token: string };

export interface GoogleSignupBody {
  signup_token: string;
  username: string;
  /** 백엔드 국가 코드(대문자): JP·KR·CN·TW·US·OTHER */
  country: string;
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
  /** 인기 순위. category 를 비우면 전체. lang 은 화면 언어(ko 면 한국어 제품명, 그 밖은 영문) */
  list(category?: CategoryKey, lang?: string): Promise<{ items: ProductDto[] }> {
    const params = new URLSearchParams();
    if (category) params.set('category', category);
    if (lang) params.set('lang', lang);
    const query = params.size ? `?${params.toString()}` : '';
    return request<{ items: ProductDto[] }>(`/api/products${query}`);
  },

  /** 없는 제품이면 ApiError(status 404) */
  get(id: string, lang?: string): Promise<ProductDto> {
    const query = lang ? `?lang=${encodeURIComponent(lang)}` : '';
    return request<ProductDto>(`/api/products/${encodeURIComponent(id)}${query}`);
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
