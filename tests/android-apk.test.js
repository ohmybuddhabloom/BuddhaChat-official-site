import { readFileSync } from 'node:fs'
import { afterEach, describe, expect, it, vi } from 'vitest'
import handler from '../api/android-apk.js'

const key = 'apk/releases/BuddhaChat-2.3.4-42.apk'
const tokyo = 'https://dl.buddhachat.online/r2'
const media = 'https://media.buddhachat.cc'

function request(country) {
  const response = {
    status: vi.fn().mockReturnThis(),
    json: vi.fn(),
    redirect: vi.fn(),
    setHeader: vi.fn(),
  }
  const headers = country === undefined ? {} : { 'x-vercel-ip-country': country }
  handler({ headers }, response)
  return response
}

afterEach(() => vi.unstubAllEnvs())

describe('官网 APK 下载', () => {
  it.each([['CN', tokyo], ['NZ', media], [undefined, tokyo]])('国家值 %s 使用对应下载地址', (country, origin) => {
    vi.stubEnv('ANDROID_APK_URL', `https://dl.buddhachat.online/cos/tokyo/${key}`)
    const response = request(country)
    expect(response.setHeader).toHaveBeenCalledWith('Cache-Control', 'no-store, max-age=0')
    expect(response.redirect).toHaveBeenCalledWith(302, `${origin}/${key}`)
  })

  it('仅从配置提取版本化 APK 对象键', () => {
    vi.stubEnv('ANDROID_APK_URL', `${media}/apk/BuddhaChat-latest.apk`)
    const response = request()
    expect(response.status).toHaveBeenCalledWith(503)
    expect(response.redirect).not.toHaveBeenCalled()
  })

  it('新旧稳定入口都交给 APK API', () => {
    const config = JSON.parse(readFileSync('vercel.json', 'utf8'))
    for (const source of ['/download/android/latest.apk', '/downloads/android/latest.apk']) {
      expect(config.redirects?.find((rule) => rule.source === source)).toBeUndefined()
      expect(config.rewrites).toContainEqual({ source, destination: '/api/android-apk' })
    }
  })
})
