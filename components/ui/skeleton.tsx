import * as React from 'react';
import { cn } from '@/lib/utils';

export interface SkeletonProps extends React.HTMLAttributes<HTMLDivElement> {
  /** Render a shimmer animation instead of a static pulse. */
  shimmer?: boolean;
}

/**
 * Base skeleton primitive. Renders a theme-aware placeholder block.
 * Uses `bg-muted` so it adapts to light/dark themes automatically.
 */
const Skeleton = React.forwardRef<HTMLDivElement, SkeletonProps>(
  ({ className, shimmer = true, ...props }, ref) => {
    return (
      <div
        ref={ref}
        aria-hidden="true"
        className={cn(
          'relative overflow-hidden rounded-md bg-muted',
          shimmer
            ? 'before:absolute before:inset-0 before:-translate-x-full before:animate-[shimmer_1.6s_infinite] before:bg-gradient-to-r before:from-transparent before:via-foreground/10 before:to-transparent'
            : 'animate-pulse',
          className
        )}
        {...props}
      />
    );
  }
);
Skeleton.displayName = 'Skeleton';

export interface SkeletonTextProps extends React.HTMLAttributes<HTMLDivElement> {
  /** Number of lines to render. */
  lines?: number;
  /** Width of the last line (e.g. '60%'). */
  lastLineWidth?: string;
  /** Height of each line. */
  lineHeight?: string;
  /** Gap between lines. */
  gap?: string;
  shimmer?: boolean;
}

/**
 * Composable text skeleton. Renders multiple lines of placeholder text.
 */
const SkeletonText = React.forwardRef<HTMLDivElement, SkeletonTextProps>(
  (
    {
      className,
      lines = 3,
      lastLineWidth = '60%',
      lineHeight = 'h-4',
      gap = 'gap-2',
      shimmer = true,
      ...props
    },
    ref
  ) => {
    return (
      <div ref={ref} className={cn('flex flex-col', gap, className)} {...props}>
        {Array.from({ length: lines }).map((_, index) => (
          <Skeleton
            key={index}
            shimmer={shimmer}
            className={cn(lineHeight, 'w-full')}
            style={
              index === lines - 1 && lines > 1
                ? { width: lastLineWidth }
                : undefined
            }
          />
        ))}
      </div>
    );
  }
);
SkeletonText.displayName = 'SkeletonText';

export interface SkeletonCircleProps extends React.HTMLAttributes<HTMLDivElement> {
  /** Diameter of the circle (e.g. 'h-10 w-10'). */
  size?: string;
  shimmer?: boolean;
}

/**
 * Composable circular skeleton, useful for avatars and icons.
 */
const SkeletonCircle = React.forwardRef<HTMLDivElement, SkeletonCircleProps>(
  ({ className, size = 'h-10 w-10', shimmer = true, ...props }, ref) => {
    return (
      <Skeleton
        ref={ref}
        shimmer={shimmer}
        className={cn('rounded-full', size, className)}
        {...props}
      />
    );
  }
);
SkeletonCircle.displayName = 'SkeletonCircle';

export interface SkeletonBlockProps extends React.HTMLAttributes<HTMLDivElement> {
  shimmer?: boolean;
}

/**
 * Composable rectangular block skeleton.
 */
const SkeletonBlock = React.forwardRef<HTMLDivElement, SkeletonBlockProps>(
  ({ className, shimmer = true, ...props }, ref) => {
    return (
      <Skeleton
        ref={ref}
        shimmer={shimmer}
        className={cn('rounded-lg', className)}
        {...props}
      />
    );
  }
);
SkeletonBlock.displayName = 'SkeletonBlock';

export interface SkeletonStatusProps extends React.HTMLAttributes<HTMLDivElement> {
  /** Accessible loading message announced to screen readers. */
  label?: string;
}

/**
 * Wrapper that provides accessible loading semantics (`role="status"` +
 * visually hidden text) around any skeleton composition.
 */
const SkeletonStatus = React.forwardRef<HTMLDivElement, SkeletonStatusProps>(
  ({ className, label = 'Loading…', children, ...props }, ref) => {
    return (
      <div
        ref={ref}
        role="status"
        aria-live="polite"
        aria-busy="true"
        className={cn(className)}
        {...props}
      >
        {children}
        <span className="sr-only">{label}</span>
      </div>
    );
  }
);
SkeletonStatus.displayName = 'SkeletonStatus';

export { Skeleton, SkeletonText, SkeletonCircle, SkeletonBlock, SkeletonStatus };
export default Skeleton;
</｜｜DSML｜｜ parameter>
</｜｜DSML｜｜ invoke>
</｜｜DSML｜｜ calls>