'use client';

import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import clsx from 'clsx';

export interface CollapseProps {
  open: boolean;
  children: ReactNode;
  /** 여는 버튼의 aria-controls 가 가리킬 id */
  id?: string;
  className?: string;
}

export default function Collapse({ open, children, id, className }: CollapseProps) {
  const innerRef = useRef<HTMLDivElement>(null);
  const [contentHeight, setContentHeight] = useState(0);

  useEffect(() => {
    const el = innerRef.current;
    if (!el) return;

    const sync = () => setContentHeight(el.scrollHeight);
    sync();

    const observer = new ResizeObserver(sync);
    observer.observe(el);
    return () => observer.disconnect();
  }, [children]);

  return (
    <div
      id={id}
      className={clsx('overflow-hidden', className)}
      style={{
        maxHeight: open ? contentHeight : 0,
        transition: 'max-height 0.18s ease',
      }}
      aria-hidden={!open}
    >
      {/* 접힌 동안은 inert 로 막는다. 안 하면 Tab 이 화면에 없는 버튼에 들어간다. */}
      <div ref={innerRef} inert={!open}>
        {children}
      </div>
    </div>
  );
}
