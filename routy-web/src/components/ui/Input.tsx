'use client';

import { forwardRef, useId, useState } from 'react';
import type { InputHTMLAttributes, ReactNode } from 'react';
import { IconEye, IconEyeOff } from '@tabler/icons-react';
import clsx from 'clsx';

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  /** 에러 메시지 슬롯. 값이 없어도 자리는 유지된다. */
  error?: string;
  /** 같은 자리에 초록 글씨로 띄우는 확인 문구. error 가 있으면 error 가 우선한다. */
  success?: string;
  dim?: boolean;
  /** 오른쪽 끝에 눈 모양 버튼을 달아 비밀번호를 보이고 숨긴다. */
  reveal?: boolean;
  revealShowLabel?: string;
  revealHideLabel?: string;
  /** 입력칸 오른쪽에 나란히 붙는 요소(예: 중복확인 버튼). 라벨·오류 줄과 겹치지 않고 입력칸 높이에 맞춰진다. */
  trailing?: ReactNode;
}

const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  {
    label,
    error,
    success,
    dim = false,
    reveal = false,
    revealShowLabel,
    revealHideLabel,
    trailing,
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

  // 아래 안내 줄에 띄울 문구. 오류가 있으면 오류가 이긴다.
  const message = error ?? success;

  // 부르는 쪽이 넘긴 설명과 안내 문구를 둘 다 연결한다.
  // 한쪽만 쓰면 다른 쪽이 스크린리더에서 사라진다.
  const describedByIds = [describedBy, message ? errorId : null].filter(Boolean).join(' ') || undefined;

  const resolvedType = reveal ? (revealed ? 'text' : 'password') : type;
  const RevealIcon = revealed ? IconEyeOff : IconEye;

  return (
    <div className={clsx('ui-transition flex w-full flex-col', dim && 'dimmed')}>
      {label ? (
        <label htmlFor={inputId} className="mb-2 text-[13px] font-bold text-glow-inkMuted">
          {label}
        </label>
      ) : null}

      <div className="flex items-stretch gap-2">
        <div className="relative min-w-0 flex-1">
          <input
            ref={ref}
            id={inputId}
            type={resolvedType}
            aria-invalid={error ? true : undefined}
            aria-describedby={describedByIds}
            className={clsx(
              'touch-target h-[48px] w-full rounded-[14px] border-[1.5px] bg-white px-4',
              'text-[15px] font-medium text-glow-ink placeholder:text-glow-ink/45',
              'ui-transition',
              error ? 'border-glow-danger' : 'border-glow-outline hover:border-glow-outlineStrong',
              // 포커스는 흐릿한 번짐 없이 2px 캔디 핑크 테두리 하나로 또렷하게 보인다.
              'focus:border-2 focus:border-glow-primary focus:outline-none',
              reveal && 'pr-12',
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
              className="ui-transition hover-fade absolute right-1 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-[12px] text-glow-inkMuted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-glow-primary"
            >
              <RevealIcon size={19} stroke={1.8} aria-hidden="true" />
            </button>
          ) : null}
        </div>
        {trailing}
      </div>

      {/* 비어 있어도 DOM 에 남겨 둔다. 그래야 문구가 채워질 때 스크린리더가 읽는다. */}
      <p
        id={errorId}
        role="alert"
        className={clsx(
          'mt-1 min-h-[19px] text-[13px] font-medium leading-[19px]',
          error ? 'text-glow-danger' : 'text-glow-success',
        )}
      >
        {message}
      </p>
    </div>
  );
});

export default Input;
