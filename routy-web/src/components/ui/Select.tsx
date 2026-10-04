'use client';

import { forwardRef, useEffect, useId, useRef, useState } from 'react';
import type { KeyboardEvent } from 'react';
import { IconCheck, IconChevronDown } from '@tabler/icons-react';
import clsx from 'clsx';

export interface SelectOption {
  value: string;
  label: string;
}

export interface SelectProps {
  label?: string;
  error?: string;
  dim?: boolean;
  id?: string;
  name?: string;
  /** 지금 고른 값. 옵션에 없는 값(빈 문자열 등)이면 고르지 않은 상태로 보고 placeholder 를 띄운다. */
  value: string;
  options: SelectOption[];
  /** 고른 값이 없을 때 트리거에 보이는 안내 문구 */
  placeholder?: string;
  /** 값이 실제로 바뀔 때만 부른다. 네이티브 select 의 change 이벤트와 같은 규칙이다. */
  onChange: (value: string) => void;
  onBlur?: () => void;
  'aria-describedby'?: string;
  className?: string;
}

const OPEN_KEYS = ['ArrowDown', 'ArrowUp', 'Enter', ' '];

/**
 * 커스텀 드롭다운. 트리거 버튼 바로 아래로 옵션 리스트가 이어진다.
 * 열리면 트리거 아래 모서리가 각지고 리스트와 테두리가 하나처럼 붙는다.
 *
 * 접근성은 WAI-ARIA 의 select-only combobox 패턴을 따른다.
 * 포커스는 트리거에 남고 aria-activedescendant 로 현재 옵션을 알린다.
 *   닫힘: 아래·위 화살표, Enter, Space 로 연다
 *   열림: 아래·위 화살표, Home, End 로 이동 / Enter, Space 로 고르기 / Esc 로 닫기 / Tab 은 닫고 다음으로
 *
 * 폼 연동은 react-hook-form 의 Controller 가 맡는다. ref 는 트리거 버튼으로 이어져
 * 제출 시 오류가 있으면 이 버튼으로 포커스가 온다.
 */
const Select = forwardRef<HTMLButtonElement, SelectProps>(function Select(
  {
    label,
    error,
    dim = false,
    id,
    name,
    value,
    options,
    placeholder,
    onChange,
    onBlur,
    'aria-describedby': describedBy,
    className,
  },
  ref,
) {
  const autoId = useId();
  const triggerId = id ?? autoId;
  const labelId = `${triggerId}-label`;
  const listId = `${triggerId}-list`;
  const errorId = `${triggerId}-error`;
  const optionId = (index: number) => `${triggerId}-option-${index}`;

  const rootRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);

  const selectedIndex = options.findIndex((option) => option.value === value);
  const selected = selectedIndex >= 0 ? options[selectedIndex] : null;

  // 부르는 쪽이 넘긴 설명과 오류 메시지를 둘 다 연결한다.
  const describedByIds = [describedBy, error ? errorId : null].filter(Boolean).join(' ') || undefined;

  const openList = () => {
    setActive(selectedIndex >= 0 ? selectedIndex : 0);
    setOpen(true);
  };

  const close = () => {
    setOpen(false);
    setActive(-1);
  };

  const choose = (index: number) => {
    const option = options[index];
    if (!option) return;
    if (option.value !== value) onChange(option.value);
    close();
  };

  // 바깥을 누르면 닫는다.
  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) close();
    };
    document.addEventListener('pointerdown', handlePointerDown);
    return () => document.removeEventListener('pointerdown', handlePointerDown);
  }, [open]);

  // 키보드로 움직인 옵션이 리스트 밖으로 나가지 않게 한다.
  const activeOptionId = open && active >= 0 ? optionId(active) : undefined;
  useEffect(() => {
    if (activeOptionId) document.getElementById(activeOptionId)?.scrollIntoView({ block: 'nearest' });
  }, [activeOptionId]);

  const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    const last = options.length - 1;

    if (!open) {
      if (OPEN_KEYS.includes(event.key)) {
        event.preventDefault();
        openList();
      }
      return;
    }

    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault();
        setActive((prev) => Math.min(prev + 1, last));
        break;
      case 'ArrowUp':
        event.preventDefault();
        setActive((prev) => Math.max(prev - 1, 0));
        break;
      case 'Home':
        event.preventDefault();
        setActive(0);
        break;
      case 'End':
        event.preventDefault();
        setActive(last);
        break;
      case 'Enter':
      case ' ':
        event.preventDefault();
        choose(active);
        break;
      case 'Escape':
        event.preventDefault();
        close();
        break;
      case 'Tab':
        close();
        break;
      default:
        break;
    }
  };

  return (
    <div
      ref={rootRef}
      className={clsx('ui-transition flex w-full flex-col', dim && 'dimmed', className)}
    >
      {label ? (
        <label id={labelId} htmlFor={triggerId} className="mb-2 text-[13px] font-bold text-glow-inkMuted">
          {label}
        </label>
      ) : null}

      <div className="relative">
        <button
          ref={ref}
          id={triggerId}
          name={name}
          type="button"
          role="combobox"
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-controls={listId}
          aria-labelledby={label ? labelId : undefined}
          aria-activedescendant={activeOptionId}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedByIds}
          onClick={() => (open ? close() : openList())}
          onKeyDown={handleKeyDown}
          onBlur={() => {
            close();
            onBlur?.();
          }}
          className={clsx(
            'touch-target ui-transition flex h-[48px] w-full items-center justify-between gap-2 bg-white pl-4 pr-3 text-left',
            'text-[15px] font-medium focus-visible:outline-none',
            open
              ? // 열리면 아래 모서리가 각지고 리스트와 한 덩어리가 된다. 아래 테두리만 옅게 남겨 구분선으로 쓴다.
                'rounded-t-[14px] rounded-b-none border-2 border-glow-primary border-b-glow-outline'
              : clsx(
                  'hover-fade rounded-[14px] border-[1.5px]',
                  // 키보드 포커스도 입력칸처럼 흐릿한 번짐 없이 2px 테두리로 보인다.
                  'focus-visible:border-2 focus-visible:border-glow-primary',
                  error ? 'border-glow-danger' : 'border-glow-outline',
                ),
          )}
        >
          <span className={clsx('truncate', selected ? 'text-glow-ink' : 'text-glow-ink/45')}>
            {selected ? selected.label : placeholder}
          </span>
          <IconChevronDown
            size={19}
            stroke={2}
            aria-hidden="true"
            className={clsx(
              'shrink-0 text-glow-inkMuted transition-transform duration-200 ease-out',
              open && 'rotate-180',
            )}
          />
        </button>

        {open ? (
          <ul
            id={listId}
            role="listbox"
            aria-labelledby={label ? labelId : undefined}
            // 옵션을 눌러도 트리거의 포커스가 빠지지 않게 한다. 빠지면 blur 로 먼저 닫힌다.
            onMouseDown={(event) => event.preventDefault()}
            className="absolute inset-x-0 top-full z-20 max-h-[240px] overflow-y-auto rounded-b-[14px] border-2 border-t-0 border-glow-primary bg-white py-1 shadow-glow"
          >
            {options.map((option, index) => {
              const isSelected = index === selectedIndex;
              return (
                <li
                  key={option.value}
                  id={optionId(index)}
                  role="option"
                  aria-selected={isSelected}
                  onMouseEnter={() => setActive(index)}
                  onClick={() => choose(index)}
                  className={clsx(
                    'flex min-h-[44px] cursor-pointer items-center justify-between gap-2 px-4 text-[15px]',
                    // 옵션은 옅어지는 대신 연핑크 배경으로 hover·키보드 위치를 보여 준다.
                    index === active && 'bg-glow-surface',
                    isSelected ? 'font-bold text-glow-primary' : 'font-medium text-glow-ink',
                  )}
                >
                  <span className="truncate">{option.label}</span>
                  {isSelected ? (
                    <IconCheck size={17} stroke={2.2} aria-hidden="true" className="shrink-0" />
                  ) : null}
                </li>
              );
            })}
          </ul>
        ) : null}
      </div>

      {/* 비어 있어도 DOM 에 남겨 둔다. 그래야 문구가 채워질 때 스크린리더가 읽는다. */}
      <p
        id={errorId}
        role="alert"
        className="mt-1 min-h-[19px] text-[13px] font-medium leading-[19px] text-glow-danger"
      >
        {error}
      </p>
    </div>
  );
});

export default Select;
