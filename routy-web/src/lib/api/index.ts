import type { AgeBandCode, AllergenCode, CountryCode, SkinTypeCode } from '@/i18n/types';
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
  let response: Response;
  try {
    response = await fetch(`${BASE}${path}`, init);
  } catch {
    // 네트워크가 끊겼거나 서버가 죽은 경우. 화면에서는 둘을 구분하지 않는다.
    throw new ApiError('network', 0);
  }

  if (!response.ok) {
    throw new ApiError(`http ${response.status}`, response.status);
  }

  return (await response.json()) as T;
}

/* --------------------------------------------------------- 백엔드(FastAPI) */

/** routy-backend 주소. 비우면 개발 PC 기본값. 브라우저에 보여도 되는 공개 URL 이다. */
const BACKEND_BASE = process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:8000';

/** 백엔드 오류 응답 { code, message } 의 code 를 담는다. 네트워크 오류는 'network'. */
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
    response = await fetch(`${BACKEND_BASE}${path}`, {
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

export const authApi = {
  /** 가입용 인증 코드를 메일로 보낸다. lang 은 메일 문구 언어(ko·en·ja·zh-CN). */
  sendVerificationEmail(email: string, lang: string): Promise<{ message: string }> {
    return backend('/send-verification-email', { email, lang });
  },
  /** 메일로 받은 6자리 코드를 확인한다. 틀리면 CODE_MISMATCH, 만료면 CODE_EXPIRED. */
  verifyEmail(email: string, code: string): Promise<{ verified: boolean; message: string }> {
    return backend('/verify-email', { email, code });
  },
  /** Google 인가 코드로 로그인한다. 처음 쓰는 이메일이면 status 'signup' 과 가입 토큰을 준다. */
  googleLogin(code: string, redirectUri: string): Promise<GoogleAuthResult> {
    return backend('/auth/google', { code, redirect_uri: redirectUri });
  },
  /** Google 가입 마무리. 이메일은 가입 토큰 안에 있어서 따로 보내지 않는다. */
  googleSignup(body: GoogleSignupBody): Promise<TokenResult> {
    return backend('/auth/google/signup', body);
  },
};

export interface TokenResult {
  access_token: string;
  token_type: string;
  expires_in: number;
}

export type GoogleAuthResult =
  | ({ status: 'login' } & TokenResult)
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
