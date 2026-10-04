'use client';

import { IconArrowLeft } from '@tabler/icons-react';
import { Link } from '@/i18n/navigation';
import { GLOW_TAP } from './ui/appStyles';

export interface ReviewsTopBarProps {
  title: string;
  /** 뒤로가기 버튼이 갈 곳. 언어 접두사는 Link 가 붙인다. */
  backHref: string;
  /** 아이콘만 있는 버튼이라 스크린리더용 이름이 필요하다. */
  backLabel: string;
}

/**
 * 후기 목록·후기 작성 화면이 같이 쓰는 상단 고정 바.
 * Glow 색과 Plus Jakarta Sans 를 쓴다. 후기 작성 화면은 본문 폼 색은 예전 그대로고 이 바만 맞춘다.
 * 스크롤 영역 바깥에 두어 스크롤해도 움직이지 않는다. 높이 56px, 아래 1.5px 경계선.
 */
export default function ReviewsTopBar({ title, backHref, backLabel }: ReviewsTopBarProps) {
  return (
    <header className="flex h-[56px] shrink-0 items-center gap-1 border-b-[1.5px] border-glow-outline bg-white px-2 font-glow">
      <Link
        href={backHref}
        aria-label={backLabel}
        className={`flex h-[44px] w-[44px] shrink-0 items-center justify-center rounded-[14px] text-glow-ink ${GLOW_TAP}`}
      >
        <IconArrowLeft size={22} stroke={2} aria-hidden="true" />
      </Link>
      <h1 className="truncate text-[17px] font-extrabold leading-none text-glow-ink">{title}</h1>
    </header>
  );
}
