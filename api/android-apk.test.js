import { readFileSync } from 'node:fs'
import { afterEach, describe, expect, it } from 'vitest'
import handler from './android-apk.js'

const original = { ...process.env }

afterEach(() => {
  process.env = { ...original }
})

function response() {
  return {
    headers: {},
    setHeader(key, value) { this.headers[key] = value },
    status(code) { this.statusCode = code; return this },
    json(payload) { this.payload = payload; return this },
    redirect(code, location) {
      this.statusCode = code
      this.location = location
      return this
    },
  }
}

describe('android APK endpoint', () => {
  it.each([
    ['CN', 'https://dl.buddhachat.online/r2'],
    ['NZ', 'https://media.buddhachat.cc'],
    [undefined, 'https://dl.buddhachat.online/r2'],
  ])('国家值 %s 使用对应下载地址且不缓存跳转', (country, origin) => {
    const key = 'apk/releases/BuddhaChat-1.3.5-17.apk'
    process.env.ANDROID_APK_URL = `https://dl.buddhachat.online/cos/tokyo/${key}`

    const res = response()
    const headers = country === undefined ? {} : { 'x-vercel-ip-country': country }
    handler({ headers }, res)

    expect(res.statusCode).toBe(302)
    expect(res.location).toBe(`${origin}/${key}`)
    expect(res.headers['Cache-Control']).toBe('no-store, max-age=0')
  })

  it.each([
    ['direct', 'https://media.buddhachat.cc'],
    ['hk', 'https://dlhk.buddhachat.online/r2'],
    ['tokyo', 'https://dl.buddhachat.online/r2'],
    ['constructor', 'https://dl.buddhachat.online/r2'],
    [['direct'], 'https://dl.buddhachat.online/r2'],
  ])('下载页指定线路 %s 时按线路跳转，不认识的仍按国家', (line, origin) => {
    const key = 'apk/releases/BuddhaChat-1.4.5-109.apk'
    process.env.ANDROID_APK_URL = `https://media.buddhachat.cc/${key}`
    const res = response()
    handler({ headers: { 'x-vercel-ip-country': 'CN' }, query: { line } }, res)
    expect(res.location).toBe(`${origin}/${key}${line === 'tokyo' ? '?line=tokyo' : ''}`)
  })

  it('rejects missing, non-HTTPS, and same-host APK targets', () => {
    for (const apkUrl of [
      undefined,
      'http://download-cdn.buddhachat.online/apk/latest.apk',
      'https://www.buddhachat.online/downloads/android/latest.apk',
      'https://media.buddhachat.cc/apk/BuddhaChat-latest.apk',
      'not a url',
    ]) {
      if (apkUrl === undefined) {
        delete process.env.ANDROID_APK_URL
      } else {
        process.env.ANDROID_APK_URL = apkUrl
      }

      const res = response()
      handler({}, res)

      expect(res.statusCode).toBe(503)
    }
  })

  it('新旧稳定入口都交给 APK API', () => {
    const config = JSON.parse(readFileSync('vercel.json', 'utf8'))
    for (const source of ['/download/android/latest.apk', '/downloads/android/latest.apk']) {
      expect(config.redirects?.find((rule) => rule.source === source)).toBeUndefined()
      expect(config.rewrites).toContainEqual({ source, destination: '/api/android-apk' })
    }
  })
})
