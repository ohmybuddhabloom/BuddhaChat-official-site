import * as fc from 'fast-check'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import {
  targetProductFromHref,
  trackCtaClick,
  trackNavClick,
  trackPageView,
} from './analytics.js'

describe('official analytics client', () => {
  const originalFetch = global.fetch

  beforeEach(() => {
    window.history.replaceState({}, '', '/?ch=WeChat Group 01&email=secret@example.com')
    global.fetch = vi.fn(async () => ({
      ok: true,
      json: async () => ({ ok: true }),
    }))
  })

  afterEach(() => {
    global.fetch = originalFetch
  })

  it('posts page views with visitor and session ids but no user or input fields', () => {
    trackPageView()

    const body = JSON.parse(global.fetch.mock.calls[0][1].body)
    expect(global.fetch).toHaveBeenCalledWith(
      '/api/analytics',
      expect.objectContaining({
        method: 'POST',
        keepalive: true,
      }),
    )
    expect(body).toEqual(
      expect.objectContaining({
        eventName: 'page_view',
        channelCode: 'wechat-group-01',
        path: '/',
      }),
    )
    expect(body.visitorId).toMatch(/^visitor_/)
    expect(body.sessionId).toMatch(/^session_/)
    expect(body.userId).toBeUndefined()
    expect(body.metadata).toEqual({})
  })

  it('tracks navigation and CTA metadata without blocking callers', () => {
    trackNavClick('/videos')
    trackCtaClick('app_download_request', 'app')

    expect(JSON.parse(global.fetch.mock.calls[0][1].body).metadata).toEqual({
      placement: 'primary_nav',
      targetProduct: 'videos',
    })
    expect(JSON.parse(global.fetch.mock.calls[1][1].body).metadata).toEqual({
      placement: 'app_download_request',
      targetProduct: 'app',
    })
  })

  it('carries the visit ids of the scripture and video sites on the same domain', () => {
    window.sessionStorage.setItem('koodo-scripture-reader:analytics-session-id:v1', 'session_sutra')
    window.sessionStorage.setItem('zentube:buddhabloom-analytics-session-id:v1', 'session_video')
    trackCtaClick('app_download_ios', 'app')
    window.sessionStorage.clear()

    expect(JSON.parse(global.fetch.mock.calls[0][1].body).metadata).toEqual({
      placement: 'app_download_ios',
      targetProduct: 'app',
      sutraSession: 'session_sutra',
      videoSession: 'session_video',
    })
  })

  it.each([
    ['https://www.google.com/search?q=secret', 'https://www.google.com/search'],
    ['android-app://com.google.android.googlequicksearchbox/', 'android-app://com.google.android.googlequicksearchbox'],
    ['', null],
  ])('keeps where the visit came from without the search words: %s', (referrer, expected) => {
    const spy = vi.spyOn(document, 'referrer', 'get').mockReturnValue(referrer)
    trackPageView()
    spy.mockRestore()

    expect(JSON.parse(global.fetch.mock.calls[0][1].body).referrer).toBe(expected)
  })

  it('never sends search words, and passes linked visit ids through unchanged', () => {
    const id = fc.option(fc.string({ minLength: 1 }), { nil: undefined })
    const source = fc.oneof(fc.webUrl({ withQueryParameters: true, withFragments: true }), fc.string())
    fc.assert(fc.property(source, id, id, (referrer, sutra, video) => {
      global.fetch.mockClear()
      window.sessionStorage.clear()
      if (sutra) window.sessionStorage.setItem('koodo-scripture-reader:analytics-session-id:v1', sutra)
      if (video) window.sessionStorage.setItem('zentube:buddhabloom-analytics-session-id:v1', video)
      const spy = vi.spyOn(document, 'referrer', 'get').mockReturnValue(referrer)
      trackPageView()
      spy.mockRestore()

      const body = JSON.parse(global.fetch.mock.calls[0][1].body)
      expect(body.referrer ?? '').not.toMatch(/[?#]/)
      expect(body.metadata).toEqual({ ...(sutra && { sutraSession: sutra }), ...(video && { videoSession: video }) })
    }))
    window.sessionStorage.clear()
  })

  it('infers official for home links', () => {
    expect(targetProductFromHref('/')).toBe('official')
  })
})
