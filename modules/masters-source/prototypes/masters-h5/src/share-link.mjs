const privateRoutePattern = /^(history|following|favorites|library|account|progress)(:|$)/;

function publicRoute(route) {
  return typeof route === 'string' && route.length > 0 && !privateRoutePattern.test(route);
}

/** @param {ReadonlyArray<{ id: string, hidden?: boolean }>} videos */
export function videoShareRoutes(videos) {
  return videos.filter(video => video.hidden !== true).map(video => `video:${video.id}`);
}

export function contentUrl(base, route) {
  const url = new URL(base);
  url.search = '';
  url.hash = '';
  url.searchParams.set('content', publicRoute(route) ? route : 'home');
  return url.toString();
}
export function syncContentUrl(history, location, route) {
  const next = contentUrl(location.href, route);
  if (next !== location.href) history.replaceState(history.state, '', next);
}
export function routeFromUrl(raw, allowedRoutes, canonicalRoutes = {}) {
  try {
    const route = new URL(raw).searchParams.get('content');
    const resolved = publicRoute(route) ? (Object.hasOwn(canonicalRoutes, route) ? canonicalRoutes[route] : route) : null;
    return resolved && publicRoute(resolved) && allowedRoutes.includes(resolved) ? resolved : 'home';
  } catch { return 'home'; }
}
export const downloadUrl = 'https://www.buddhachat.online/download';
export const appHomeUrl = 'buddhachat://l/home';

// Only the canonical Stage site should invoke the separately installed Stage app.
export function appUrlForPage(appUrl, pageUrl) {
  try {
    if (new URL(pageUrl).origin !== 'https://staging.buddhachat.online') return appUrl;
    const target = new URL(appUrl);
    if (target.protocol !== 'buddhachat:') return appUrl;
    target.protocol = 'buddhachat-staging:';
    return target.toString();
  } catch { return appUrl; }
}
