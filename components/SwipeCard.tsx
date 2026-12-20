"use client";

import { useRef } from "react";
import {
  animate,
  motion,
  useMotionValue,
  useTransform,
  type PanInfo,
} from "framer-motion";
import { ThumbsDown, ThumbsUp } from "lucide-react";
import { cn } from "@/lib/utils";
import { SWIPE_THRESHOLD, VELOCITY_THRESHOLD } from "@/lib/signalGestures";

/** Horizontal distance (px) the card travels off-screen when a swipe commits. */
const EXIT_DISTANCE = 600;

interface SwipeCardProps {
  children: React.ReactNode;
  /** Fired after a rightward swipe completes its exit animation. */
  onLike: () => void;
  /** Fired after a leftward swipe completes its exit animation. */
  onDislike: () => void;
  /** Disables dragging (e.g. while a trade is submitting). */
  disabled?: boolean;
  className?: string;
}

/**
 * Draggable card that resolves to a like (right) or dislike (left) when
 * released past the swipe threshold or flicked fast enough. Shows a like /
 * dislike overlay that fades in with drag distance.
 *
 * The card animates off-screen before the callback fires, so the parent should
 * unmount or re-key it when rendering the next card.
 */
export function SwipeCard({
  children,
  onLike,
  onDislike,
  disabled = false,
  className,
}: SwipeCardProps) {
  const x = useMotionValue(0);
  const rotate = useTransform(
    x,
    [-SWIPE_THRESHOLD, 0, SWIPE_THRESHOLD],
    [-12, 0, 12]
  );
  const likeOpacity = useTransform(x, [0, SWIPE_THRESHOLD], [0, 1]);
  const dislikeOpacity = useTransform(x, [-SWIPE_THRESHOLD, 0], [1, 0]);
  // Guards against a second commit while the exit animation is still running.
  const exitingRef = useRef(false);

  const handleDragEnd = (
    _event: MouseEvent | TouchEvent | PointerEvent,
    info: PanInfo
  ) => {
    if (exitingRef.current) return;

    const { offset, velocity } = info;
    const committed =
      Math.abs(offset.x) >= SWIPE_THRESHOLD ||
      Math.abs(velocity.x) >= VELOCITY_THRESHOLD;

    if (!committed) {
      animate(x, 0, { type: "spring", stiffness: 500, damping: 40 });
      return;
    }

    const direction = Math.sign(offset.x || velocity.x);
    exitingRef.current = true;
    animate(x, direction * EXIT_DISTANCE, {
      duration: 0.25,
      ease: "easeOut",
      onComplete: () => {
        if (direction > 0) onLike();
        else onDislike();
      },
    });
  };

  return (
    <motion.div
      className={cn("relative touch-pan-y select-none", className)}
      style={{ x, rotate }}
      drag={disabled ? false : "x"}
      dragConstraints={{ left: 0, right: 0 }}
      dragElastic={0.7}
      onDragEnd={handleDragEnd}
    >
      {children}

      <motion.div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 flex items-start justify-start rounded-3xl border-2 border-success bg-success/10 p-6"
        style={{ opacity: likeOpacity }}
      >
        <span className="flex items-center gap-2 rounded-lg border-2 border-success px-3 py-1 text-lg font-bold uppercase tracking-wider text-success">
          <ThumbsUp className="h-5 w-5" />
          Like
        </span>
      </motion.div>

      <motion.div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 flex items-start justify-end rounded-3xl border-2 border-danger bg-danger/10 p-6"
        style={{ opacity: dislikeOpacity }}
      >
        <span className="flex items-center gap-2 rounded-lg border-2 border-danger px-3 py-1 text-lg font-bold uppercase tracking-wider text-danger">
          <ThumbsDown className="h-5 w-5" />
          Dislike
        </span>
      </motion.div>
    </motion.div>
  );
}
