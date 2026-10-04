'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { IconAlertCircle, IconPlus, IconStar, IconStarFilled, IconX } from '@tabler/icons-react';
import { useTranslations } from 'next-intl';
import ReviewsTopBar from '@/components/app/ReviewsTopBar';
import StageNotice from '@/components/app/StageNotice';
import { APP_FOCUS, APP_TAP, GLOW_TAP } from '@/components/app/ui/appStyles';
import { Link, useRouter } from '@/i18n/navigation';
import { profileApi, reviewApi, uploadApi } from '@/lib/api';
import type { ProfileDto } from '@/lib/api';
import {
  MAX_PHOTO_MB,
  MIN_REVIEW_BODY,
  isPhotoTooLarge,
  planPhotoAdd,
  validateReviewDraft,
} from '@/lib/app/reviewRules';
import { PRODUCT_ID, REVIEW_TARGET } from '@/lib/mock/appMock';

const SECTION_LABEL = 'text-[15px] font-bold text-brand-deep';
const STARS = [1, 2, 3, 4, 5];

type UploadState = 'uploading' | 'done' | 'failed';

interface Photo {
  /** 로컬 미리보기용 objectURL. 목록의 key 로도 쓴다. */
  previewUrl: string;
  file: File;
  state: UploadState;
  /** 업로드가 끝난 뒤 서버가 돌려준 URL. 등록 요청에는 이것만 보낸다. */
  remoteUrl?: string;
}

type ProfilePhase = 'loading' | 'ready' | 'empty' | 'failed';

/** 화면 3 — 후기 작성. 후기 목록과 같은 440px 웹앱 프레임 안의 세로 한 컬럼 폼이다. 폼 색·구성은 예전 그대로다. */
export default function ReviewFormPage() {
  const t = useTranslations('app.reviewForm');
  const tSignup = useTranslations('auth.signup');
  const router = useRouter();

  const [body, setBody] = useState('');
  const [rating, setRating] = useState(0);
  const [hovered, setHovered] = useState(0);
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [photoNotice, setPhotoNotice] = useState<'limit' | 'tooLarge' | null>(null);

  const [profile, setProfile] = useState<ProfileDto | null>(null);
  const [profilePhase, setProfilePhase] = useState<ProfilePhase>('loading');

  const [submitting, setSubmitting] = useState(false);
  const [submitFailed, setSubmitFailed] = useState(false);
  /** 제출을 눌러 본 뒤에만 빠진 값을 알려 준다. */
  const [showProblems, setShowProblems] = useState(false);

  const fileRef = useRef<HTMLInputElement>(null);

  // 화면을 떠날 때 미리보기 URL 을 돌려준다. 안 하면 메모리에 남는다.
  const photosRef = useRef(photos);
  photosRef.current = photos;
  useEffect(
    () => () => {
      photosRef.current.forEach((photo) => URL.revokeObjectURL(photo.previewUrl));
    },
    [],
  );

  /* ------------------------------------------------------------ 프로필 */

  const loadProfile = useCallback(async () => {
    setProfilePhase('loading');
    try {
      const me = await profileApi.getMe();
      setProfile(me);
      setProfilePhase(me ? 'ready' : 'empty');
    } catch {
      setProfile(null);
      setProfilePhase('failed');
    }
  }, []);

  useEffect(() => {
    void loadProfile();
  }, [loadProfile]);

  /* -------------------------------------------------------------- 사진 */

  /** 한 장을 올린다. 실패하면 그 썸네일만 실패 상태로 둔다. */
  const upload = useCallback(async (previewUrl: string, file: File) => {
    try {
      const remoteUrl = await uploadApi.uploadImage(file);
      setPhotos((prev) =>
        prev.map((p) => (p.previewUrl === previewUrl ? { ...p, state: 'done', remoteUrl } : p)),
      );
    } catch {
      setPhotos((prev) =>
        prev.map((p) => (p.previewUrl === previewUrl ? { ...p, state: 'failed' } : p)),
      );
    }
  }, []);

  const addPhotos = (fileList: FileList | null) => {
    const picked = Array.from(fileList ?? []);
    if (picked.length === 0) return;

    // 용량을 먼저 걸러서 올릴 필요가 없는 파일은 아예 보내지 않는다.
    const sized = picked.filter((file) => !isPhotoTooLarge(file.size));
    const tooLarge = sized.length < picked.length;

    const { accepted, limitHit } = planPhotoAdd(photos.length, sized.length);
    setPhotoNotice(tooLarge ? 'tooLarge' : limitHit ? 'limit' : null);

    const next = sized.slice(0, accepted).map((file) => ({
      previewUrl: URL.createObjectURL(file),
      file,
      state: 'uploading' as UploadState,
    }));
    if (next.length === 0) return;

    setPhotos((prev) => [...prev, ...next]);
    next.forEach((photo) => void upload(photo.previewUrl, photo.file));
  };

  const removePhoto = (previewUrl: string) => {
    URL.revokeObjectURL(previewUrl);
    setPhotos((prev) => prev.filter((photo) => photo.previewUrl !== previewUrl));
    setPhotoNotice(null);
  };

  const retryPhoto = (photo: Photo) => {
    setPhotos((prev) =>
      prev.map((p) => (p.previewUrl === photo.previewUrl ? { ...p, state: 'uploading' } : p)),
    );
    void upload(photo.previewUrl, photo.file);
  };

  /* -------------------------------------------------------------- 제출 */

  const problems = validateReviewDraft({ score: rating, body });
  const uploading = photos.some((photo) => photo.state === 'uploading');
  const blocked = problems.length > 0 || uploading || submitting;

  const submit = async () => {
    setShowProblems(true);
    setSubmitFailed(false);
    if (blocked) return;

    setSubmitting(true);
    try {
      await reviewApi.create({
        productId: PRODUCT_ID,
        score: rating,
        body: body.trim(),
        // 업로드가 끝난 사진만 보낸다.
        photoUrls: photos
          .filter((photo) => photo.state === 'done' && photo.remoteUrl)
          .map((photo) => photo.remoteUrl as string),
      });
      // 목록은 진입할 때 다시 불러오므로 방금 등록한 후기가 맨 위에 보인다.
      router.push('/app/reviews');
    } catch {
      // 입력값은 그대로 둔다. 다시 시도만 하면 된다.
      setSubmitFailed(true);
      setSubmitting(false);
    }
  };

  const shownStars = hovered || rating;
  const showRatingProblem = showProblems && problems.includes('ratingRequired');
  const showBodyProblem = showProblems && problems.includes('bodyTooShort');

  const authorRows = [
    { key: 'name', label: t('name'), value: profile?.nickname ?? '' },
    {
      key: 'country',
      label: t('country'),
      value: profile ? tSignup(`countries.${profile.country}`) : '',
    },
    {
      key: 'skinType',
      label: t('skinType'),
      value: profile ? tSignup(`skinType.options.${profile.skinType}.title`) : '',
    },
  ];

  return (
    <div className="h-[100dvh] bg-white min-[441px]:bg-frame-canvas">
      <div className="mx-auto flex h-full w-full max-w-[440px] flex-col overflow-hidden bg-white min-[441px]:border-x min-[441px]:border-glow-outline">
        {/* 뒤로가기와 제목은 후기 목록과 같은 상단 바로 옮겼다. 스크롤해도 움직이지 않는다. */}
        <ReviewsTopBar title={t('title')} backHref="/app/reviews" backLabel={t('back')} />

        <main className="min-h-0 flex-1 overflow-y-auto px-5 py-6">
          <p className="text-[14px] text-brand-soft">{REVIEW_TARGET.productName}</p>

          <div className="mt-4">
            <StageNotice />
          </div>

          <form
            className="mt-7 flex flex-col gap-7"
            onSubmit={(event) => {
              event.preventDefault();
              void submit();
            }}
          >
            <section className="flex flex-col gap-2">
              <h2 className={SECTION_LABEL}>{t('ratingLabel')}</h2>

              <div className="flex gap-1.5" onMouseLeave={() => setHovered(0)}>
                {STARS.map((n) => {
                  const StarIcon = n <= shownStars ? IconStarFilled : IconStar;
                  return (
                    <button
                      key={n}
                      type="button"
                      aria-label={t('ratingStar', { n })}
                      aria-pressed={n <= rating}
                      onClick={() => setRating(n)}
                      onMouseEnter={() => setHovered(n)}
                      onFocus={() => setHovered(n)}
                      onBlur={() => setHovered(0)}
                      className={`flex items-center justify-center rounded text-brand ${APP_TAP}`}
                    >
                      <StarIcon size={32} stroke={1.6} aria-hidden="true" />
                    </button>
                  );
                })}
              </div>

              <p aria-live="polite" className="sr-only">
                {rating > 0 ? t('ratingChosen', { n: rating }) : t('ratingNone')}
              </p>

              {showRatingProblem ? (
                <p role="alert" className="text-[12.5px] text-danger">
                  {t('ratingRequired')}
                </p>
              ) : null}
            </section>

            <section className="flex flex-col gap-2">
              <label htmlFor="review-body" className={SECTION_LABEL}>
                {t('contentLabel')}
              </label>
              <textarea
                id="review-body"
                rows={6}
                value={body}
                onChange={(event) => setBody(event.target.value)}
                placeholder={t('contentPlaceholder')}
                aria-describedby="review-body-count"
                className={`w-full resize-none rounded-[11px] border border-edge bg-white p-4 text-[14.5px] leading-[1.6] text-ink-900 placeholder:text-ghost ${APP_FOCUS}`}
              />

              <div className="flex items-center justify-between gap-2">
                {showBodyProblem ? (
                  <p role="alert" className="text-[12.5px] text-danger">
                    {t('bodyTooShort', { min: MIN_REVIEW_BODY })}
                  </p>
                ) : (
                  <span />
                )}
                <span id="review-body-count" className="shrink-0 text-[12px] text-ink-400">
                  {t('bodyCount', {
                    count: body.trim().length,
                    min: MIN_REVIEW_BODY,
                  })}
                </span>
              </div>
            </section>

            <section className="flex flex-col gap-2">
              <h2 className={SECTION_LABEL}>{t('photoLabel')}</h2>

              <div className="flex flex-wrap gap-2.5">
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className={`flex h-[96px] w-[96px] shrink-0 flex-col items-center justify-center gap-1.5 rounded-[11px] border border-dashed border-brand-line bg-blush-50 text-brand ${APP_TAP}`}
                >
                  <IconPlus size={22} stroke={2} aria-hidden="true" />
                  <span className="text-[12px] font-bold leading-none">{t('photoAdd')}</span>
                </button>

                <input
                  ref={fileRef}
                  type="file"
                  accept="image/*"
                  multiple
                  className="hidden"
                  onChange={(event) => {
                    addPhotos(event.target.files);
                    // 같은 파일을 다시 고를 수 있게 비워 둔다.
                    event.target.value = '';
                  }}
                />

                {photos.map((photo) => (
                  <span
                    key={photo.previewUrl}
                    className="relative h-[96px] w-[96px] shrink-0 overflow-hidden rounded-[11px] border border-edge"
                  >
                    {/* blob: URL 이라 next/image 를 쓸 수 없다. */}
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={photo.previewUrl}
                      alt={photo.file.name}
                      className="h-full w-full object-cover"
                    />

                    {photo.state !== 'done' ? (
                      <span className="absolute inset-0 flex flex-col items-center justify-center gap-1 bg-white/80 px-1 text-center">
                        {photo.state === 'uploading' ? (
                          <>
                            <span
                              aria-hidden="true"
                              className="h-4 w-4 animate-spin rounded-full border-2 border-brand border-t-transparent"
                            />
                            <span className="text-[10px] font-bold text-brand-soft">
                              {t('photoUploading')}
                            </span>
                          </>
                        ) : (
                          <>
                            <IconAlertCircle
                              size={16}
                              stroke={2}
                              aria-hidden="true"
                              className="text-danger"
                            />
                            <span className="text-[10px] font-bold text-danger">
                              {t('photoFailed')}
                            </span>
                            <button
                              type="button"
                              onClick={() => retryPhoto(photo)}
                              className={`rounded-full bg-brand px-2 py-1 text-[10px] font-bold text-white ${APP_TAP}`}
                            >
                              {t('photoRetry')}
                            </button>
                          </>
                        )}
                      </span>
                    ) : null}

                    <button
                      type="button"
                      aria-label={`${t('photoRemove')} ${photo.file.name}`}
                      onClick={() => removePhoto(photo.previewUrl)}
                      className={`absolute right-1 top-1 flex h-[24px] w-[24px] items-center justify-center rounded-full bg-white/90 text-ink-700 ${APP_TAP}`}
                    >
                      <IconX size={14} stroke={2.2} aria-hidden="true" />
                    </button>
                  </span>
                ))}
              </div>

              {photoNotice ? (
                <p role="alert" className="text-[12px] text-brand">
                  {photoNotice === 'tooLarge'
                    ? t('photoTooLarge', { max: MAX_PHOTO_MB })
                    : t('photoLimit', { max: 5 })}
                </p>
              ) : null}
            </section>

            <section className="flex flex-col gap-2">
              <div className="flex flex-wrap items-baseline gap-x-2">
                <h2 className={SECTION_LABEL}>{t('authorLabel')}</h2>
                <span className="text-[12px] text-ink-400">{t('authorNote')}</span>
              </div>

              {/* 프로필 API 값으로 채우고 계속 비활성 상태로 둔다. */}
              <div className="flex flex-col gap-3 rounded-[11px] bg-mist-tint p-4">
                {authorRows.map((row) => (
                  <div key={row.key} className="flex flex-col gap-1">
                    <label
                      htmlFor={`author-${row.key}`}
                      className="text-[12.5px] font-bold text-ink-500"
                    >
                      {row.label}
                    </label>

                    {profilePhase === 'loading' ? (
                      <span
                        aria-label={t('profileLoading')}
                        className="h-[36px] w-full animate-pulse rounded-[9px] bg-edge"
                      />
                    ) : (
                      <input
                        id={`author-${row.key}`}
                        type="text"
                        value={row.value}
                        placeholder={profilePhase === 'empty' ? t('profileEmpty') : ''}
                        disabled
                        readOnly
                        className="h-[36px] w-full rounded-[9px] border border-edge bg-mist px-3 text-[14px] text-ink-400 placeholder:text-ink-400"
                      />
                    )}
                  </div>
                ))}

                {profilePhase === 'empty' ? (
                  <button
                    type="button"
                    disabled
                    className="w-fit cursor-not-allowed rounded-full border border-edge bg-white px-4 py-2 text-[12px] font-bold text-ink-400"
                  >
                    {t('profileGo')}
                  </button>
                ) : null}

                {profilePhase === 'failed' ? (
                  <p role="alert" className="text-[12px] text-danger">
                    {t('profileFailed')}
                  </p>
                ) : null}

                <p className="text-[12px] leading-[1.5] text-ink-400">{t('privacyNote')}</p>
              </div>
            </section>

            {submitFailed ? (
              <p role="alert" className="text-[13px] font-bold text-danger">
                {t('submitFailed')}
              </p>
            ) : null}

            {uploading ? (
              <p className="text-[12.5px] text-brand-soft">{t('waitForUpload')}</p>
            ) : null}

            <div className="flex gap-2">
              <Link
                href="/app/reviews"
                className={`flex flex-1 items-center justify-center rounded-[11px] bg-mist py-[14px] text-[15px] font-bold text-ink-500 ${APP_TAP}`}
              >
                {t('cancel')}
              </Link>
              <button
                type="submit"
                aria-busy={submitting || undefined}
                // 후기 작성 플로팅 버튼과 같은 색. 핑크 위 글자는 흰색이 아니라 ink 다.
                // 빈 값이 있어도 옅게 하지 않는다. 누르면 빠진 항목을 알려 주는 동작은 그대로다.
                className={`flex flex-[2] items-center justify-center gap-2 rounded-[11px] bg-glow-primary py-[14px] text-[15px] font-extrabold text-glow-ink ${GLOW_TAP}`}
              >
                {submitting ? (
                  <span
                    aria-hidden="true"
                    className="h-4 w-4 animate-spin rounded-full border-2 border-glow-ink border-t-transparent"
                  />
                ) : null}
                {submitting ? t('submitting') : t('submit')}
              </button>
            </div>
          </form>
        </main>
      </div>
    </div>
  );
}
