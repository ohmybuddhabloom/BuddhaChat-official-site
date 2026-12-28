import { existsSync } from 'node:fs'
import assert from 'node:assert/strict'
import { randomInt } from 'node:crypto'
import os from 'node:os'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import androidApk from '../../api/android-apk.js'
import { apkLineUrl, rankApkLines } from '../../src/lib/apkLine.js'
import { resolveSiteRoute } from '../../src/lib/siteRoutes.js'

const { test } = process.env.VITEST ? await import('vitest') : process.getBuiltinModule('node:test')
const reporterPath = process.env.CENTRAL_GATE_PBT_REPORTER
  || [path.join(os.homedir(), 'team-pyramid-kit/formal-kit/pbt-reporter.mjs'), path.join(import.meta.dirname, 'fallback-runner.mjs')].find(existsSync)
const { assertPropertyAsync, checkAllAsync } = process.env.VITEST
  ? await import('./fallback-runner.mjs')
  : await import(pathToFileURL(reporterPath).href)
const file = 'tests/pyramid/site.test.mjs'
const seed = process.env.FC_SEED ? Number(process.env.FC_SEED) : randomInt(2 ** 31)
const options = { seed, numRuns: 80 }
console.log('FC_SEED=%d', seed)

function entry(...paths) {
  const url = new URL('https://site.test/api/page-entry')
  for (const value of paths) url.searchParams.append('path', value)
  return url
}

test('规则 R01：纠正栏目大小写和末尾斜杠，保留内容编号', async () => {
  const title = '规则 R01：纠正栏目大小写和末尾斜杠，保留内容编号'
  await assertPropertyAsync({ file, title, rule: 'R01' }, fc =>
    fc.property(fc.stringMatching(/^[A-Za-z0-9_-]{1,32}$/), suffix => {
      const id = 'Ab' + suffix
      for (const section of ['videos', 'sutra', 'music']) {
        for (const input of [section + '/' + id + '/', section.toUpperCase() + '/' + id]) {
          assert.deepEqual(resolveSiteRoute(entry(input)), { found: false, redirect: '/' + section + '/' + id })
        }
      }
    }), options)
})

test('规则 R02：未知路径判缺失，重复路径不劫持下载页', async () => {
  const title = '规则 R02：未知路径判缺失，重复路径不劫持下载页'
  await assertPropertyAsync({ file, title, rule: 'R02' }, fc =>
    fc.property(fc.string(), value => {
      const unknown = 'missing-' + value
      assert.deepEqual(resolveSiteRoute(entry(unknown)), { found: false })
      assert.deepEqual(resolveSiteRoute(entry(unknown, 'DOWNLOAD')), { found: false })
      assert.deepEqual(resolveSiteRoute(entry('DOWNLOAD', unknown)), { found: false })
      assert.deepEqual(resolveSiteRoute(entry('download', unknown)), { found: true })
      assert.deepEqual(resolveSiteRoute(entry(unknown, 'download')), { found: false })
    }), options)
})

const lines = ['direct', 'hk', 'tokyo']

function requestApk(source, line, country) {
  const saved = process.env.ANDROID_APK_URL
  try {
    process.env.ANDROID_APK_URL = source
    const req = { headers: { 'x-vercel-ip-country': country }, query: { line } }
    return androidApk(req, {
      setHeader() {},
      status(code) { return { json: () => ({ code }) } },
      redirect(code, location) { return { code, location } },
    })
  } finally {
    if (saved === undefined) delete process.env.ANDROID_APK_URL
    else process.env.ANDROID_APK_URL = saved
  }
}

test('规则 R03：安装包分线不串包，拒绝不安全的发布配置', async () => {
  const title = '规则 R03：安装包分线不串包，拒绝不安全的发布配置'
  await assertPropertyAsync({ file, title, rule: 'R03' }, fc =>
    fc.property(fc.stringMatching(/^[a-z0-9_-]{1,24}$/), build => {
      const key = 'apk/releases/BuddhaChat-' + build + '.apk'
      for (const [prefix, target] of [['', key], ['staging/', 'staging/' + key], ['cos/staging/', 'staging/' + key]]) {
        const source = 'https://media.buddhachat.cc/' + prefix + key
        const expected = {
          direct: 'https://media.buddhachat.cc/' + target,
          hk: 'https://dlhk.buddhachat.online/r2/' + target,
          tokyo: 'https://dl.buddhachat.online/r2/' + target + '?line=tokyo',
        }
        for (const line of lines) {
          assert.equal(apkLineUrl('/downloads/android/latest.apk', line), '/api/android-apk?line=' + line)
          for (const country of ['CN', 'NZ']) {
            assert.deepEqual(requestApk(source, line, country), { code: 302, location: expected[line] })
          }
        }
      }
      assert.deepEqual(requestApk('http://media.buddhachat.cc/' + key, 'hk', 'CN'), { code: 503 })
      assert.deepEqual(requestApk('https://media.buddhachat.cc/tmp/' + key, 'direct', 'NZ'), { code: 503 })
    }), options)
})

// 首轮各读一块。慢线路停在第二次读取，直到胜者触发取消，不依赖机器计时。
async function measure(bytes) {
  const signals = []
  const order = await rankApkLines({
    async fetchImpl(url, { signal }) {
      signals.push(signal)
      const line = new URL(url, 'https://site.test').searchParams.get('line')
      const size = bytes[line]
      if (!size) throw new Error('线路失败')
      let first = true
      const reader = {
        async read() {
          if (first) {
            first = false
            return { done: false, value: { byteLength: size } }
          }
          return new Promise(resolve => signal.addEventListener('abort', () => resolve({ done: true }), { once: true }))
        },
      }
      return { ok: true, body: { getReader: () => reader } }
    },
  })
  return { order, stopped: signals.map(signal => signal.aborted) }
}

const sample = 512 * 1024

test('规则 R04：测速保留慢线路并按字节数排序，结束后全部取消', async () => {
  const title = '规则 R04：测速保留慢线路并按字节数排序，结束后全部取消'
  await assertPropertyAsync({ file, title, rule: 'R04' }, fc =>
    fc.asyncProperty(fc.shuffledSubarray(lines, { minLength: 3 }), fc.integer({ min: 1, max: sample - 2 }),
      async ([winner, middle, slow], size) => {
        const result = await measure({ [winner]: sample, [middle]: size + 1, [slow]: size })
        assert.deepEqual(result.order, [winner, middle, slow])
        assert.deepEqual(result.stopped, [true, true, true])
      }), options)
})

test('规则 R04 穷举：三条线路成功或失败的八种组合', async () => {
  const title = '规则 R04 穷举：三条线路成功或失败的八种组合'
  await checkAllAsync({ file, title, rule: 'R04' }, [0, 1, 2, 3, 4, 5, 6, 7], async mask => {
    const active = lines.filter((_, index) => mask & (1 << index))
    const result = await measure(Object.fromEntries(active.map(line => [line, sample])))
    assert.deepEqual(result.order, active)
    assert.deepEqual(result.stopped, [true, true, true])
  })
})

test('规则 R04：某条线路返回空内容或中途断掉，不会抢先结束测速，正常线路照样选得出来', async () => {
  const title = '规则 R04：某条线路返回空内容或中途断掉，不会抢先结束测速，正常线路照样选得出来'
  await assertPropertyAsync({ file, title, rule: 'R04' }, fc =>
    fc.asyncProperty(fc.constantFrom(...lines), fc.integer({ min: 0, max: sample - 1 }), async (good, cut) => {
      const order = await rankApkLines({
        async fetchImpl(url) {
          const mine = new URL(url, 'https://site.test').searchParams.get('line') === good
          let turn = 0
          const reader = {
            async read() {
              turn += 1
              // 坏线路第一次就断；好线路多等几拍才送到。
              if (!mine) return turn === 1 && cut > 0 ? { done: false, value: { byteLength: cut } } : { done: true }
              for (let i = 0; i < 20; i += 1) await null
              return { done: false, value: { byteLength: sample } }
            },
          }
          return { ok: true, body: { getReader: () => reader } }
        },
      })
      assert.deepEqual(order, [good])
    }), options)
})
