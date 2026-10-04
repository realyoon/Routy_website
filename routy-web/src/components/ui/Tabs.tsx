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

/**
 * pill 탭. 연핑크 서페이스 레일 안에서 선택된 탭만 캔디 핑크로 채운다.
 * 핑크 배경 위 글자는 다크 슬레이트(glow-ink)다.
 */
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
        'ui-transition inline-flex w-full gap-1 rounded-full border border-glow-outlineTint bg-glow-surface p-[4px]',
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
              'touch-target ui-transition hover-fade flex-1 rounded-full px-4 py-[10px]',
              'text-[15px] leading-none',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-glow-primary focus-visible:ring-offset-2',
              selected
                ? 'bg-glow-primary font-extrabold text-glow-ink'
                : 'bg-transparent font-bold text-glow-inkMuted',
            )}
          >
            {item.label}
          </button>
        );
      })}
    </div>
  );
}
