import { describe, expect, it } from 'vitest'

import androidRelease from './android-release.js'
import { decodeEntities, readOgTitle, summarize } from './_lib/shareContent.js'
import { appShareMessage, readShareParams } from '../src/lib/sharePage.js'

// 1.4.5 任务8 隐含不变量的反例（2026-12-21）。it.fails 表示“这条性质目前不成立”：现在通过，
// 修好之后会变红，届时把 it.fails 改回 it。证明部分见 App 仓库 scripts/formal/share145_invariants.py。
const loneSurrogate = /[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/

describe('分享页隐含不变量：已知反例', () => {
  it.fails('交给 App 的分享文字由完整字符组成（标题第 200 个单元落在表情中间时会被切成半个）', () => {
    const title = `${'问'.repeat(199)}🙏`
    const url = 'https://www.buddhachat.online/s/qa/23'
    const { payload } = JSON.parse(appShareMessage(title, url))
    expect(loneSurrogate.test(payload.text)).toBe(false)
  })

  it.fails('og:title 读出的是浏览器显示的文字（转义的尖括号文字在解码后又被当成标签删掉）', () => {
    const html = '<head><meta property="og:title" content="念佛 &lt;第一讲&gt; 开示"></head>'
    expect(readOgTitle(html)).toBe('念佛 <第一讲> 开示')
  })

  it.fails('卡片摘要同样由完整字符组成（summarize 按 UTF-16 截断，表情落在第 109 个单元时被切开）', () => {
    expect(loneSurrogate.test(summarize(`${'问'.repeat(108)}🙏尾`, 110))).toBe(false)
  })

  it.fails('字符引用解码不会产出半个表情（&#xD83D; 解成孤立的代理码点）', () => {
    expect(loneSurrogate.test(decodeEntities('&#xD83D;'))).toBe(false)
  })

  it.fails('邀请码 i 大小写与 App、数据库一致处理（官网丢弃小写，于是不记打开也不付功德）', () => {
    expect(readShareParams('?r=abc123def456&i=abcd2345').i).toBe('ABCD2345')
  })

  it.fails('安卓安装包接口的环境只看部署目标（#124 的约定），正式部署收到 Host: staging… 也不给出测试包地址', () => {
    const keys = ['VERCEL_TARGET_ENV', 'ANDROID_APK_VERSION_CODE', 'ANDROID_APK_VERSION_NAME', 'ANDROID_APK_SHA256']
    const saved = Object.fromEntries(keys.map((key) => [key, process.env[key]]))
    Object.assign(process.env, { VERCEL_TARGET_ENV: 'production', ANDROID_APK_VERSION_CODE: '116', ANDROID_APK_VERSION_NAME: '1.4.8', ANDROID_APK_SHA256: 'a'.repeat(64) })
    let body
    try {
      androidRelease({ headers: { host: 'staging.buddhachat.online', 'x-buddhachat-share-host': 'staging.buddhachat.net' } },
        { setHeader() {}, status() { return this }, json(value) { body = value; return this } })
    } finally {
      for (const key of keys) { if (saved[key] === undefined) delete process.env[key]; else process.env[key] = saved[key] }
    }
    expect(new URL(body.apkUrl).hostname).toBe('www.buddhachat.online')
  })

  it.fails('appShareMessage 对任意链接都不超过 4096（链接本身超过约 4046 字符时，连只发链接的兜底也超长；现有调用方传不出这么长的链接）', () => {
    const url = `https://www.buddhachat.online/s/qa/${'1'.repeat(4100)}`
    expect(appShareMessage('', url).length).toBeLessThanOrEqual(4096)
  })
})

