"use client";
import { useEffect } from "react";

/** Keeps the screen awake while the show view is open, if the browser supports it. */
export function WakeLock() {
  useEffect(() => {
    let lock: { release: () => Promise<void> } | null = null;
    (async () => {
      try {
        const nav = navigator as Navigator & {
          wakeLock?: { request: (t: "screen") => Promise<{ release: () => Promise<void> }> };
        };
        lock = (await nav.wakeLock?.request("screen")) ?? null;
      } catch {
        // Not supported or denied: ignore.
      }
    })();
    return () => {
      void lock?.release().catch(() => {});
    };
  }, []);
  return null;
}
