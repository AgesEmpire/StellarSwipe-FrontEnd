"use client";

import * as React from "react";

const COLORS = ["#22c55e", "#3b82f6", "#f59e0b", "#ec4899", "#a855f7", "#14b8a6"];
const PIECE_COUNT = 24;

/**
 * SwapConfetti — lightweight, dependency-free confetti burst shown briefly
 * after a successful swap (#1207). Pure CSS keyframe animation; pieces are
 * generated with deterministic-ish randomness and unmount themselves.
 */
export function SwapConfetti({ active }: { active: boolean }) {
  const pieces = React.useMemo(() => {
    if (!active) return [];
    return Array.from({ length: PIECE_COUNT }, (_, i) => ({
      id: i,
      left: Math.random() * 100,
      delay: Math.random() * 0.15,
      duration: 0.9 + Math.random() * 0.6,
      rotation: Math.random() * 360,
      color: COLORS[i % COLORS.length],
      drift: (Math.random() - 0.5) * 80,
    }));
  }, [active]);

  if (!active) return null;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-[60] overflow-hidden"
    >
      {pieces.map((p) => (
        <span
          key={p.id}
          className="confetti-piece absolute top-0 h-2 w-1.5 rounded-sm"
          style={{
            left: `${p.left}%`,
            backgroundColor: p.color,
            animationDelay: `${p.delay}s`,
            animationDuration: `${p.duration}s`,
            // @ts-expect-error -- custom property used by the keyframes below
            "--drift": `${p.drift}px`,
            "--rot": `${p.rotation}deg`,
          }}
        />
      ))}
      <style jsx>{`
        .confetti-piece {
          opacity: 0;
          transform: translate3d(0, -10px, 0) rotate(0deg);
          animation-name: confetti-fall;
          animation-timing-function: ease-out;
          animation-fill-mode: forwards;
        }
        @keyframes confetti-fall {
          0% {
            opacity: 1;
            transform: translate3d(0, -10px, 0) rotate(0deg);
          }
          100% {
            opacity: 0;
            transform: translate3d(var(--drift), 160px, 0) rotate(var(--rot));
          }
        }
      `}</style>
    </div>
  );
}
