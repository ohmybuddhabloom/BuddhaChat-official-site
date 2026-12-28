import * as fc from 'fast-check'
import { describe, expect, it, vi } from 'vitest'

import { APK_LINES, apkChoices, apkLineUrl, rankApkLines } from './apkLine.js'

const APK = 'https://www.buddhachat.online/downloads/android/latest.apk'
const KB = 1024

// A line that delivers `chunk` bytes every `every` ms until aborted.
function line(chunk, every) {
  return (signal) => ({
    ok: true,
    body: new ReadableStream({
      async pull(controller) {
        await new Promise((resolve) => setTimeout(resolve, every))
        if (signal.aborted) controller.close()
        else controller.enqueue(new Uint8Array(chunk))
      },
    }),
  })
}

function fetchFor(lines) {
  return vi.fn(async (url, { signal }) => {
    const behave = lines[new URL(url, APK).searchParams.get('line')]
    if (!behave) throw new TypeError('Failed to fetch')
    return behave(signal)
  })
}

describe('apkLine', () => {
  it('keeps the stable link when no line is chosen', () => {
    expect(apkLineUrl(APK, null)).toBe(APK)
    expect(apkLineUrl(APK, 'hk')).toBe('/api/android-apk?line=hk')
  })

  it('never asks for a line through latest.apk, which the mainland entry rewrites', async () => {
    const fetchImpl = fetchFor({ hk: line(512 * KB, 1) })
    await rankApkLines({ fetchImpl, deadlineMs: 200 })
    expect(fetchImpl.mock.calls.map(([url]) => url)).toEqual(
      ['direct', 'hk', 'tokyo'].map((name) => `/api/android-apk?line=${name}`),
    )
  })

  it('puts the first line to deliver the sample first and stops early', async () => {
    const fetchImpl = fetchFor({ direct: line(256 * KB, 5), hk: line(16 * KB, 20) })
    const startedAt = Date.now()
    expect(await rankApkLines({ fetchImpl, deadlineMs: 3000 })).toEqual(['direct', 'hk'])
    expect(Date.now() - startedAt).toBeLessThan(1000)
  })

  it('ranks by bytes when every line is too slow for the sample', async () => {
    const fetchImpl = fetchFor({ direct: line(1 * KB, 20), hk: line(8 * KB, 20) })
    expect(await rankApkLines({ fetchImpl, deadlineMs: 200 })).toEqual(['hk', 'direct'])
  })

  it('reports nothing when every line fails, without a preflight-triggering header', async () => {
    const fetchImpl = fetchFor({})
    expect(await rankApkLines({ fetchImpl, deadlineMs: 200 })).toEqual([])
    for (const [, options] of fetchImpl.mock.calls) expect(options.headers).toBeUndefined()
  })
})

// Whatever the speed test says, the visitor has a first choice and at least one more to tap.
function expectWayOut(choices) {
  expect(choices.length).toBeGreaterThanOrEqual(2)
  expect(new Set(choices).size).toBe(choices.length)
  expect(choices).toContain(null)
  const urls = choices.map((name) => apkLineUrl(APK, name))
  expect(urls).toContain(APK)
  for (const url of urls) expect(url).toMatch(/^(?:https:\/\/www\.buddhachat\.online\/downloads\/android\/latest\.apk|\/api\/android-apk\?line=(?:direct|hk|tokyo))$/)
}

describe('there is always another download to tap', () => {
  it('for any order of any lines', () => {
    fc.assert(fc.property(fc.shuffledSubarray(APK_LINES), (ranked) => {
      const choices = apkChoices(ranked)
      expectWayOut(choices)
      expect(choices[0]).toBe(ranked[0] ?? null)
    }), { numRuns: 500 })
  })

  // Seven things a line can do, on all three lines: 343 cases, measured by the real test.
  const DO = {
    empty: () => ({ ok: true, body: new ReadableStream({ start: (c) => c.close() }) }),
    cut: () => ({ ok: true, body: new ReadableStream({ start: (c) => { c.enqueue(new Uint8Array(12 * KB)); c.close() } }) }),
    breaks: () => ({ ok: true, body: new ReadableStream({ start: (c) => { c.enqueue(new Uint8Array(12 * KB)); c.error(new Error('reset')) } }) }),
    refused: () => { throw new TypeError('Failed to fetch') },
    fast: () => ({ ok: true, body: new ReadableStream({ start: (c) => c.enqueue(new Uint8Array(512 * KB)) }) }),
    stalls: () => ({ ok: true, body: new ReadableStream({ start: (c) => c.enqueue(new Uint8Array(12 * KB)) }) }),
    silent: () => new Promise(() => {}),
  }

  it('for every mix of good, bad and stalled lines', async () => {
    const names = Object.keys(DO)
    const cases = names.flatMap((a) => names.flatMap((b) => names.map((c) => [a, b, c])))
    expect(cases).toHaveLength(343)
    await Promise.all(cases.map(async (mix) => {
      const ranked = await rankApkLines({ deadlineMs: 60, fetchImpl: async (url) => DO[mix[APK_LINES.indexOf(new URL(url, APK).searchParams.get('line'))]]() })
      expectWayOut(apkChoices(ranked))
      // A line known to be bad is never offered as measured.
      for (const name of ranked) expect(['fast', 'stalls', 'silent'], mix.join()).toContain(mix[APK_LINES.indexOf(name)])
      if (mix.includes('fast')) expect(mix[APK_LINES.indexOf(ranked[0])], mix.join()).toBe('fast')
    }))
  })
})
