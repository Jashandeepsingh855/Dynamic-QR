"use client";

import { useSyncExternalStore } from "react";

const noopSubscribe = () => () => {};

/** Returns window.location.origin on the client without SSR hydration mismatch. */
export function useOrigin(): string {
  return useSyncExternalStore(
    noopSubscribe,
    () => window.location.origin,
    () => "https://tapreview.app"
  );
}
