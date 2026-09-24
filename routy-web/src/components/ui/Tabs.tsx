'use client';

import clsx from 'clsx';

export interface TabItem {
  value: string;
  label: string;
  /** 이 탭이 제어하는 패널의 id. 라우트 이동형 탭에는 없어도 된다. */
  controls?: string;
}

export interface TabsProps {
  items: TabItem[];
  value: string;
  onChange: (value: string) => void;
  dim?: boolean;
  /** 탭 목록 전체를 설명하는 이름. 스크린리더용. */
  label?: string;
  className?: string;
}

export default function Tabs({ items, value, onChange, dim = false, label, className }: TabsProps) {
  // 탭 패턴은 roving tabindex 라서 좌우 화살표로 이동할 수 있어야 한다.
  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    const index = items.findIndex((item) => item.value === value);
    if (index < 0) return;

    let next = -1;
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') next = (index + 1) % items.length;
    else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp')
      next = (index - 1 + items.length) % items.length;
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = items.length - 1;
    if (next < 0) return;

    event.preventDefault();
    onChange(items[next].value);
    const buttons = event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="tab"]');
    buttons[next]?.focus();
  };

  return (
    <div
      role="tablist"
      aria-label={label}
      onKeyDown={handleKeyDown}
      className={clsx(
        'ui-transition inline-flex w-full gap-1 rounded-[11px] bg-[#F7F4F5] p-[4px]',
        dim && 'dimmed',
        className,
      )}
    >
      {items.map((item) => {
        const selected = item.value === value;
        return (
          <button
            key={item.value}
            type="button"
            role="tab"
            aria-selected={selected}
            aria-controls={item.controls}
            tabIndex={selected ? 0 : -1}
            onClick={() => onChange(item.value)}
            className={clsx(
              'touch-target ui-transition flex-1 rounded-[9px] px-4 py-[9px]',
              'text-[15.5px] font-bold leading-none',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-400 focus-visible:ring-offset-2',
              selected ? 'bg-white text-pink-600' : 'bg-transparent text-ink-500 hover:text-ink-700',
            )}
          >
            {item.label}
          </button>
        );
      })}
    </div>
  );
}
