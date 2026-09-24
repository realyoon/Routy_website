'use client';

import { useEffect, useRef, useState } from 'react';
import { IconArrowLeft, IconPlus, IconStar, IconStarFilled, IconX } from '@tabler/icons-react';
import { useTranslations } from 'next-intl';
import AppHeader from '@/components/app/AppHeader';
import StageNotice from '@/components/app/StageNotice';
import { APP_FOCUS, APP_TAP } from '@/components/app/ui/appStyles';
import { Link } from '@/i18n/navigation';
import { MAX_PHOTOS, planPhotoAdd } from '@/lib/app/reviewFilters';
import { MOCK_AUTHOR, REVIEW_TARGET } from '@/lib/mock/appMock';

/** 섹션 제목은 전부 같은 모양이다. */
const SECTION_LABEL = 'text-[15px] font-bold text-brand-deep';

const STARS = [1, 2, 3, 4, 5];

interface LocalPhoto {
  /** URL.createObjectURL 결과. 파일마다 달라서 그대로 key 로 쓴다. */
  url: string;
  name: string;
}

/** 화면 3 — 후기 작성. 좌우 분할 없이 세로 한 컬럼 폼이다. */
export default function ReviewFormPage() {
  const t = useTranslations('app.reviewForm');
  const tSignup = useTranslations('auth.signup');

  // 전부 이 화면 안에서만 쓰는 값이다. 서버 전송은 다음 단계에서 붙인다.
  const [body, setBody] = useState('');
  const [rating, setRating] = useState(0);
  const [hovered, setHovered] = useState(0);
  const [photos, setPhotos] = useState<LocalPhoto[]>([]);
  const [limitHit, setLimitHit] = useState(false);

  const fileRef = useRef<HTMLInputElement>(null);

  // 미리보기로 만든 objectURL 은 화면을 떠날 때 돌려준다. 안 하면 메모리에 남는다.
  // photos 를 의존성에 넣으면 사진을 추가할 때마다 기존 URL 이 풀리므로 ref 로 최신 값만 본다.
  const photosRef = useRef(photos);
  photosRef.current = photos;
  useEffect(
    () => () => {
      photosRef.current.forEach((photo) => URL.revokeObjectURL(photo.url));
    },
    [],
  );

  const addPhotos = (fileList: FileList | null) => {
    const picked = Array.from(fileList ?? []);
    if (picked.length === 0) return;

    const { accepted, limitHit } = planPhotoAdd(photos.length, picked.length);
    setLimitHit(limitHit);

    const next = picked.slice(0, accepted).map((file) => ({
      url: URL.createObjectURL(file),
      name: file.name,
    }));
    if (next.length > 0) setPhotos((prev) => [...prev, ...next]);
  };

  const removePhoto = (url: string) => {
    URL.revokeObjectURL(url);
    setPhotos((prev) => prev.filter((photo) => photo.url !== url));
    setLimitHit(false);
  };

  // 마우스를 올린 곳까지 미리 채워 보여준다. 커서를 치우면 실제 선택값으로 돌아간다.
  const shownStars = hovered || rating;

  const authorRows = [
    { key: 'name', label: t('name'), value: MOCK_AUTHOR.name },
    { key: 'country', label: t('country'), value: tSignup(`countries.${MOCK_AUTHOR.country}`) },
    {
      key: 'skinType',
      label: t('skinType'),
      value: tSignup(`skinType.options.${MOCK_AUTHOR.skinType}.title`),
    },
  ];

  return (
    <div className="flex min-h-screen flex-col bg-white">
      <AppHeader />

      {/* 폼은 한 컬럼이라 너무 넓어지지 않게 가운데로 모은다. */}
      <main className="mx-auto w-full max-w-[760px] flex-1 px-6 py-8">
        <Link
          href="/app/reviews"
          className={`inline-flex items-center gap-1.5 rounded text-[14px] font-bold text-ink-500 ${APP_TAP}`}
        >
          <IconArrowLeft size={16} stroke={2} aria-hidden="true" />
          {t('back')}
        </Link>

        <h1 className="mt-3 text-[24px] font-bold leading-none text-ink-900">{t('title')}</h1>
        <p className="mt-2 text-[14px] text-brand-soft">{REVIEW_TARGET.productName}</p>

        <div className="mt-4">
          <StageNotice />
        </div>

        <form
          className="mt-7 flex flex-col gap-7"
          onSubmit={(event) => {
            // 아직 등록하지 않는다. 새로고침만 막는다.
            event.preventDefault();
          }}
        >
          <section className="flex flex-col gap-2">
            <h2 className={SECTION_LABEL}>{t('ratingLabel')}</h2>

            <div className="flex gap-1.5" onMouseLeave={() => setHovered(0)}>
              {STARS.map((n) => {
                const filled = n <= shownStars;
                const StarIcon = filled ? IconStarFilled : IconStar;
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

            {/* 선택 결과를 스크린리더에도 알린다. */}
            <p aria-live="polite" className="sr-only">
              {rating > 0 ? t('ratingChosen', { n: rating }) : t('ratingNone')}
            </p>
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
              className={`w-full resize-none rounded-[11px] border border-edge bg-white p-4 text-[14.5px] leading-[1.6] text-ink-900 placeholder:text-ghost ${APP_FOCUS}`}
            />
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

              {/* 서버로 올리지 않는다. 고른 파일을 그 자리에서 미리 보여 주기만 한다. */}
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
                  key={photo.url}
                  className="relative h-[96px] w-[96px] shrink-0 overflow-hidden rounded-[11px] border border-edge"
                >
                  {/* blob: URL 이라 next/image 를 쓸 수 없다. */}
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={photo.url} alt={photo.name} className="h-full w-full object-cover" />

                  <button
                    type="button"
                    aria-label={`${t('photoRemove')} ${photo.name}`}
                    onClick={() => removePhoto(photo.url)}
                    className={`absolute right-1 top-1 flex h-[24px] w-[24px] items-center justify-center rounded-full bg-white/90 text-ink-700 ${APP_TAP}`}
                  >
                    <IconX size={14} stroke={2.2} aria-hidden="true" />
                  </button>
                </span>
              ))}
            </div>

            {limitHit ? (
              <p role="alert" className="text-[12px] text-brand">
                {t('photoLimit', { max: MAX_PHOTOS })}
              </p>
            ) : null}
          </section>

          <section className="flex flex-col gap-2">
            <div className="flex flex-wrap items-baseline gap-x-2">
              <h2 className={SECTION_LABEL}>{t('authorLabel')}</h2>
              <span className="text-[12px] text-ink-400">{t('authorNote')}</span>
            </div>

            {/* 프로필이 붙기 전까지는 읽기 전용이다. */}
            <div className="flex flex-col gap-3 rounded-[11px] bg-mist-tint p-4">
              {authorRows.map((row) => (
                <div key={row.key} className="flex flex-col gap-1">
                  <label
                    htmlFor={`author-${row.key}`}
                    className="text-[12.5px] font-bold text-ink-500"
                  >
                    {row.label}
                  </label>
                  <input
                    id={`author-${row.key}`}
                    type="text"
                    value={row.value}
                    disabled
                    readOnly
                    className="h-[36px] w-full rounded-[9px] border border-edge bg-mist px-3 text-[14px] text-ink-400"
                  />
                </div>
              ))}

              <p className="text-[12px] leading-[1.5] text-ink-400">{t('privacyNote')}</p>
            </div>
          </section>

          <div className="flex gap-2">
            <Link
              href="/app/reviews"
              className={`flex flex-1 items-center justify-center rounded-[11px] bg-mist py-[14px] text-[15px] font-bold text-ink-500 ${APP_TAP}`}
            >
              {t('cancel')}
            </Link>
            <button
              type="submit"
              className={`flex flex-[2] items-center justify-center rounded-[11px] bg-brand py-[14px] text-[15px] font-bold text-white ${APP_TAP}`}
            >
              {t('submit')}
            </button>
          </div>
        </form>
      </main>
    </div>
  );
}
