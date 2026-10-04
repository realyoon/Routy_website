'use client';

import { forwardRef } from 'react';
import type { ButtonHTMLAttributes } from 'react';
import clsx from 'clsx';

export type ButtonVariant = 'primary' | 'outline' | 'ghost';
export type ButtonSize = 'md' | 'cta';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  /** md: 입력과 같은 48px / cta: 화면 하단 주 버튼 54px */
  size?: ButtonSize;
  /** 아이콘을 왼쪽에 붙일 때는 start */
  justify?: 'center' | 'start';
  /** 시각적으로만 흐리게. disabled 가 아니라 클릭은 그대로 동작한다. */
  dim?: boolean;
  loading?: boolean;
  fullWidth?: boolean;
}

/** 핑크 배경 위 글자는 흰색이 아니라 다크 슬레이트(glow-ink)다. */
const VARIANT: Record<ButtonVariant, string> = {
  primary: 'bg-glow-primary text-glow-ink',
  outline: 'border-[1.5px] border-glow-outline bg-white text-glow-ink',
  ghost: 'bg-transparent text-glow-inkMuted',
};

// 치수는 className 으로 덮어쓰지 않고 여기서만 정한다.
// Tailwind 는 클래스를 쓴 순서가 아니라 출력 순서로 이기기 때문이다.
const SIZE: Record<ButtonSize, string> = {
  md: 'h-[48px] rounded-[14px] px-5 text-[15px]',
  cta: 'h-[54px] rounded-[14px] px-5 text-[16px]',
};

const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  {
    variant = 'primary',
    size = 'md',
    justify = 'center',
    dim = false,
    loading = false,
    fullWidth = false,
    className,
    children,
    type = 'button',
    ...rest
  },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      aria-busy={loading || undefined}
      className={clsx(
        'touch-target ui-transition hover-fade inline-flex items-center gap-2',
        'font-bold leading-none',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-glow-primary focus-visible:ring-offset-2',
        justify === 'start' ? 'justify-start' : 'justify-center',
        SIZE[size],
        VARIANT[variant],
        fullWidth && 'w-full',
        dim && 'dimmed',
        className,
      )}
      {...rest}
    >
      {loading ? (
        <span
          className="h-3.5 w-3.5 shrink-0 animate-spin rounded-full border-[1.5px] border-current border-t-transparent"
          aria-hidden="true"
        />
      ) : null}
      {children}
    </button>
  );
});

export default Button;
