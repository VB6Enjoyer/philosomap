import { useEffect, useRef, type ReactNode } from 'react';

interface PageHeadingProps {
  children: ReactNode;
  /** Whether it takes the focus as it appears, so that keyboards and screen readers start from it. */
  takesFocus: boolean;
  level?: 1 | 2;
}

/** The heading of what has just replaced something else on the page. */
export function PageHeading({ children, takesFocus, level = 1 }: PageHeadingProps) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (takesFocus) heading.current?.focus();
  }, [takesFocus]);
  const Tag = `h${level}` as const;
  return (
    <Tag ref={heading} tabIndex={-1}>
      {children}
    </Tag>
  );
}
