"use client";

import { useCallback, useEffect, useRef } from "react";
import { driver } from "driver.js";
import "driver.js/dist/driver.css";
import "./product-tour.css";
import type { DriveStep, TourId } from "@/lib/tours/types";
import { markTourComplete } from "@/app/(app)/actions";

const TOUR_CONFIG = {
  // driver.js only commits its internal "settled" highlight state (which
  // gates whether onDestroyed fires at all) after its ~400ms highlight
  // animation completes. Closing before that window elapses — trivially
  // possible for an impatient user or an automated test — silently drops
  // the onDestroyed callback with no error. Disabling the animation commits
  // that state on the next frame instead, removing the race entirely.
  animate: false,
  showProgress: true,
  allowClose: true,
  overlayOpacity: 0.7,
  stagePadding: 6,
  stageRadius: 8,
  popoverClass: "ninjademy-tour-popover",
  // Defensive: a step's target should always exist given how callers branch
  // steps on dashboard state (see lib/tours/), but skip rather than error if
  // one is ever missing (e.g. a class deleted mid-tour).
  skipMissingElement: true,
  nextBtnText: "Next",
  prevBtnText: "Back",
  doneBtnText: "Done",
} as const;

interface ProductTourProps {
  tourId: TourId;
  steps: DriveStep[];
  autoStart: boolean;
}

// Renders the "Take a tour" replay control and (when autoStart is true and
// this is the user's first visit) launches the tour once on mount. Both
// paths share one driver() construction so there's a single config per tour
// regardless of how it was triggered.
export function ProductTour({ tourId, steps, autoStart }: ProductTourProps) {
  const hasAutoStartedRef = useRef(false);

  const start = useCallback(() => {
    if (steps.length === 0) return;
    driver({
      ...TOUR_CONFIG,
      steps,
      onDestroyed: () => {
        markTourComplete(tourId).catch((err) => {
          console.error("[product-tour] failed to record completion", err);
        });
      },
    }).drive();
  }, [steps, tourId]);

  useEffect(() => {
    if (!autoStart || hasAutoStartedRef.current) return;
    hasAutoStartedRef.current = true;
    start();
  }, [autoStart, start]);

  return (
    <button
      type="button"
      onClick={start}
      data-tour-id={tourId}
      className="text-xs text-brand-400 hover:text-brand-300 transition-colors w-fit rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
    >
      ↻ Take a tour
    </button>
  );
}
