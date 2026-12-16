import { describe, expect, it, vi } from 'vitest'

import { apkLineUrl, rankApkLines } from './apkLine.js'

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
