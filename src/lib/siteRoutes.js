import { SHARE_ID_PATTERNS } from './sharePage.js'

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

// vercel.json answers these itself, but only in this exact form: with a trailing slash or capitals
// they fall through to the catch-all, which sends the visitor to the form that works.
const EXACT_ONLY = /^\/(?:privacy|terms|support|account-deletion|child-safety|search|yuanhui|master\/[a-z0-9-]+|downloads?\/android\/latest\.apk|downloads\/android\/latest\.json)$/

// Static pages whose whole address is lower case.
const STATIC_PAGES = /^\/(?:masters(?:\/p\/[^/]+)?|(?:dharma|apps)(?:\/.+)?|guides\/.+)$/

// Only the first part is ours to lower: what follows is a code, or belongs to another site.
const KEEP_THE_REST = /^\/(join|lamp|videos|sutra|music|video|user|topics|embed)(\/.*)?$/i
// Other rules answer these without a trailing slash, so here they always need a redirect.
const OTHER_SITE = /^\/(?:videos|sutra|music|video|user|topics|embed)(?:\/|$)/
const SHARE = /^\/s\/([a-z]+)(\/.+)$/i

const ENTRY_PAGES = new Set(['home', 'download', 'download-en', 'guide-yuanhui'])

const normalize = (value) => `/${value.trim().replace(/^\/+|\/+$/g, '')}`

const isPage = (pathname) =>
  PAGES.has(pathname) || PAGES_WITH_CODE.some((prefix) => pathname.startsWith(prefix))

/** The address in the case that is registered, or null when it is not one of ours in any case. */
function registeredForm(pathname) {
  const lower = pathname.toLowerCase()
  if (PAGES.has(lower) || EXACT_ONLY.test(lower) || STATIC_PAGES.test(lower)) return lower
  const [, section, rest = ''] = KEEP_THE_REST.exec(pathname) ?? []
  if (section) return `/${section.toLowerCase()}${rest}`
  const [, type, id] = SHARE.exec(pathname) ?? []
  if (type && Object.hasOwn(SHARE_ID_PATTERNS, type.toLowerCase())) return `/s/${type.toLowerCase()}${id}`
  return null
}

/**
 * vercel.json marks its catch-all rules with `via=any`. Only the pages with a rule of their own bring
 * a `page=`, so next to that mark it was typed by the visitor and must not choose the page.
 */
export function dropVisitorPage(url) {
  if (url.searchParams.getAll('via').includes('any') && url.searchParams.has('path')) url.searchParams.delete('page')
  return url
}

/** `url` is what the entry function receives: the public address, or the rewritten `?page=` / `?path=`. */
export function resolveSiteRoute(url) {
  if (ENTRY_PAGES.has(url.searchParams.get('page'))) return { found: true }
  // A visitor's own ?path= can sit next to the rewritten one, and must not turn a real page into a 404.
  const rewritten = url.searchParams.getAll('path')
  const paths = (rewritten.length ? rewritten : [url.pathname]).map(normalize)
  if (paths.some(isPage)) return { found: true }
  if (paths.length > 1) return { found: false }
  // A static page that is missing arrives under its file name.
  const shown = paths[0].replace(/^\/_masters(?=\/)/, '/masters').replace(/\/index\.html$/, '')
  const target = registeredForm(shown)
  // No loop: the address changes, or it is one that only reaches this page with a trailing slash.
  if (target && (target !== shown || EXACT_ONLY.test(target) || OTHER_SITE.test(target))) {
    return { found: false, redirect: target.split('/').map(encodeURIComponent).join('/') }
  }
  return { found: false }
}
