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
  /** 작성자 로그인 이메일. 로그인 없이 쓴 후기와 예시 후기는 없다. 화면에는 내려보내지 않는다. */
  authorEmail?: string;
}

/** 화면에 내려보내는 후기. 작성자 이메일 대신 '내가 쓴 후기인지'만 알려 준다. */
export type PublicReview = Omit<StoredReview, 'authorEmail'> & { mine: boolean };

export function toPublicReview({ authorEmail, ...review }: StoredReview, viewerEmail: string | null): PublicReview {
  return { ...review, mine: Boolean(viewerEmail && authorEmail === viewerEmail) };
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
  {
    id: 's1',
    productId: 'calming-toner',
    nickname: 'Yui',
    initial: 'Y',
    country: 'jp',
    skinType: 'DRY',
    ageBand: '20s',
    score: 5,
    date: '2026-10-02',
    usageMonths: 2,
    verified: true,
    body: '닦토로 쓰기 좋고 향이 없어서 예민한 날에도 부담이 없었어요. 화장솜에 덜어 쓰면 양이 꽤 오래 갑니다.',
    tags: [],
    photoUrls: [],
    createdAt: 1,
  },
  {
    id: 's2',
    productId: 'calming-toner',
    nickname: 'Mei',
    initial: 'M',
    country: 'cn',
    skinType: 'COMBINATION',
    ageBand: '30s',
    score: 4,
    date: '2026-09-21',
    usageMonths: 1,
    verified: true,
    body: '산뜻해서 여름에 잘 맞아요. 보습은 가벼운 편이라 크림을 꼭 같이 발랐습니다.',
    tags: [],
    photoUrls: [],
    createdAt: 2,
  },
  {
    id: 's3',
    productId: 'barrier-cream',
    nickname: 'Hana',
    initial: 'H',
    country: 'kr',
    skinType: 'DRY',
    ageBand: '30s',
    score: 5,
    date: '2026-10-08',
    usageMonths: 4,
    verified: true,
    body: '세안 후 당김이 심한 편인데 아침까지 촉촉함이 남아 있었어요. 제형이 꾸덕해서 밤에 쓰기 좋습니다.',
    tags: ['silicone'],
    photoUrls: [],
    createdAt: 3,
  },
  {
    id: 's4',
    productId: 'barrier-cream',
    nickname: 'Akari',
    initial: 'A',
    country: 'jp',
    skinType: 'NORMAL',
    ageBand: '40s',
    score: 4,
    date: '2026-09-30',
    usageMonths: 2,
    verified: false,
    body: '순하게 잘 맞았어요. 다만 여름에는 조금 무거울 수 있을 것 같아요.',
    tags: [],
    photoUrls: [],
    createdAt: 4,
  },
  {
    id: 's5',
    productId: 'water-fit-sun-stick',
    nickname: 'Chen',
    initial: 'C',
    country: 'cn',
    skinType: 'OILY',
    ageBand: '20s',
    score: 4,
    date: '2026-10-11',
    usageMonths: 1,
    verified: true,
    body: '화장 위에 덧바르기 편해서 여행 중에 계속 들고 다녔어요. 문지를 때 약간 뻑뻑한 느낌은 있습니다.',
    tags: ['ethanol'],
    photoUrls: [],
    createdAt: 5,
  },
  {
    id: 's6',
    productId: 'mochi-ceramide-toner',
    nickname: 'Rin',
    initial: 'R',
    country: 'jp',
    skinType: 'COMBINATION',
    ageBand: '20s',
    score: 5,
    date: '2026-10-15',
    usageMonths: 3,
    verified: true,
    body: '적은 양으로 여러 번 레이어드하면 속까지 촉촉해지는 느낌이에요. 대용량이라 가성비도 좋았습니다.',
    tags: ['fragrance'],
    photoUrls: [],
    createdAt: 6,
  },
  {
    id: 's7',
    productId: 'mochi-ceramide-toner',
    nickname: 'Jiwoo',
    initial: 'J',
    country: 'kr',
    skinType: 'OILY',
    ageBand: 'teens',
    score: 4,
    date: '2026-10-03',
    usageMonths: 2,
    verified: false,
    body: '쫀득한 제형인데 끈적임은 금방 사라져요. 향이 조금 있어서 민감하신 분은 확인해 보세요.',
    tags: ['fragrance'],
    photoUrls: [],
    createdAt: 7,
  },
  {
    id: 's8',
    productId: 'mochi-ceramide-toner',
    nickname: 'Xiao',
    initial: 'X',
    country: 'cn',
    skinType: 'DRY',
    ageBand: '30s',
    score: 5,
    date: '2026-09-27',
    usageMonths: 5,
    verified: true,
    body: '겨울에 쓰기 딱 좋은 토너예요. 바르고 나서 당기는 느낌이 없어서 계속 재구매하고 있어요.',
    tags: [],
    photoUrls: [],
    createdAt: 8,
  },
  {
    id: 's9',
    productId: 'green-tea-gel-cream',
    nickname: 'Sora',
    initial: 'S',
    country: 'jp',
    skinType: 'OILY',
    ageBand: '20s',
    score: 4,
    date: '2026-10-06',
    usageMonths: 1,
    verified: true,
    body: '가볍게 흡수되고 번들거림이 적어요. 건성이면 보습이 조금 부족할 수 있겠어요.',
    tags: [],
    photoUrls: [],
    createdAt: 9,
  },
  {
    id: 's10',
    productId: 'rice-glow-toner',
    nickname: 'Minji',
    initial: 'M',
    country: 'kr',
    skinType: 'NORMAL',
    ageBand: '20s',
    score: 4,
    date: '2026-09-18',
    usageMonths: 2,
    verified: true,
    body: '결이 매끈하게 정돈되는 느낌이 좋아요. 알코올 향이 살짝 나는 건 아쉬웠습니다.',
    tags: ['ethanol'],
    photoUrls: [],
    createdAt: 10,
  },
  {
    id: 's11',
    productId: 'peptide-night-cream',
    nickname: 'Emma',
    initial: 'E',
    country: 'other',
    skinType: 'DRY',
    ageBand: '40s',
    score: 5,
    date: '2026-10-10',
    usageMonths: 3,
    verified: true,
    body: '자기 전에 바르면 아침까지 쫀쫀한 느낌이 유지돼요. 향은 은은한 편이에요.',
    tags: ['fragrance'],
    photoUrls: [],
    createdAt: 11,
  },
];

const globalRef = globalThis as typeof globalThis & { __routyDb?: Db };

function db(): Db {
  if (!globalRef.__routyDb) {
    globalRef.__routyDb = {
      reviews: [...SEED],
      profile: { nickname: 'qwer', country: 'jp', skinType: 'COMBINATION' },
      uploads: new Map(),
      seq: 100,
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

export interface ReviewSummary {
  count: number;
  /** 평균 별점. 후기가 없으면 0 */
  average: number;
  /** 별점별 후기 수. [5점, 4점, 3점, 2점, 1점] 순서 */
  distribution: [number, number, number, number, number];
}

/** 제품 하나의 별점 요약. 국가 필터와 상관없이 전체 후기로 계산한다. */
export function summarizeReviews(productId: string): ReviewSummary {
  const matched = db().reviews.filter((r) => r.productId === productId);
  const distribution: ReviewSummary['distribution'] = [0, 0, 0, 0, 0];
  let sum = 0;
  for (const review of matched) {
    sum += review.score;
    const slot = 5 - Math.min(Math.max(Math.round(review.score), 1), 5);
    distribution[slot] += 1;
  }
  return {
    count: matched.length,
    average: matched.length === 0 ? 0 : sum / matched.length,
    distribution,
  };
}

export interface CreateReviewInput {
  productId: string;
  score: number;
  body: string;
  photoUrls: string[];
  /** 로그인한 상태로 썼으면 그 이메일 */
  authorEmail?: string | null;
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
    ...(input.authorEmail ? { authorEmail: input.authorEmail } : {}),
  };

  store.reviews.push(review);
  return review;
}

export type DeleteResult = 'deleted' | 'notFound' | 'forbidden';

/** 작성자 본인만 지울 수 있다. 로그인 없이 쓴 후기는 아무도 지울 수 없다. */
export function deleteReview(id: string, requesterEmail: string): DeleteResult {
  const store = db();
  const index = store.reviews.findIndex((r) => r.id === id);
  if (index === -1) return 'notFound';
  if (!store.reviews[index].authorEmail || store.reviews[index].authorEmail !== requesterEmail) return 'forbidden';
  store.reviews.splice(index, 1);
  return 'deleted';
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
