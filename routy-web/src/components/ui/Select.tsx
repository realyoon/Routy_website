'use client';

import { forwardRef, useId } from 'react';
import type { SelectHTMLAttributes } from 'react';
import { IconChevronDown } from '@tabler/icons-react';
import clsx from 'clsx';

export interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  error?: string;
  dim?: boolean;
}

const Select = forwardRef<HTMLSelectElement, SelectProps>(function Select(
  { label, error, dim = false, className, id, children, 'aria-describedby': describedBy, ...rest },
  ref,
) {
  const autoId = useId();
  const selectId = id ?? autoId;
  const errorId = `${selectId}-error`;

  // 부르는 쪽이 넘긴 설명과 오류 메시지를 둘 다 연결한다.
  const describedByIds = [describedBy, error ? errorId : null].filter(Boolean).join(' ') || undefined;

  return (
    <div className={clsx('flex w-full flex-col ui-transition', dim && 'dimmed')}>
      {label ? (
        <label htmlFor={selectId} className="mb-2 text-[13.5px] font-bold text-ink-700">
          {label}
        </label>
      ) : null}

      <div className="relative">
        <select
          ref={ref}
          id={selectId}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedByIds}
          className={clsx(
            'touch-target h-[48px] w-full appearance-none rounded-[11px] border border-line bg-white pl-4 pr-10',
            'text-[15px] text-ink-900',
            'ui-transition',
            'hover:border-pink-400 focus:border-pink-400',
            'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-400 focus-visible:ring-offset-2',
            error && 'border-danger',
            className,
          )}
          {...rest}
        >
          {children}
        </select>

        <IconChevronDown
          size={19}
          stroke={2}
          aria-hidden="true"
          className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-ink-500"
        />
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

export default Select;
