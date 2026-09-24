'use client';

import { IconPhoto } from '@tabler/icons-react';
import clsx from 'clsx';

export interface PhotoSlotProps {
  /** public 폴더 기준 경로나 URL 하나만 넘기면 바로 사진이 채워진다. */
  src?: string;
  alt?: string;
  /** 플레이스홀더 안내 문구. 문구는 호출하는 쪽에서 번역해 넘긴다. */
  hint?: string;
  /** 기본 비율 클래스. false 를 주면 높이를 직접 지정할 수 있다. */
  aspect?: string | false;
  className?: string;
}

export default function PhotoSlot({
  src,
  alt = '',
  hint,
  aspect = 'aspect-[4/3]',
  className,
}: PhotoSlotProps) {
  if (!src) {
    return (
      <div
        className={clsx(
          'flex w-full flex-col items-center justify-center gap-1 rounded-[14px]',
          'border-[1.5px] border-dashed border-[#E0B9C6] bg-[#F7ECF0]',
          aspect,
          className,
        )}
      >
        <IconPhoto size={28} stroke={1.5} aria-hidden="true" className="text-pink-400" />
        {hint ? (
          <span className="px-3 text-center text-[12px] font-medium leading-tight text-pink-700">
            {hint}
          </span>
        ) : null}
      </div>
    );
  }

  return (
    <div className={clsx('w-full overflow-hidden rounded-[14px] bg-lineSoft', aspect, className)}>
      {/* next/image 는 임의 경로를 바로 못 받으므로 의도적으로 img 를 쓴다. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt={alt} className="h-full w-full object-cover" />
    </div>
  );
}
