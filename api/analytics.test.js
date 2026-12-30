import * as fc from 'fast-check'
import { EventEmitter } from 'node:events'

import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('./_lib/supabase.js', () => ({
  insertAnalyticsEvent: vi.fn(),
  SupabaseRequestError: class SupabaseRequestError extends Error {
    constructor(message, statusCode, details) {
      super(message)
      this.statusCode = statusCode
      this.details = details
    }
  },
}))

import handler from './analytics.js'
import { insertAnalyticsEvent } from './_lib/supabase.js'

function createRequest({ method = 'POST', body = {} } = {}) {
  const req = new EventEmitter()
  req.method = method
  req.headers = {}
  req.body = body
  return req
}

function createResponse() {
  return {
    statusCode: 200,
    headers: {},
    body: '',
    setHeader(name, value) {
      this.headers[name] = value
    },
    end(payload) {
      this.body = payload
    },
  }
}

function readJson(res) {
  return JSON.parse(res.body)
}

describe('api/analytics', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    insertAnalyticsEvent.mockResolvedValue(undefined)
  })

  it('cleans official events and never trusts client user ids', async () => {
    const req = createRequest({
      body: {
        eventName: 'CTA Click!',
        visitorId: 'visitor 123',
        sessionId: 'session 456',
        userId: 'user-from-client',
        channelCode: 'WeChat Group 01',
        path: '/?story=a-life-in-thangka&email=secret@example.com&ch=bad',
        referrer: 'https://example.com/path?token=secret',
        userAgent: 'Vitest Browser',
        metadata: {
          placement: 'app_download_request',
          targetProduct: 'app',
          queryLength: 12.8,
          email: 'secret@example.com',
        },
      },
    })
    const res = createResponse()

    await handler(req, res)

    expect(insertAnalyticsEvent).toHaveBeenCalledWith({
      product: 'official',
      event_name: 'cta_click',
      visitor_id: 'visitor_123',
      session_id: 'session_456',
      channel_code: 'wechat-group-01',
      path: '/?story=a-life-in-thangka',
      referrer: 'https://example.com/path',
      user_agent: 'Vitest Browser',
      metadata: {
        placement: 'app_download_request',
        targetProduct: 'app',
        queryLength: 12,
      },
    })
    expect(readJson(res)).toEqual({ ok: true })
  })

  it('keeps the linked visit ids and the Android Google app as a source', async () => {
    const req = createRequest({
      body: {
        eventName: 'cta_click',
        visitorId: 'visitor_123',
        referrer: 'android-app://com.google.android.googlequicksearchbox/https/www.google.com?q=secret',
        metadata: { sutraSession: 'session a', videoSession: 42, otherSession: 'session_c' },
      },
    })

    await handler(req, createResponse())

    expect(insertAnalyticsEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        referrer: 'android-app://com.google.android.googlequicksearchbox',
        metadata: { sutraSession: 'session_a' },
      }),
    )
  })

  it('stores only known, cleaned fields whatever a client sends', async () => {
    const known = ['targetProduct', 'placement', 'contentId', 'contentSlug', 'scene', 'playbackSource', 'sutraSession', 'videoSession', 'queryLength', 'resultCount']
    await fc.assert(fc.asyncProperty(
      fc.dictionary(fc.oneof(fc.constantFrom(...known), fc.string()), fc.jsonValue()),
      fc.oneof(fc.webUrl({ withQueryParameters: true, withFragments: true }), fc.string(), fc.string().map((tail) => `android-app://com.example.app/${tail}`)),
      async (metadata, referrer) => {
        insertAnalyticsEvent.mockClear()
        await handler(createRequest({ body: { eventName: 'cta_click', visitorId: 'v', metadata, referrer } }), createResponse())

        const [stored] = insertAnalyticsEvent.mock.calls[0]
        for (const [key, value] of Object.entries(stored.metadata)) {
          expect(known).toContain(key)
          if (key.endsWith('Session')) expect(value).toMatch(/^[a-zA-Z0-9_.:-]{1,120}$/)
        }
        expect(stored.referrer ?? '').not.toMatch(/[?#]/)
      },
    ))
  })

  it('rejects unsupported event names', async () => {
    const req = createRequest({
      body: {
        eventName: 'input_change',
        visitorId: 'visitor_123',
      },
    })
    const res = createResponse()

    await handler(req, res)

    expect(res.statusCode).toBe(400)
    expect(insertAnalyticsEvent).not.toHaveBeenCalled()
  })

  it('keeps the event when a channel code is not registered', async () => {
    const { SupabaseRequestError } = await import('./_lib/supabase.js')
    insertAnalyticsEvent
      .mockRejectedValueOnce(
        new SupabaseRequestError('foreign key', 409, {
          code: '23503',
          message: 'channel_code violates foreign key constraint',
        }),
      )
      .mockResolvedValueOnce(undefined)
    const req = createRequest({
      body: {
        eventName: 'page_view',
        visitorId: 'visitor_123',
        channelCode: 'unknown-channel',
        path: '/',
      },
    })
    const res = createResponse()

    await handler(req, res)

    expect(res.statusCode).toBe(200)
    expect(insertAnalyticsEvent).toHaveBeenLastCalledWith(
      expect.objectContaining({ channel_code: null }),
    )
  })
})
