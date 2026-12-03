'use client';

import { useSyncExternalStore } from 'react';

let appHydrated = false;
const emptySubscribe = () => () => {};

export function useIsClient(): boolean {
  return useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );
}

export function isAppHydrated(): boolean {
  return typeof window !== 'undefined' && appHydrated;
}

export function markAppHydrated(): void {
  appHydrated = true;
}
