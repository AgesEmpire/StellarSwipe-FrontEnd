"use client";

import {
  animate,
  motion,
  useMotionValue,
  useReducedMotion,
  useTransform,
  type PanInfo,
  type Transition,
} from "framer-motion";
import { useRef, type ReactNode } from "react";
import { EmptyState } from "@/components/ui/empty-state";
import {
  SWIPE_THRESHOLD,
  VELOCITY_THRESHOLD,
  type SwipeAction,
} from "@/lib/signalGestures";
import { cn } from "@/lib/utils";

type CommittedSwipe = Exclude<SwipeAction, "none">;

const DEFAULT_VISIBLE_COUNT = 3;
/** Each layer behind the active card is scaled down by this much per depth step. */
const LAYER_SCALE_STEP = 0.05;
/** Each layer behind the active card sits this many px lower per depth step. */
const LAYER_OFFSET_STEP = 12;
/** Drag distance (px) mapped to the maximum tilt of the active card. */
const TILT_RANGE = 200;
const MAX_TILT_DEG = 12;
const EXIT_DURATION_S = 0.2;

const SPRING: Transition = { type: "spring", stiffness: 300, damping: 30 };
const INSTANT: Transition = { duration: 0 };

interface CardStackLayerProps<T> {
  item: T;
  /** 0 is the active (top, draggable) card; higher values sit further back. */
  depth: number;
  visibleCount: number;
  renderCard: (item: T) => ReactNode;
  onCommit: (action: CommittedSwipe, item: T) => void;
}

function CardStackLayer<T>({
  item,
  depth,
  visibleCount,
  renderCard,
  onCommit,
}: CardStackLayerProps<T>) {
  const prefersReduced = useReducedMotion();
  const x = useMotionValue(0);
  const rotate = useTransform(
    x,
    [-TILT_RANGE, 0, TILT_RANGE],
    [-MAX_TILT_DEG, 0, MAX_TILT_DEG]
  );
  const isActive = depth === 0;
  const isExiting = useRef(false);
  const transition = prefersReduced ? INSTANT : SPRING;

  const handleDragEnd = async (_event: unknown, info: PanInfo) => {
    if (isExiting.current) return;

    const { offset, velocity } = info;
    const direction = Math.sign(offset.x || velocity.x);
    const committed =
      Math.abs(offset.x) >= SWIPE_THRESHOLD ||
      Math.abs(velocity.x) >= VELOCITY_THRESHOLD;

    if (!committed || direction === 0) {
      animate(x, 0, transition);
      return;
    }

    // Rightward swipe trades, leftward passes (see lib/signalGestures).
    isExiting.current = true;
    const action: CommittedSwipe = direction > 0 ? "trade" : "pass";
    await animate(x, direction * window.innerWidth, {
      duration: prefersReduced ? 0 : EXIT_DURATION_S,
    });
    // The parent is expected to remove the item; the next card then slides up.
    onCommit(action, item);
  };

  return (
    <motion.div
      initial={false}
      animate={{
        scale: 1 - depth * LAYER_SCALE_STEP,
        y: depth * LAYER_OFFSET_STEP,
      }}
      transition={transition}
      style={{
        x: isActive ? x : 0,
        rotate: isActive ? rotate : 0,
        zIndex: visibleCount - depth,
      }}
      drag={isActive ? "x" : false}
      dragConstraints={{ left: 0, right: 0 }}
      dragElastic={0.5}
      onDragEnd={handleDragEnd}
      aria-hidden={isActive ? undefined : true}
      className={cn(
        "col-start-1 row-start-1 touch-pan-y",
        !isActive && "pointer-events-none"
      )}
    >
      {renderCard(item)}
    </motion.div>
  );
}

export interface CardStackProps<T> {
  /** Cards in queue order; the first item is the active card. */
  items: T[];
  /** Stable unique key for an item, so the next card keeps its identity as it moves up. */
  getKey: (item: T) => string;
  renderCard: (item: T) => ReactNode;
  /**
   * Called after a committed swipe completes its exit animation.
   * `trade` = swiped right, `pass` = swiped left. The caller must remove the
   * item from `items`, which is what loads the next card.
   */
  onSwipe: (action: CommittedSwipe, item: T) => void;
  /** How many cards are rendered in the stack at once (2–3 for depth). */
  visibleCount?: number;
  /** Shown instead of the stack when `items` is empty. */
  emptyState?: ReactNode;
  className?: string;
}

export function CardStack<T>({
  items,
  getKey,
  renderCard,
  onSwipe,
  visibleCount = DEFAULT_VISIBLE_COUNT,
  emptyState,
  className,
}: CardStackProps<T>) {
  if (items.length === 0) {
    return (
      <>
        {emptyState ?? (
          <EmptyState
            title="No more cards"
            description="You're all caught up. New cards will appear here."
          />
        )}
      </>
    );
  }

  const visible = items.slice(0, visibleCount);

  return (
    <div
      role="region"
      aria-label="Card stack"
      className={cn("grid grid-cols-1 grid-rows-1", className)}
    >
      {visible.map((item, depth) => (
        <CardStackLayer
          key={getKey(item)}
          item={item}
          depth={depth}
          visibleCount={visibleCount}
          renderCard={renderCard}
          onCommit={onSwipe}
        />
      ))}
    </div>
  );
}
