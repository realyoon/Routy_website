'use client';

import { forwardRef, useId, useState } from 'react';
import type { InputHTMLAttributes } from 'react';
import { IconEye, IconEyeOff } from '@tabler/icons-react';
import clsx from 'clsx';

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  /** 에러 메시지 슬롯. 값이 없어도 자리는 유지된다. */
  error?: string;
  dim?: boolean;
  /** 오른쪽 끝에 눈 모양 버튼을 달아 비밀번호를 보이고 숨긴다. */
  reveal?: boolean;
  revealShowLabel?: string;
  revealHideLabel?: string;
}

const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  {
    label,
    error,
    dim = false,
    reveal = false,
    revealShowLabel,
    revealHideLabel,
    className,
    id,
    type = 'text',
    'aria-describedby': describedBy,
    ...rest
  },
  ref,
) {
  const autoId = useId();
  const inputId = id ?? autoId;
  const errorId = `${inputId}-error`;
  const [revealed, setRevealed] = useState(false);

  // 부르는 쪽이 넘긴 설명과 오류 메시지를 둘 다 연결한다.
  // 한쪽만 쓰면 다른 쪽이 스크린리더에서 사라진다.
  const describedByIds = [describedBy, error ? errorId : null].filter(Boolean).join(' ') || undefined;

  const resolvedType = reveal ? (revealed ? 'text' : 'password') : type;
  const RevealIcon = revealed ? IconEyeOff : IconEye;

  return (
    <div className={clsx('ui-transition flex w-full flex-col', dim && 'dimmed')}>
      {label ? (
        <label htmlFor={inputId} className="mb-2 text-[13.5px] font-bold text-ink-700">
          {label}
        </label>
      ) : null}

      <div className="relative">
        <input
          ref={ref}
          id={inputId}
          type={resolvedType}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedByIds}
          className={clsx(
            'touch-target h-[48px] w-full rounded-[11px] border border-line bg-white px-4',
            'text-[15px] text-ink-900 placeholder:text-ink-400',
            'ui-transition',
            'hover:border-pink-400 focus:border-pink-400',
            'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-400 focus-visible:ring-offset-2',
            reveal && 'pr-12',
            error && 'border-danger',
            className,
          )}
          {...rest}
        />

        {reveal ? (
          <button
            type="button"
            onClick={() => setRevealed((prev) => !prev)}
            aria-label={revealed ? revealHideLabel : revealShowLabel}
            aria-pressed={revealed}
            className="ui-transition absolute right-1 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-[9px] text-ink-500 hover:text-ink-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-400"
          >
            <RevealIcon size={19} stroke={1.8} aria-hidden="true" />
          </button>
        ) : null}
      </div>

      {/* 비어 있어도 DOM 에 남겨 둔다. 그래야 문구가 채워질 때 스크린리더가 읽는다. */}
      <p
        id={errorId}
        role="alert"
        className="mt-1 min-h-[19px] text-[13px] leading-[19px] text-danger"
      >
        {error}
      </p>
    </div>
  );
});

export default Input;
