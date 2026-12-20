"use client";

import { useEffect, useState } from "react";
import { useOnboardingStore, useOnboardingHydrated } from "@/store/useOnboardingStore";
import { Button } from "@/components/ui/button";
import { X } from "lucide-react";

interface TourStep {
  /** CSS selector of the element to highlight, e.g. `[data-tour="swipe-feed"]`. */
  target: string;
  title: string;
  body: string;
}

/**
 * Element-anchored first-time tour (#1203), distinct from the full-screen
 * `OnboardingFlow` modal walkthrough: this highlights real UI elements (by
 * `data-tour` attribute) with a small callout, one at a time, so a first-time
 * user learns the actual controls rather than a static explainer.
 *
 * Add `data-tour="<id>"` to any element you want a step to anchor to.
 */
const TOUR_STEPS: TourStep[] = [
  {
    target: '[data-tour="swipe-feed"]',
    title: "Your signal feed",
    body: "New trade signals appear here. Swipe or use the arrow keys to act on one.",
  },
  {
    target: '[data-tour="swap-button"]',
    title: "Swap tokens",
    body: "Open the swap card any time to trade directly, with a live fee estimate before you confirm.",
  },
  {
    target: '[data-tour="activity-feed"]',
    title: "Track your activity",
    body: "Every trade lands here. Filter, tag, and export your history as JSON or CSV.",
  },
];

interface Placement {
  top: number;
  left: number;
}

function usePlacement(selector: string): Placement | null {
  const [placement, setPlacement] = useState<Placement | null>(null);

  useEffect(() => {
    function measure() {
      const el = document.querySelector(selector);
      if (!el) {
        setPlacement(null);
        return;
      }
      const rect = el.getBoundingClientRect();
      setPlacement({
        top: rect.bottom + window.scrollY + 8,
        left: Math.max(16, rect.left + window.scrollX),
      });
    }
    measure();
    window.addEventListener("resize", measure);
    window.addEventListener("scroll", measure, true);
    return () => {
      window.removeEventListener("resize", measure);
      window.removeEventListener("scroll", measure, true);
    };
  }, [selector]);

  return placement;
}

export function OnboardingTour() {
  const isHydrated = useOnboardingHydrated();
  const {
    tourCompleted,
    tourStep,
    setTourStep,
    setTourCompleted,
    completed: modalCompleted,
    dismissed: modalDismissed,
  } = useOnboardingStore();

  // Wait for the modal walkthrough to finish or be dismissed first, so the
  // two don't fight for screen space on first load.
  const modalFinished = modalCompleted || modalDismissed;

  const step = TOUR_STEPS[Math.min(tourStep, TOUR_STEPS.length - 1)];
  const placement = usePlacement(step?.target ?? "");

  if (!isHydrated || tourCompleted || !modalFinished) return null;
  // If the target element isn't on the page (e.g. different route), skip
  // rendering rather than showing a callout pointing at nothing.
  if (!placement) return null;

  const isLast = tourStep === TOUR_STEPS.length - 1;

  function handleNext() {
    if (isLast) {
      setTourCompleted();
    } else {
      setTourStep(tourStep + 1);
    }
  }

  return (
    <div
      role="dialog"
      aria-label={`Product tour, step ${tourStep + 1} of ${TOUR_STEPS.length}`}
      className="fixed z-[70] w-72 max-w-[calc(100vw-2rem)] rounded-xl border border-primary/40 bg-background p-4 shadow-xl"
      style={{ top: placement.top, left: placement.left }}
    >
      <button
        type="button"
        onClick={setTourCompleted}
        aria-label="Skip tour"
        className="absolute right-2 top-2 rounded-full p-1 text-muted-foreground hover:bg-muted"
      >
        <X className="h-3.5 w-3.5" />
      </button>
      <p className="text-xs font-semibold uppercase tracking-widest text-primary">
        Tip {tourStep + 1} of {TOUR_STEPS.length}
      </p>
      <h3 className="mt-1 text-sm font-semibold text-foreground">{step.title}</h3>
      <p className="mt-1 text-xs text-muted-foreground leading-relaxed">{step.body}</p>
      <div className="mt-3 flex items-center justify-between">
        <button
          type="button"
          onClick={setTourCompleted}
          className="text-xs text-muted-foreground hover:underline"
        >
          Skip
        </button>
        <Button size="sm" onClick={handleNext} className="h-7 px-3 text-xs">
          {isLast ? "Done" : "Next"}
        </Button>
      </div>
    </div>
  );
}
