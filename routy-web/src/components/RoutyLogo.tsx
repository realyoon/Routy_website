import Image from 'next/image';
import clsx from 'clsx';

/** 로고 원본 비율 (public/routy-wordmark.png, 900×293) */
const RATIO = 900 / 293;

interface RoutyLogoProps {
  /** 로고 높이(px). 너비는 비율대로 정해진다. */
  height: number;
  className?: string;
  /** 첫 화면처럼 바로 보이는 곳이면 true (먼저 불러온다) */
  priority?: boolean;
  /**
   * 아이콘(RoutyIcon) 바로 뒤에 둘 때 true. 'r' 이 기울어진 글자라 같은 간격이어도 멀어 보여서,
   * 로고 높이의 20%만큼 아이콘 쪽으로 당긴다.
   */
  afterIcon?: boolean;
}

/**
 * Routy 로고 (글자 'routy' + 라임 별). 예전 '핑크 마크 + Routy 글자' 조합을 대신한다.
 * 원본은 public/Routy_logo.png, 화면에는 여백을 잘라 가볍게 만든 routy-wordmark.png 를 쓴다.
 */
export default function RoutyLogo({ height, className, priority = false, afterIcon = false }: RoutyLogoProps) {
  return (
    <Image
      src="/routy-wordmark.png"
      alt="Routy"
      width={Math.round(height * RATIO)}
      height={height}
      priority={priority}
      className={clsx('block h-auto shrink-0 select-none', className)}
      style={{ height, width: 'auto', ...(afterIcon ? { marginLeft: -Math.round(height * 0.2) } : {}) }}
    />
  );
}
