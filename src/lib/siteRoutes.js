// Every address that may reach the catch-all entry (api/page-entry.js) and still be a real page.
// Anything else answers 404, so a new page rendered by src/App.jsx must be added here as well.
// Static files, /videos, /sutra, /music and the pages with their own rewrite never get this far.
const PAGES = new Set([
  '/',
  '/index.html',
  '/me',
  '/login',
  '/auth/login',
  '/zentube',
  '/download',
  '/download/en',
  '/download/yuanhui',
  '/guide/yuanhui',
  '/guide/app-faq',
  '/app/onboarding/v1',
  '/join',
  '/lamp',
])

// Codes are checked by the App, not here: a wrong code keeps the page that explains it.
const PAGES_WITH_CODE = ['/join/', '/lamp/']

// vercel.json redirects these only without a trailing slash; with one they fall through to the catch-all.
const REDIRECT_ONLY = /^\/(?:privacy|terms|support|account-deletion|child-safety|search|yuanhui|master\/[a-z0-9-]+)$/

const ENTRY_PAGES = new Set(['home', 'download', 'download-en', 'guide-yuanhui'])

const normalize = (value) => `/${value.trim().replace(/^\/+|\/+$/g, '')}`

const isPage = (pathname) =>
  PAGES.has(pathname) || PAGES_WITH_CODE.some((prefix) => pathname.startsWith(prefix))

/** `url` is what the entry function receives: the public address, or the rewritten `?page=` / `?path=`. */
export function resolveSiteRoute(url) {
  if (ENTRY_PAGES.has(url.searchParams.get('page'))) return { found: true }
  // A visitor's own ?path= can sit next to the rewritten one, and must not turn a real page into a 404.
  const rewritten = url.searchParams.getAll('path')
  const paths = (rewritten.length ? rewritten : [url.pathname]).map(normalize)
  if (paths.some(isPage)) return { found: true }
  if (paths.length === 1 && REDIRECT_ONLY.test(paths[0])) return { found: false, redirect: paths[0] }
  return { found: false }
}
