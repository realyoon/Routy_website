'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import clsx from 'clsx';
import { IconAlertCircle, IconPlus, IconStar, IconStarFilled, IconX } from '@tabler/icons-react';
import { useTranslations } from 'next-intl';
import { profileApi, reviewApi, uploadApi } from '@/lib/api';
import type { ProfileDto } from '@/lib/api';
import { MAX_PHOTO_MB, MAX_PHOTOS, MAX_REVIEW_BODY, isPhotoTooLarge, planPhotoAdd, validateReviewDraft } from '@/lib/app/reviewRules';
import { GLOW_FOCUS, GLOW_TAP } from '../ui/appStyles';

const SECTION_LABEL = 'text-[15px] font-bold text-glow-ink';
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

/**
 * 제품 화면 안 바텀시트에서 쓰는 후기 작성 폼. 별점 → 내용 → 사진 → 작성자 순서다.
 * 규칙(별점 필수, 본문 100자 이하, 사진 5장·장당 10MB)은 lib/app/reviewRules 를 화면과 API 가 같이 쓴다.
 */
export default function ReviewComposer({
  productId,
  onSubmitted,
  onCancel,
}: {
  productId: string;
  onSubmitted: () => void;
  onCancel: () => void;
}) {
  const t = useTranslations('app.reviewForm');
  const tSignup = useTranslations('auth.signup');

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
  const firstStarRef = useRef<HTMLButtonElement>(null);

  // 시트가 열리면 첫 번째 별에 포커스를 둔다.
  useEffect(() => {
    firstStarRef.current?.focus();
  }, []);

  // 시트를 닫을 때 미리보기 URL 을 돌려준다. 안 하면 메모리에 남는다.
  const photosRef = useRef(photos);
  photosRef.current = photos;
  useEffect(
    () => () => {
      photosRef.current.forEach((photo) => URL.revokeObjectURL(photo.previewUrl));
    },
    [],
  );

  useEffect(() => {
    let alive = true;
    profileApi
      .getMe()
      .then((me) => {
        if (!alive) return;
        setProfile(me);
        setProfilePhase(me ? 'ready' : 'empty');
      })
      .catch(() => alive && setProfilePhase('failed'));
    return () => {
      alive = false;
    };
  }, []);

  /* -------------------------------------------------------------- 사진 */

  const upload = useCallback(async (previewUrl: string, file: File) => {
    try {
      const remoteUrl = await uploadApi.uploadImage(file);
      setPhotos((prev) => prev.map((p) => (p.previewUrl === previewUrl ? { ...p, state: 'done', remoteUrl } : p)));
    } catch {
      setPhotos((prev) => prev.map((p) => (p.previewUrl === previewUrl ? { ...p, state: 'failed' } : p)));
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
    setPhotos((prev) => prev.map((p) => (p.previewUrl === photo.previewUrl ? { ...p, state: 'uploading' } : p)));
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
        productId,
        score: rating,
        body: body.trim(),
        photoUrls: photos
          .filter((photo) => photo.state === 'done' && photo.remoteUrl)
          .map((photo) => photo.remoteUrl as string),
      });
      onSubmitted();
    } catch {
      // 입력값은 그대로 둔다. 다시 시도만 하면 된다.
      setSubmitFailed(true);
      setSubmitting(false);
    }
  };

  const shownStars = hovered || rating;
  const showRatingProblem = showProblems && problems.includes('ratingRequired');
  const showBodyProblem = showProblems && problems.includes('bodyTooLong');

  const authorText =
    profilePhase === 'ready' && profile
      ? `${profile.nickname} · ${tSignup(`countries.${profile.country}`)} · ${tSignup(`skinType.options.${profile.skinType}.title`)}`
      : profilePhase === 'loading'
        ? t('profileLoading')
        : profilePhase === 'empty'
          ? t('profileEmpty')
          : t('profileFailed');

  return (
    <form
      className="flex flex-col gap-6"
      onSubmit={(event) => {
        event.preventDefault();
        void submit();
      }}
    >
      <section className="flex flex-col items-center gap-2 rounded-[20px] bg-glow-surface px-4 py-4">
        <h3 className={SECTION_LABEL}>{t('ratingLabel')}</h3>
        <div className="flex gap-1" onMouseLeave={() => setHovered(0)}>
          {STARS.map((n) => {
            const StarIcon = n <= shownStars ? IconStarFilled : IconStar;
            return (
              <button
                key={n}
                ref={n === 1 ? firstStarRef : undefined}
                type="button"
                aria-label={t('ratingStar', { n })}
                aria-pressed={n <= rating}
                onClick={() => setRating(n)}
                onMouseEnter={() => setHovered(n)}
                onFocus={() => setHovered(n)}
                onBlur={() => setHovered(0)}
                className={clsx(
                  'flex h-[44px] w-[44px] items-center justify-center rounded-[12px]',
                  n <= shownStars ? 'text-glow-primary' : 'text-glow-outlineStrong',
                  GLOW_TAP,
                )}
              >
                {/*
                  hover 로 빈 별 ↔ 채운 별 아이콘이 바뀌면 누른 요소(svg)가 사라져 클릭이 버려진다(휴대폰 탭 포함).
                  아이콘은 클릭을 받지 않게 해서 누르고 떼는 대상이 항상 버튼이 되게 한다.
                */}
                <StarIcon size={34} stroke={1.6} aria-hidden="true" className="pointer-events-none" />
              </button>
            );
          })}
        </div>
        <p aria-live="polite" className="sr-only">
          {rating > 0 ? t('ratingChosen', { n: rating }) : t('ratingNone')}
        </p>
        {showRatingProblem ? (
          <p role="alert" className="text-[12.5px] font-bold text-glow-danger">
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
          rows={5}
          value={body}
          onChange={(event) => setBody(event.target.value)}
          maxLength={MAX_REVIEW_BODY}
          placeholder={t('contentPlaceholder')}
          aria-describedby="review-body-count"
          className={clsx(
            'w-full resize-none rounded-[14px] border-[1.5px] bg-white p-4 text-[14.5px] leading-[1.6] text-glow-ink placeholder:text-glow-ink/45',
            showBodyProblem ? 'border-glow-danger' : 'border-glow-outline',
            GLOW_FOCUS,
          )}
        />
        <div className="flex items-center justify-between gap-2">
          {showBodyProblem ? (
            <p role="alert" className="text-[12.5px] font-bold text-glow-danger">
              {t('bodyTooLong', { max: MAX_REVIEW_BODY })}
            </p>
          ) : (
            <span />
          )}
          <span
            id="review-body-count"
            className={clsx(
              'shrink-0 text-[12px] font-bold',
              body.length >= MAX_REVIEW_BODY ? 'text-glow-danger' : 'text-glow-inkMuted',
            )}
          >
            {t('bodyCount', { count: body.length, max: MAX_REVIEW_BODY })}
          </span>
        </div>
      </section>

      <section className="flex flex-col gap-2">
        <h3 className={SECTION_LABEL}>
          {t('photoLabel')}{' '}
          <span className="text-[12.5px] font-medium text-glow-inkMuted">
            {photos.length}/{MAX_PHOTOS}
          </span>
        </h3>

        <div className="flex gap-2 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className={`flex h-[80px] w-[80px] shrink-0 flex-col items-center justify-center gap-1 rounded-[14px] border-[1.5px] border-dashed border-glow-primary/50 bg-glow-surface text-glow-ink ${GLOW_TAP}`}
          >
            <IconPlus size={20} stroke={2.2} aria-hidden="true" className="text-glow-primary" />
            <span className="text-[11.5px] font-bold leading-none">{t('photoAdd')}</span>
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
              className="relative h-[80px] w-[80px] shrink-0 overflow-hidden rounded-[14px] border border-glow-outline"
            >
              {/* blob: URL 이라 next/image 를 쓸 수 없다. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={photo.previewUrl} alt={photo.file.name} className="h-full w-full object-cover" />

              {photo.state !== 'done' ? (
                <span className="absolute inset-0 flex flex-col items-center justify-center gap-1 bg-white/85 px-1 text-center">
                  {photo.state === 'uploading' ? (
                    <>
                      <span
                        aria-hidden="true"
                        className="h-4 w-4 animate-spin rounded-full border-2 border-glow-primary border-t-transparent"
                      />
                      <span className="text-[10px] font-bold text-glow-inkMuted">{t('photoUploading')}</span>
                    </>
                  ) : (
                    <>
                      <IconAlertCircle size={16} stroke={2} aria-hidden="true" className="text-glow-danger" />
                      <button
                        type="button"
                        onClick={() => retryPhoto(photo)}
                        className={`rounded-full bg-glow-primary px-2 py-1 text-[10px] font-bold text-glow-ink ${GLOW_TAP}`}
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
                className={`absolute right-1 top-1 flex h-[24px] w-[24px] items-center justify-center rounded-full bg-white/90 text-glow-ink ${GLOW_TAP}`}
              >
                <IconX size={14} stroke={2.2} aria-hidden="true" />
              </button>
            </span>
          ))}
        </div>

        {photoNotice ? (
          <p role="alert" className="text-[12px] font-bold text-glow-danger">
            {photoNotice === 'tooLarge' ? t('photoTooLarge', { max: MAX_PHOTO_MB }) : t('photoLimit', { max: MAX_PHOTOS })}
          </p>
        ) : null}
      </section>

      {/* 작성자 정보는 프로필에서 가져와 보여 주기만 한다. */}
      <section className="flex flex-col gap-1 rounded-[14px] border border-glow-outline px-4 py-3">
        <span className="text-[12px] font-bold text-glow-inkMuted">{t('authorLabel')}</span>
        <span className={clsx('text-[14px] font-bold', profilePhase === 'ready' ? 'text-glow-ink' : 'text-glow-inkMuted')}>
          {authorText}
        </span>
        <span className="text-[12px] leading-[1.5] text-glow-inkMuted">{t('privacyNote')}</span>
      </section>

      {submitFailed ? (
        <p role="alert" className="text-[13px] font-bold text-glow-danger">
          {t('submitFailed')}
        </p>
      ) : null}
      {uploading ? <p className="text-[12.5px] font-medium text-glow-inkMuted">{t('waitForUpload')}</p> : null}

      <div className="flex gap-2">
        <button
          type="button"
          onClick={onCancel}
          className={`h-[48px] flex-1 rounded-[14px] border border-glow-outlineTint bg-glow-surface text-[15px] font-bold text-glow-ink ${GLOW_TAP}`}
        >
          {t('cancel')}
        </button>
        <button
          type="submit"
          aria-busy={submitting || undefined}
          className={`flex h-[48px] flex-[2] items-center justify-center gap-2 rounded-[14px] bg-glow-primary text-[15px] font-extrabold text-glow-ink active:scale-[0.98] ${GLOW_TAP}`}
        >
          {submitting ? (
            <span aria-hidden="true" className="h-4 w-4 animate-spin rounded-full border-2 border-glow-ink border-t-transparent" />
          ) : null}
          {submitting ? t('submitting') : t('submit')}
        </button>
      </div>
    </form>
  );
}
