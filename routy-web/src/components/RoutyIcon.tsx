import Image from 'next/image';
import clsx from 'clsx';

interface RoutyIconProps {
  /** 정사각형 한 변(px) */
  size: number;
  className?: string;
  priority?: boolean;
}

/**
 * Routy 앱 아이콘 그림 (핑크 바탕 + 흰 r + 라임 별). 로고 글자(RoutyLogo) 옆에 둔다.
 * 원본은 public/Routy_logo_ikon.png, 화면에는 192px 로 줄인 routy-icon.png 를 쓴다.
 */
export default function RoutyIcon({ size, className, priority = false }: RoutyIconProps) {
  return (
    <Image
      src="/routy-icon.png"
      alt=""
      aria-hidden="true"
      width={size}
      height={size}
      priority={priority}
      className={clsx('block shrink-0 select-none', className)}
    />
  );
}
