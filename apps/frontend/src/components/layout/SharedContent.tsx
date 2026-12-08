'use client';
import { MAIN_CONTENT_ID } from '@/components/layout/SkipLink';
import { cn } from '@/lib/utils';
import { ReactNode } from 'react';

interface SharedContentProps {
  children: ReactNode;
  className?: string;
  mainClassName?: string;
}

export const SharedContent = ({
  children,
  className,
  mainClassName = 'h-full w-full overflow-y-auto [scrollbar-gutter:stable]',
}: SharedContentProps) => (
  <div className="flex-1 min-h-0">
    {/* The SkipLink targeting this <main> is mounted by the layout (AppShell), not here:
        the embed layout has no navigation to skip, so it mounts none. */}
    <main
      id={MAIN_CONTENT_ID}
      tabIndex={-1}
      className={cn(mainClassName, 'relative focus:outline-none')}>
      <div className={cn('flex flex-col min-h-full', className)}>
        {children}
      </div>
    </main>
  </div>
);
