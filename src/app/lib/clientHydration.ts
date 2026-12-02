let appHydrated = false;

export function isAppHydrated(): boolean {
  return typeof window !== 'undefined' && appHydrated;
}

export function markAppHydrated(): void {
  appHydrated = true;
}
