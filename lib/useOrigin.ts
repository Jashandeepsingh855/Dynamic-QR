"use client";

import { useSyncExternalStore } from "react";
import { resolveCanonicalOrigin } from "./cards";

const noopSubscribe = () => () => {};

/** Returns the canonical site origin on the client without SSR hydration mismatch. */
export function useOrigin(): string {
  return useSyncExternalStore(
    noopSubscribe,
    () => resolveCanonicalOrigin(window.location.origin),
    () => resolveCanonicalOrigin()
  );
}
