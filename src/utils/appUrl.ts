/**
 * Returns the full base URL of the running ACC portal, preserving subdirectory
 * deployments such as GitHub Pages project sites (e.g. https://accindia.github.io/game).
 */
export function getAppBaseUrl(fallback = 'https://achieversclub.in'): string {
  if (typeof window === 'undefined') return fallback;
  const { origin, pathname } = window.location;
  const cleanPath = (pathname || '')
    .replace(/\/index\.html$/i, '')
    .replace(/\/+$/, '');
  return `${origin}${cleanPath}`;
}
