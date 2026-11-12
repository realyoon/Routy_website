'use client';

import clsx from 'clsx';
import { useTranslations } from 'next-intl';
import type { ReviewSummaryDto } from '@/lib/api';
import Stars from './Stars';

const SCORES = [5, 4, 3, 2, 1] as const;

/**
 * 평균 별점(왼쪽)과 별점별 분포 막대(오른쪽). 가장 많은 칸만 캔디 핑크로 채우고 개수 배지를 단다.
 * 숫자는 전부 후기 저장소에서 계산한 값이다.
 */
export default function ReviewSummaryCard({ summary }: { summary: ReviewSummaryDto }) {
  const t = useTranslations('app.product.summary');
  const max = Math.max(...summary.distribution, 0);
  const peak = summary.distribution.indexOf(max);

  return (
    <section
      aria-label={t('label')}
      className="flex items-stretch rounded-[20px] border border-glow-outlineTint bg-glow-surface px-4 py-5"
    >
      <div className="flex flex-1 flex-col items-center justify-center gap-1.5">
        <span className="text-[40px] font-extrabold leading-none tracking-[-0.02em] text-glow-ink">
          {summary.count > 0 ? summary.average.toFixed(2) : '-'}
        </span>
        <Stars score={summary.average} size={18} />
        <span className="text-[12px] font-medium text-glow-inkMuted">{t('count', { count: summary.count })}</span>
      </div>

      <span aria-hidden="true" className="mx-3 w-px bg-glow-outline" />

      <ul className="flex flex-1 items-end justify-center gap-3" aria-label={t('distribution')}>
        {SCORES.map((score, index) => {
          const value = summary.distribution[index];
          const isPeak = max > 0 && index === peak;
          const height = max > 0 ? Math.max((value / max) * 64, value > 0 ? 6 : 0) : 0;
          return (
            <li key={score} className="flex flex-col items-center gap-1.5">
              <span
                className={clsx(
                  'rounded-full px-1.5 py-[2px] text-[10.5px] font-bold leading-none',
                  isPeak ? 'bg-glow-accent text-glow-ink' : 'invisible',
                )}
              >
                {value}
              </span>
              <span className="relative flex h-[64px] w-[8px] items-end overflow-hidden rounded-full bg-white">
                <span
                  className={clsx('w-full rounded-full', isPeak ? 'bg-glow-primary' : 'bg-glow-outlineStrong')}
                  style={{ height }}
                />
              </span>
              <span
                className={clsx('whitespace-nowrap text-[11.5px] font-bold leading-none', isPeak ? 'text-glow-ink' : 'text-glow-inkMuted')}
              >
                {t('score', { n: score })}
              </span>
              <span className="sr-only">{t('scoreCount', { n: score, count: value })}</span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
