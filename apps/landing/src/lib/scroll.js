import { useEffect } from "react";

export const prefersReducedMotion = window.matchMedia(
  "(prefers-reduced-motion: reduce)",
).matches;

export const finePointer = window.matchMedia(
  "(hover: hover) and (pointer: fine)",
).matches;

export function scrollToTop({ smooth = false } = {}) {
  window.scrollTo({ top: 0, behavior: smooth && !prefersReducedMotion ? "smooth" : "instant" });
}

let lockCount = 0;

/** Khoá cuộn trang khi mở modal / sheet / lightbox (class is-locked trên <html>). */
export function useScrollLock(active) {
  useEffect(() => {
    if (!active) return undefined;
    lockCount += 1;
    document.documentElement.classList.add("is-locked");
    return () => {
      lockCount -= 1;
      if (lockCount > 0) return;
      document.documentElement.classList.remove("is-locked");
    };
  }, [active]);
}
