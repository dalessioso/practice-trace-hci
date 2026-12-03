// Carry app destinations through sign-in and email confirmation, including band invites.
export function authDestination(raw: string | null, fallback = '/bands') {
  if (!raw || !raw.startsWith('/')) return fallback;
  try {
    const url = new URL(raw, window.location.origin);
    if (url.origin === window.location.origin && /^\/(bands|join|practice|rehearsal|songs|profile)(\/|$)/.test(url.pathname)) {
      return url.pathname + url.search;
    }
  } catch { /* Invalid destinations use the normal onboarding route. */ }
  return fallback;
}

export function confirmationPath(next: string) {
  return '/confirm-email?next=' + encodeURIComponent(authDestination(next));
}
