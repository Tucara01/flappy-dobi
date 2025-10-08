/**
 * Safe device detection functions that work with SSR
 * These functions return false during SSR to prevent hydration mismatches
 */

function isAndroid(): boolean {
  if (typeof window === 'undefined') return false;
  return /android/i.test(navigator.userAgent);
}

function isSmallIOS(): boolean {
  if (typeof window === 'undefined') return false;
  return /iPhone|iPod/.test(navigator.userAgent);
}

function isLargeIOS(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    /iPad/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  );
}

function isIOS(): boolean {
  return isSmallIOS() || isLargeIOS();
}

export function isMobile(): boolean {
  if (typeof window === 'undefined') return false;
  return isAndroid() || isIOS();
}
