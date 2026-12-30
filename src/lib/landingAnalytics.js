// Runs on the prerendered /dharma, /apps and /guides pages, which do not load the React app.
// Served as is next to analytics.js, so it may only import that file.
import { trackCtaClick, trackPageView } from './analytics.js'

const APPS = {
  id6762049050: 'app',
  'com.chriskevin.buddhachat': 'app',
  id6843915535: 'mind-at-rest',
  'online.buddhachat.xixin': 'mind-at-rest',
  id6843914861: 'pocket-sutras',
  'online.buddhachat.classics': 'pocket-sutras',
}

/** Same placement names as the buttons on /download, so one query counts both. */
export function storeFromHref(href) {
  let url
  try {
    url = new URL(href)
  } catch {
    return null
  }

  if (url.hostname === 'apps.apple.com') {
    const id = url.pathname.match(/\/(id\d+)\/?$/)?.[1]
    return { placement: 'app_download_ios', app: APPS[id] ?? 'other' }
  }
  if (url.hostname === 'play.google.com' && url.pathname === '/store/apps/details') {
    return { placement: 'app_download_google', app: APPS[url.searchParams.get('id')] ?? 'other' }
  }
  return null
}

export function startLandingAnalytics() {
  trackPageView({ scene: 'seo_landing' })

  const onClick = (event) => {
    // auxclick also fires for the right button, which opens a menu and not the store.
    if (event.type === 'auxclick' && event.button !== 1) return
    const store = storeFromHref(event.target.closest?.('a[href]')?.href)
    if (store) trackCtaClick(store.placement, store.app)
  }
  document.addEventListener('click', onClick, true)
  document.addEventListener('auxclick', onClick, true)
}
