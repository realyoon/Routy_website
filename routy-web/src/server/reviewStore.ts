import type { AgeBandCode, AllergenCode, CountryCode, SkinTypeCode } from '@/i18n/types';

/**
 * 후기·프로필·업로드 파일을 들고 있는 임시 저장소.
 *
 * 진짜 DB 와 이미지 스토리지(S3 등)가 붙기 전까지 쓰는 인메모리 구현이다.
 * API 라우트만 이 파일을 쓰고 화면 코드는 쓰지 않으므로, 나중에 이 파일의 함수 본문을
 * DB 쿼리로 바꾸면 화면은 건드릴 필요가 없다.
 *
 * 서버를 재시작하면 내용이 초기화된다. 개발 중 HMR 로 모듈이 다시 평가돼도 값이 날아가지
 * 않도록 globalThis 에 담아 둔다.
 */

export interface StoredReview {
  id: string;
  productId: string;
  nickname: string;
  /** 아바타 이미지가 없을 때 프로필 원에 넣을 이니셜 */
  initial: string;
  country: CountryCode;
  skinType: SkinTypeCode;
  ageBand: AgeBandCode;
  score: number;
  /** ISO 날짜 (YYYY-MM-DD) */
  date: string;
  usageMonths: number;
  verified: boolean;
  body: string;
  /** 트러블 여부/성분 태그 */
  tags: AllergenCode[];
  /** 첨부 사진 URL. 업로드가 끝난 것만 들어온다. */
  photoUrls: string[];
  /** 정렬용. 최신순으로 내려준다. */
  createdAt: number;
}

export interface StoredProfile {
  nickname: string;
  country: CountryCode;
  skinType: SkinTypeCode;
}

export interface StoredUpload {
  id: string;
  contentType: string;
  bytes: Buffer;
}

interface Db {
  reviews: StoredReview[];
  /** null 이면 프로필을 아직 등록하지 않은 사용자 */
  profile: StoredProfile | null;
  uploads: Map<string, StoredUpload>;
  seq: number;
}

const SEED: StoredReview[] = [
  {
    id: 'r1',
    productId: 'light-sun-serum',
    nickname: 'Miku',
    initial: 'M',
    country: 'jp',
    skinType: 'COMBINATION',
    ageBand: '20s',
    score: 5,
    date: '2026-09-12',
    usageMonths: 3,
    verified: true,
    body: '흡수가 빠르고 백탁이 거의 없어서 아침에 바르기 편했습니다. 티존이 번들거리는 편인데 오후까지 크게 무너지지 않았어요.',
    tags: ['fragrance'],
    photoUrls: [],
    createdAt: 3,
  },
  {
    id: 'r2',
    productId: 'light-sun-serum',
    nickname: 'Lin',
    initial: 'L',
    country: 'cn',
    skinType: 'DRY',
    ageBand: '30s',
    score: 4,
    date: '2026-09-05',
    usageMonths: 1,
    verified: true,
    body: '건조한 편이라 보습 크림을 먼저 바르고 사용했습니다. 자극은 없었지만 겨울에는 조금 당길 것 같습니다.',
    tags: ['essentialOil', 'ethanol'],
    photoUrls: [],
    createdAt: 2,
  },
  {
    id: 'r3',
    productId: 'light-sun-serum',
    nickname: 'Soyeon',
    initial: 'S',
    country: 'kr',
    skinType: 'OILY',
    ageBand: 'teens',
    score: 4,
    date: '2026-08-28',
    usageMonths: 2,
    verified: false,
    body: '끈적임이 적어서 마스크를 써도 답답하지 않았어요. 용량 대비 가격도 괜찮은 편입니다.',
    tags: [],
    photoUrls: [],
    createdAt: 1,
  },
];

const globalRef = globalThis as typeof globalThis & { __routyDb?: Db };

function db(): Db {
  if (!globalRef.__routyDb) {
    globalRef.__routyDb = {
      reviews: [...SEED],
      profile: { nickname: 'qwer', country: 'jp', skinType: 'COMBINATION' },
      uploads: new Map(),
      seq: SEED.length,
    };
  }
  return globalRef.__routyDb;
}

export interface ListParams {
  productId: string;
  /** 없으면 전체 국가 */
  country?: CountryCode;
  offset: number;
  limit: number;
}

export interface ListResult {
  items: StoredReview[];
  /** 필터를 적용한 전체 개수 */
  total: number;
  /** 필터를 적용한 평균 별점. 결과가 없으면 0 */
  averageScore: number;
  hasMore: boolean;
}

export function listReviews({ productId, country, offset, limit }: ListParams): ListResult {
  const matched = db()
    .reviews.filter((r) => r.productId === productId)
    .filter((r) => (country ? r.country === country : true))
    .sort((a, b) => b.createdAt - a.createdAt);

  const sum = matched.reduce((acc, r) => acc + r.score, 0);

  return {
    items: matched.slice(offset, offset + limit),
    total: matched.length,
    averageScore: matched.length === 0 ? 0 : sum / matched.length,
    hasMore: offset + limit < matched.length,
  };
}

export interface CreateReviewInput {
  productId: string;
  score: number;
  body: string;
  photoUrls: string[];
}

export function createReview(input: CreateReviewInput): StoredReview {
  const store = db();
  store.seq += 1;

  const profile = store.profile;
  const review: StoredReview = {
    id: `r${store.seq}`,
    productId: input.productId,
    nickname: profile?.nickname ?? 'Guest',
    initial: (profile?.nickname ?? 'G').slice(0, 1).toUpperCase(),
    country: profile?.country ?? 'other',
    skinType: profile?.skinType ?? 'NORMAL',
    ageBand: '20s',
    score: input.score,
    date: new Date().toISOString().slice(0, 10),
    usageMonths: 1,
    verified: false,
    body: input.body,
    tags: [],
    photoUrls: input.photoUrls,
    createdAt: Date.now(),
  };

  store.reviews.push(review);
  return review;
}

export function getProfile(): StoredProfile | null {
  return db().profile;
}

export function putUpload(upload: StoredUpload): void {
  db().uploads.set(upload.id, upload);
}

export function getUpload(id: string): StoredUpload | undefined {
  return db().uploads.get(id);
}

export function nextUploadId(): string {
  const store = db();
  store.seq += 1;
  return `u${store.seq}-${Date.now().toString(36)}`;
}
