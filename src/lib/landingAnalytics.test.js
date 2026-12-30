import * as fc from 'fast-check'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { STORE_LINKS } from '../../scripts/aso-store-config.mjs'
import { startLandingAnalytics, storeFromHref } from './landingAnalytics.js'

const stores = [
  [STORE_LINKS.buddhachat.appStore, 'app_download_ios', 'app'],
  ...Object.values(STORE_LINKS.buddhachat.cpp).map((href) => [href, 'app_download_ios', 'app']),
  [STORE_LINKS.buddhachat.googlePlay, 'app_download_google', 'app'],
  [STORE_LINKS.mindAtRest.appStore, 'app_download_ios', 'mind-at-rest'],
  [STORE_LINKS.mindAtRest.googlePlay, 'app_download_google', 'mind-at-rest'],
  [STORE_LINKS.pocketSutras.appStore, 'app_download_ios', 'pocket-sutras'],
  [STORE_LINKS.pocketSutras.googlePlay, 'app_download_google', 'pocket-sutras'],
]

describe('storeFromHref', () => {
  it.each(stores)('%s', (href, placement, app) => {
    expect(storeFromHref(href)).toEqual({ placement, app })
  })

  it('names BuddhaChat only for its own store ids, whatever is added to the address', () => {
    fc.assert(
      fc.property(fc.constantFrom(...stores), fc.stringMatching(/^[a-z0-9]{1,20}$/), ([href, placement, app], extra) => {
        const url = new URL(href)
        url.searchParams.set('referrer', extra)
        expect(storeFromHref(url.href)).toEqual({ placement, app })
        expect(storeFromHref(`https://apps.apple.com/app/x${extra}/id1${extra.length}`).app).toBe('other')
        expect(storeFromHref(`https://${extra}.example/app/id6762049050`)).toBeNull()
      }),
    )
  })

  it('never throws on arbitrary addresses', () => {
    fc.assert(fc.property(fc.oneof(fc.string(), fc.webUrl(), fc.constant(undefined)), (href) => {
      expect(storeFromHref(href)).toBeNull()
    }))
  })
})

describe('landing page clicks', () => {
  const sent = () => global.fetch.mock.calls.map(([, init]) => JSON.parse(init.body))
  const originalFetch = global.fetch
  let listeners

  beforeEach(() => {
    global.fetch = vi.fn(async () => ({ ok: true }))
    window.sessionStorage.clear()
    window.history.replaceState({}, '', '/dharma/xinjing/')
    document.body.innerHTML = `
      <a id="ios" href="${STORE_LINKS.buddhachat.cpp.sutras}" target="_blank"><b>App Store</b></a>
      <a id="page" href="/download">Download</a><p id="text">text</p>`
    listeners = vi.spyOn(document, 'addEventListener')
    document.body.addEventListener('click', (event) => event.preventDefault())
    startLandingAnalytics()
  })

  afterEach(() => {
    for (const [type, listener, options] of listeners.mock.calls) document.removeEventListener(type, listener, options)
    listeners.mockRestore()
    global.fetch = originalFetch
  })

  it('counts the visit once and a store button once, and leaves other links to their own page', () => {
    document.querySelector('#ios b').click()
    document.querySelector('#page').click()
    document.querySelector('#text').click()

    expect(sent().map(({ eventName, path, metadata }) => ({ eventName, path, metadata }))).toEqual([
      { eventName: 'page_view', path: '/dharma/xinjing/', metadata: { scene: 'seo_landing' } },
      { eventName: 'cta_click', path: '/dharma/xinjing/', metadata: { placement: 'app_download_ios', targetProduct: 'app' } },
    ])
    expect(new Set(sent().map((event) => event.sessionId)).size).toBe(1)
  })

  it('counts a middle click but not the right-button menu', () => {
    const press = (button) => document.querySelector('#ios').dispatchEvent(new MouseEvent('auxclick', { bubbles: true, button }))
    press(2)
    expect(sent()).toHaveLength(1)
    press(1)
    expect(sent()).toHaveLength(2)
  })
})
