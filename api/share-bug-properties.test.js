import { describe, expect, it } from 'vitest'
import * as fc from 'fast-check'

// FC_SEED=<n> replays a run (fast-check prints the seed of a failing run).
if (process.env.FC_SEED) fc.configureGlobal({ seed: Number(process.env.FC_SEED) })

import { getSharePage, injectShareData } from './page-entry.js'
import { fetchCoverJpeg } from './share-card.js'
import { fromSharePage, shareEventRecord, shareOpenAward } from './share-event.js'
import androidRelease from './android-release.js'
import { decodeEntities, readOgTitle, safeImageUrl } from './_lib/shareContent.js'
import { DEED_PROJECTS } from './_lib/shareDeed.js'
import { getPublicOrigin } from './_lib/public-origin.js'
import {
  appShareMessage,
  readSharePath,
  readShareParams,
  SHARE_ID_PATTERNS,
  shareEnvironmentFor,
  shareLinks,
} from '../src/lib/sharePage.js'
import { lampLinks } from '../src/lib/lampLink.js'

// 1.4.5 任务8（全套分享）修过的每个缺陷，改写成“对任意输入都成立”的性质测试（2026-12-21）。
// 标题前的编号是当时的合并请求；原来的例子测试保留不动，这里补全称性质。

const MAIN = { production: 'www.buddhachat.online', staging: 'staging.buddhachat.online' }
const BACKUP = { production: ['buddhachat.net', 'www.buddhachat.net'], staging: ['staging.buddhachat.net'] }
const ID_SPEC = {
  video: fc.stringMatching(/^[A-Za-z0-9_-]{11}$/),
  qa: fc.bigInt({ min: 1n, max: 9_999_999_999_999_999n }).map(String),
  yuanhui: fc.integer({ min: 0, max: 999 }).map((n) => `yuanhui-001-q${String(n).padStart(3, '0')}`),
  sutra: fc.stringMatching(/^[A-Za-z0-9][A-Za-z0-9_-]{0,79}$/),
  music: fc.oneof(fc.bigInt({ min: 1n, max: 9_999_999_999_999_999_999n }).map(String), fc.uuid()),
  cangjing: fc.stringMatching(/^[a-z0-9][a-z0-9-]{1,95}$/),
  deed: fc.constant('cien-academy'),
}
const typedId = fc.constantFrom(...Object.keys(ID_SPEC)).chain((type) => ID_SPEC[type].map((id) => ({ type, id })))
const envName = fc.constantFrom('production', 'staging')
const shareParams = fc.record({
  r: fc.stringMatching(/^[0-9a-z]{12}$/),
  ch: fc.constantFrom('wechat', 'whatsapp', 'copy', 'web', 'poster'),
  h: fc.integer({ min: 1, max: 99 }),
  i: fc.stringMatching(/^[A-HJ-NP-Z2-9]{8}$/),
  l: fc.constantFrom('zh-Hans', 'zh-Hant', 'en'),
}, { requiredKeys: [] })
// Anything a client might put in the relay's host header: our hosts, look-alikes and junk.
const hostHeader = fc.oneof(
  fc.constantFrom('buddhachat.net', 'www.buddhachat.net', 'staging.buddhachat.net', 'BUDDHACHAT.NET', ' buddhachat.net ', 'evil.buddhachat.net', 'buddhachat.net.evil.com', 'www.buddhachat.online', ''),
  fc.domain(),
  fc.string(),
  fc.constant(undefined),
)
const hostOf = (url) => new URL(url).hostname

describe('1.4.5 任务8 修过的缺陷：全称性质', () => {
  it('#124：封面只从白名单 HTTPS 主机（佛乐、藏经阁、日行一善按路径）取，任何别的地址一律丢弃', async () => {
    const host = fc.oneof(
      fc.constantFrom('customer-abc123.cloudflarestream.com', 'videodelivery.net', 'imagedelivery.net', 'yuanhui.buddhachat.online', 'staging-yuanhui.buddhachat.online',
        'buddha-tokyo-1300001083.cos.ap-tokyo.myqcloud.com', 'www.buddhachat.online', 'staging.buddhachat.online', 'xqibxlpzghveyqemprjr.supabase.co', 'bjswjgadnariutxibsfh.supabase.co',
        '169.254.169.254', 'localhost', 'evil.com', 'cloudflarestream.com.evil.com', 'buddhachat.net'),
      fc.domain(),
    )
    const url = fc.tuple(fc.constantFrom('https', 'http', 'ftp', 'HTTPS'), fc.constantFrom('', 'user:pw@', 'u@'), host, fc.constantFrom('', ':443', ':8443'),
      fc.oneof(fc.webPath(), fc.constantFrom('/music/assets/a.jpg', '/share/deed/cien-academy.jpg', '/storage/v1/object/public/cangjing/x.jpg', '/storage/v1/object/public/avatars/x.jpg', '/music/assets/../admin.jpg', '/a/../../etc', '/storage/v1/object/public/cangjing/a..b.jpg', '/storage/v1/object/public/cangjing/%2e%2e/x')))
      .map(([scheme, cred, h, port, p]) => `${scheme}://${cred}${h}${port}${p}`)
    await fc.assert(fc.property(fc.oneof(url, fc.string()), (raw) => {
      const safe = safeImageUrl(raw)
      if (safe === null) return
      const parsed = new URL(safe)
      expect(parsed.protocol).toBe('https:')
      expect(parsed.username + parsed.password + parsed.port).toBe('')
      expect(parsed.pathname.includes('..')).toBe(false)
      const h = parsed.hostname
      const byHost = /^customer-[a-z0-9]+\.cloudflarestream\.com$|^videodelivery\.net$|^imagedelivery\.net$|^(?:staging-)?yuanhui\.buddhachat\.online$|^buddha-tokyo-1300001083\.cos\.ap-tokyo\.myqcloud\.com$/.test(h)
      const byPath = (h === 'www.buddhachat.online' && /^\/music\/assets\/[A-Za-z0-9._-]+\.(?:jpe?g|png|webp)$/i.test(parsed.pathname))
        || (/^(?:www|staging)\.buddhachat\.online$/.test(h) && /^\/share\/deed\/[a-z0-9-]+\.jpg$/.test(parsed.pathname))
        || (/^(?:xqibxlpzghveyqemprjr|bjswjgadnariutxibsfh)\.supabase\.co$/.test(h) && parsed.pathname.startsWith('/storage/v1/object/public/cangjing/'))
      expect(byHost || byPath).toBe(true)
      expect(safeImageUrl(safe)).toBe(safe)
      // Cloudflare covers are always cropped to the 1200×630 card.
      if (/\.cloudflarestream\.com$/.test(h)) expect([parsed.searchParams.get('width'), parsed.searchParams.get('height'), parsed.searchParams.get('fit')]).toEqual(['1200', '630', 'crop'])
    }), { numRuns: 1500 })
    // Control: every allowed kind of cover is accepted, so "reject everything" fails here.
    await fc.assert(fc.property(fc.stringMatching(/^[a-z0-9]{1,12}$/), (name) => {
      for (const ok of [`https://customer-abc.cloudflarestream.com/${name}/thumbnails/thumbnail.jpg`, `https://videodelivery.net/${name}/t.jpg`,
        `https://www.buddhachat.online/music/assets/${name}.jpg`, `https://staging.buddhachat.online/share/deed/${name}.jpg`,
        `https://xqibxlpzghveyqemprjr.supabase.co/storage/v1/object/public/cangjing/${name}.jpg`]) expect(safeImageUrl(ok)).not.toBeNull()
      expect(safeImageUrl(`https://www.buddhachat.online/music/assets/${name}.svg`)).toBeNull()
      // A '..' anywhere in an allowed path is refused, even inside a file name.
      expect(safeImageUrl(`https://xqibxlpzghveyqemprjr.supabase.co/storage/v1/object/public/cangjing/${name}..${name}.jpg`)).toBeNull()
    }), { numRuns: 100 })
  })

  it('#124：取封面从不跟随跳转，只收 JPEG，读到超过 2 MB 立即放弃（不论声明的长度真假）', async () => {
    const MAX = 2 * 1024 * 1024
    await fc.assert(fc.asyncProperty(
      fc.constantFrom('image/jpeg', 'image/jpeg; charset=binary', 'IMAGE/JPEG', 'image/png', 'text/html', ''),
      fc.oneof(fc.integer({ min: 0, max: MAX + 4096 }), fc.integer({ min: 4 * MAX, max: 8 * MAX })),
      fc.option(fc.integer({ min: 0, max: MAX + 4096 }), { nil: null }),
      fc.boolean(),
      async (type, size, declared, ok) => {
        let options
        let read = 0
        const body = new ReadableStream({
          pull(controller) {
            const chunk = Math.min(256 * 1024, size - read)
            if (chunk <= 0) { controller.close(); return }
            read += chunk
            controller.enqueue(new Uint8Array(chunk))
          },
        })
        const headers = new Headers({ 'content-type': type })
        if (declared !== null) headers.set('content-length', String(declared))
        const result = await fetchCoverJpeg('https://videodelivery.net/abc/thumbnails/thumbnail.jpg', async (_url, opts) => {
          options = opts
          return new Response(ok ? body : null, { status: ok ? 200 : 502, headers })
        })
        expect(options.redirect).toBe('error')
        // A huge body is abandoned as soon as it passes the cap, never read to the end (the stream may have
        // pulled one chunk ahead).
        expect(read).toBeLessThanOrEqual(MAX + 2 * 256 * 1024)
        if (Buffer.isBuffer(result)) {
          expect(type.split(';')[0].trim().toLowerCase()).toBe('image/jpeg')
          expect(result.length).toBeLessThanOrEqual(MAX)
          expect(result.length).toBe(size)
        } else {
          expect(!ok || type.split(';')[0].trim().toLowerCase() !== 'image/jpeg' || size > MAX || size === 0 || (declared ?? 0) > MAX).toBe(true)
        }
      },
    ), { numRuns: 120 })
  })

  it('#124：环境只看 Vercel 部署目标，请求里的 Host 头怎么写都改变不了', async () => {
    await fc.assert(fc.property(fc.constantFrom('production', 'staging'), hostHeader, (target, host) => {
      const env = target === 'production' ? { VERCEL_TARGET_ENV: 'production' } : { VERCEL_TARGET_ENV: 'staging' }
      expect(getPublicOrigin({ headers: { host } }, env)).toBe(`https://${MAIN[target]}`)
    }), { numRuns: 300 })
  })

  it('#124：带 page= 的专用页、或重复的 path= 值，任何查询串都劫持不成分享页', async () => {
    await fc.assert(fc.asyncProperty(envName, typedId, fc.webQueryParameters(), fc.constantFrom('page', 'path2'), async (name, { type, id }, extra, kind) => {
      const url = new URL(`https://${MAIN[name]}/api/page-entry`)
      if (kind === 'page') { url.searchParams.set('page', 'download'); url.searchParams.append('path', `s/${type}/${id}`) } else {
        url.searchParams.append('path', 'download')
        url.searchParams.append('path', `s/${type}/${id}`)
      }
      for (const [key, value] of new URLSearchParams(extra)) if (key !== 'page' && key !== 'path') url.searchParams.append(key, value)
      expect(await getSharePage(url, name, async () => { throw new Error('no fetch expected') })).toBeNull()
    }), { numRuns: 200 })
  })

  it('#124：任何内容（含 $&、</script>、行分隔符）注入页面后原样读回，且不会提前结束脚本', async () => {
    const tricky = fc.oneof(fc.string({ unit: 'binary' }), fc.constantFrom("$&", "$'", '$`', '$1', '</script><script>alert(1)</script>', '  ', '<!--', ']]>'))
    await fc.assert(fc.property(fc.dictionary(fc.string(), fc.oneof(tricky, fc.integer(), fc.array(tricky))), (data) => {
      const html = injectShareData('<html><head><title>x</title></head><body></body></html>', data)
      const match = /<script>window\.__BC_SHARE__=([\s\S]*?)<\/script><\/head>/.exec(html)
      expect(match).not.toBeNull()
      expect(match[1].includes('</')).toBe(false)
      expect(/[\u2028\u2029]/.test(match[1])).toBe(false)
      expect(JSON.parse(match[1])).toEqual(JSON.parse(JSON.stringify(data)))
      expect(html.split('</script>').length).toBe(2)
    }), { numRuns: 400 })
  })

  it('#124：类型不在清单里（包括 constructor、__proto__ 这类继承名）或编号不合格式的 /s/ 路径，一律 404，绝不去取内容', async () => {
    const type = fc.oneof(fc.stringMatching(/^[a-z]{1,12}$/), fc.constantFrom('constructor', 'toString', 'hasOwnProperty', 'valueOf', '__proto__', 'prototype'))
      .filter((t) => !Object.hasOwn(SHARE_ID_PATTERNS, t))
    await fc.assert(fc.asyncProperty(envName, type, fc.string({ minLength: 1 }), async (name, t, id) => {
      expect(readSharePath(`/s/${t}/${encodeURIComponent(id)}`)).toBeNull()
      const page = await getSharePage(new URL(`https://${MAIN[name]}/s/${t}/${encodeURIComponent(id)}`), name, async () => { throw new Error('no fetch expected') })
      expect(page.status).toBe(404)
      expect(page.data.state).toBe('missing')
    }), { numRuns: 300 })
    await fc.assert(fc.asyncProperty(envName, fc.constantFrom(...Object.keys(SHARE_ID_PATTERNS)), fc.string(), async (name, t, id) => {
      fc.pre(!SHARE_ID_PATTERNS[t].test(id))
      const page = await getSharePage(new URL(`https://${MAIN[name]}/s/${t}/${encodeURIComponent(id) || '%20'}`), name, async () => { throw new Error('no fetch expected') })
      expect(page.status).toBe(404)
    }), { numRuns: 300 })
  })

  it('#124：经书分享页转到阅读器时，r/ch/h/i/l 一个不丢、一个不改', async () => {
    await fc.assert(fc.asyncProperty(envName, ID_SPEC.sutra, shareParams, async (name, id, params) => {
      const url = new URL(`https://${MAIN[name]}/s/sutra/${id}`)
      for (const [key, value] of Object.entries(params)) url.searchParams.set(key, String(value))
      const page = await getSharePage(url, name, async () => { throw new Error('no fetch expected') })
      expect(page.status).toBe(302)
      const target = new URL(page.location)
      expect(target.pathname).toBe(`/sutra/s/${id}`)
      for (const key of ['r', 'ch', 'h', 'i', 'l']) expect(target.searchParams.get(key)).toBe(params[key] === undefined ? null : String(params[key]))
    }), { numRuns: 300 })
  })

  it('#125（函数本身）：任意标题与长达 4000 字符的链接，消息不超过 4096、链接完整；只要不带标题能放下，就带上尽量长的标题而不是只发链接', async () => {
    // Mostly the band where a 200-character title must give way for the link to fit (about 1900–2017 characters),
    // with a long title; the rest anywhere up to 4000.
    const band = fc.tuple(fc.integer({ min: 1880, max: 2030 }), fc.string({ unit: 'binary-ascii', minLength: 200, maxLength: 400 }))
    const anywhere = fc.tuple(fc.integer({ min: 40, max: 4000 }), fc.string({ unit: 'binary-ascii', minLength: 0, maxLength: 400 }))
    await fc.assert(fc.property(fc.oneof({ weight: 3, arbitrary: band }, { weight: 1, arbitrary: anywhere }), ([length, title]) => {
      const base = 'https://www.buddhachat.online/s/qa/'
      const url = `${base}${'1'.repeat(length - base.length)}`
      const message = appShareMessage(title, url)
      expect(message.length).toBeLessThanOrEqual(4096)
      const { payload } = JSON.parse(message)
      expect(payload.url).toBe(url)
      const urlOnlyFits = JSON.stringify({ version: 1, action: 'share', payload: { url, text: url } }).length <= 4096
      if (urlOnlyFits) {
        expect(payload.text.endsWith(url)).toBe(true)
        const caption = payload.text.slice(0, payload.text.length - url.length).replace(/\n$/, '')
        expect(title.startsWith(caption)).toBe(true)
        // Ten more characters of the title would not have fitted (it gives way ten at a time).
        const longer = title.slice(0, Math.min(200, caption.length + 10))
        if (longer.length > caption.length && caption.length < Math.min(200, title.length)) {
          expect(JSON.stringify({ version: 1, action: 'share', payload: { url, text: `${longer}\n${url}` } }).length).toBeGreaterThan(4096)
        }
      }
    }), { numRuns: 400 })
  })

  it('#125：任何标题（含控制字符、超长、表情），交给 App 的分享消息都不超过 4096 字符，链接完整、在最后', async () => {
    await fc.assert(fc.property(envName, fc.constantFrom('primary', 'backup'), typedId, shareParams, fc.oneof(fc.string({ unit: 'binary', maxLength: 5000 }), fc.string({ unit: fc.constantFrom('\u0001', '"', '\\', '\u2028', '😀'), maxLength: 5000 }), fc.constant(null)), (name, mode, { type, id }, params, title) => {
      const env = shareEnvironmentFor(name, mode === 'backup' ? BACKUP[name][0] : null)
      const { page } = shareLinks(env, type, id, params)
      const message = appShareMessage(title, page)
      expect(message.length).toBeLessThanOrEqual(4096)
      const parsed = JSON.parse(message)
      expect(parsed.payload.url).toBe(page)
      if (parsed.payload.text !== undefined) expect(parsed.payload.text.endsWith(page)).toBe(true)
    }), { numRuns: 400 })
  })

  it('#126/#127：og:title 不论属性顺序、单双引号或不加引号、前面有注释里的假标题、字符如何转义，都读出原标题', async () => {
    const title = fc.string({ minLength: 1, maxLength: 40 }).map((s) => s.replace(/[<>\s]+/g, ' ').trim()).filter(Boolean)
    const escape = (value, quote) => [...value].map((ch) => {
      if (ch === '&') return '&amp;'
      if (ch === quote) return quote === '"' ? '&quot;' : '&#39;'
      return ch
    }).join('')
    await fc.assert(fc.property(title, fc.constantFrom('"', "'", ''), fc.boolean(), fc.boolean(), fc.boolean(), fc.boolean(), (t0, quote, contentFirst, decoy, otherMeta, hexEscape) => {
      // An unquoted value cannot hold spaces, quotes or '>'.
      const t = quote ? t0 : t0.replace(/[\s"'=>`]+/g, '').trim() || 'x'
      let value = quote ? escape(t, quote) : t.replace(/&/g, '&amp;')
      if (hexEscape) value = value.replace(/[^&#;a-z0-9]/i, (ch) => `&#x${ch.codePointAt(0).toString(16)};`)
      const property = `property=${quote}og:title${quote}`
      const content = `content=${quote}${value}${quote}`
      const tag = contentFirst ? `<meta ${content} ${property}>` : `<meta ${property} data-x=${quote}y${quote} ${content} />`
      const html = `<html><head>${decoy ? '<!-- <meta property="og:title" content="假标题"> -->' : ''}${otherMeta ? '<meta name="og:title" content="不是这个">' : ''}${tag}</head><body><meta property="og:title" content="正文里的"></body></html>`
      expect(readOgTitle(html)).toBe(t)
    }), { numRuns: 500 })
    // Character references are decoded exactly once, as a browser does.
    const entityish = fc.oneof(fc.string({ unit: 'binary' }), fc.array(fc.constantFrom('&', 'amp', 'lt', 'gt', 'quot', '#39', '#x3c', '#60', ';', 'a', '<', ' '), { maxLength: 24 }).map((parts) => parts.join('')))
    await fc.assert(fc.property(entityish, (s) => {
      expect(decodeEntities(s.replace(/&/g, '&amp;'))).toBe(s)
    }), { numRuns: 500 })
  })

  it('#132：中转请求头里只有本环境的备用域名算数；人看到的链接都留在那个域名，交给 App 的页面永远在主域名', async () => {
    await fc.assert(fc.property(envName, hostHeader, typedId, shareParams, (name, header, { type, id }, params) => {
      const env = shareEnvironmentFor(name, header)
      const visible = hostOf(env.site)
      const normalized = String(header ?? '').trim().toLowerCase()
      expect(visible).toBe(BACKUP[name].includes(normalized) ? normalized : MAIN[name])
      const links = shareLinks(env, type, id, params)
      for (const key of ['canonical', 'page', 'reshare', 'apkUrl', 'downloadUrl']) expect(hostOf(links[key])).toBe(visible)
      const handed = new URL(links.link).searchParams.get('url')
      expect(hostOf(handed)).toBe(MAIN[name])
      expect(new URL(links.appUrl).searchParams.get('url')).toBe(handed)
      expect(readShareParams(new URL(handed).search)).toEqual(readShareParams(new URL(links.page).search))
    }), { numRuns: 500 })
  })

  it('#132：传灯页在任何主机上打开，环境由主机定（备用测试域名算测试），下载链接留在备用域名，交给 App 的邀请页永远在本环境主站', async () => {
    await fc.assert(fc.property(fc.oneof(hostHeader, fc.constantFrom('staging.buddhachat.online', 'STAGING.BUDDHACHAT.NET')), fc.stringMatching(/^[A-HJ-NP-Z2-9]{8}$/), (host, code) => {
      const h = String(host ?? '').toLowerCase()
      const staging = h === 'staging.buddhachat.online' || h === 'staging.buddhachat.net'
      const links = lampLinks(code, host)
      expect(hostOf(links.target)).toBe(staging ? MAIN.staging : MAIN.production)
      expect(new URL(links.target).searchParams.get('invite')).toBe(code)
      const backup = ['buddhachat.net', 'www.buddhachat.net', 'staging.buddhachat.net'].includes(h)
      for (const key of ['apkUrl', 'downloadUrl']) expect(hostOf(links[key])).toBe(backup ? h : hostOf(links.target))
      expect(new URL(links.link).searchParams.get('url')).toBe(links.target)
    }), { numRuns: 400 })
  })

  it('#132：安卓安装包地址只会落在本环境主站或本环境的备用域名，伪造的请求头带不走', async () => {
    const keys = ['ANDROID_APK_VERSION_CODE', 'ANDROID_APK_VERSION_NAME', 'ANDROID_APK_SHA256']
    const saved = Object.fromEntries(keys.map((key) => [key, process.env[key]]))
    Object.assign(process.env, { ANDROID_APK_VERSION_CODE: '116', ANDROID_APK_VERSION_NAME: '1.4.8', ANDROID_APK_SHA256: 'a'.repeat(64) })
    try {
      await fc.assert(fc.property(fc.oneof(hostHeader, fc.constant('staging.buddhachat.online')), hostHeader, (host, shareHost) => {
        let body
        const res = { setHeader() {}, status() { return this }, json(value) { body = value; return this } }
        androidRelease({ headers: { host, 'x-buddhachat-share-host': shareHost } }, res)
        const staging = String(host ?? '').toLowerCase() === 'staging.buddhachat.online'
        const name = staging ? 'staging' : 'production'
        const backup = String(shareHost ?? '').trim().toLowerCase()
        // Exactly this environment's backup host when the relay names it, else this environment's own site.
        expect(hostOf(body.apkUrl)).toBe(BACKUP[name].includes(backup) ? backup : MAIN[name])
        expect(new URL(body.apkUrl).pathname).toBe('/downloads/android/latest.apk')
      }), { numRuns: 400 })
    } finally {
      for (const key of keys) { if (saved[key] === undefined) delete process.env[key]; else process.env[key] = saved[key] }
    }
  })

  it('#131/#132：只有本站（含备用域名）页面在浏览器里第一次打开、带合格分享编号和邀请码时，才替分享者请功德', async () => {
    const origin = fc.oneof(
      fc.constantFrom('https://www.buddhachat.online', 'https://staging.buddhachat.online', 'https://buddhachat.net', 'https://www.buddhachat.net', 'https://staging.buddhachat.net',
        'https://buddhachat.net.evil.com', 'http://www.buddhachat.online', 'https://evil.com/https://www.buddhachat.online', ''),
      fc.webUrl(),
    )
    // Opens that would be paid apart from one detail (in the App, or not an open), so every rule is exercised.
    const validOpen = fc.record({
      event: fc.constantFrom('open', 'open', 'reshare'),
      type: fc.constant('qa'), id: fc.constant('23'),
      r: fc.stringMatching(/^[0-9a-z]{12}$/), i: fc.stringMatching(/^[A-HJ-NP-Z2-9]{8}$/), inApp: fc.boolean(),
    })
    const anyBody = fc.record({
      event: fc.constantFrom('open', 'download', 'reshare', 'poster', 'junk'),
      type: fc.constantFrom('video', 'qa', 'deed', 'nope'),
      id: fc.constantFrom('UwWNDUfyxL9', '23', 'cien-academy', 'x'),
      r: fc.oneof(fc.stringMatching(/^[0-9a-z]{12}$/), fc.stringMatching(/^[A-Za-z0-9_-]{6,40}$/), fc.constant(undefined)),
      i: fc.oneof(fc.stringMatching(/^[A-HJ-NP-Z2-9]{8}$/), fc.string({ maxLength: 10 }), fc.constant(undefined)),
      inApp: fc.boolean(),
    }, { requiredKeys: ['event', 'type', 'id'] })
    const body = fc.oneof(validOpen, anyBody)
    await fc.assert(fc.property(origin, fc.constantFrom('', 'Mozilla/5.0 (iPhone)', 'facebookexternalhit/1.1', 'WhatsApp/2.0'), body, (o, ua, b) => {
      const ours = /^https:\/\/(?:www\.buddhachat\.online|staging\.buddhachat\.online|buddhachat\.net|www\.buddhachat\.net|staging\.buddhachat\.net)(?:\/|$)/.test(o)
      expect(fromSharePage({ origin: o, 'user-agent': ua })).toBe(ours && Boolean(ua.trim()))
      const record = shareEventRecord(b, ua)
      const award = shareOpenAward(b, record)
      if (award) {
        expect(b.event).toBe('open')
        expect(b.inApp === true).toBe(false)
        expect(award.shareId).toMatch(/^[0-9a-z]{12}$/)
        expect(award.code).toMatch(/^[A-HJ-NP-Z2-9]{8}$/)
        expect(award.code).toBe(b.i)
        expect(Object.values(record)).not.toContain(b.i)
      } else {
        expect(!record || b.event !== 'open' || b.inApp || !/^[0-9a-z]{12}$/.test(b.r ?? '') || !/^[A-HJ-NP-Z2-9]{8}$/.test(b.i ?? '')).toBe(true)
      }
    }), { numRuns: 800 })
  })

  it('#133：日行一善项目页不论链接带什么 l=、在哪个域名打开，故事与按钮用同一种语言；未知项目一律 404', async () => {
    const LOCALES = ['zh-Hans', 'zh-Hant', 'en']
    await fc.assert(fc.asyncProperty(envName, hostHeader, fc.oneof(fc.constantFrom(...LOCALES, 'ko', 'EN', 'zh'), fc.string(), fc.constant(null)), async (name, header, l) => {
      const url = new URL(`https://${MAIN[name]}/s/deed/cien-academy`)
      if (l !== null) url.searchParams.set('l', l)
      const page = await getSharePage(url, name, async () => { throw new Error('no fetch expected') }, header)
      expect(page.status).toBe(200)
      const { data } = page
      const copy = DEED_PROJECTS['cien-academy'].copy
      if (LOCALES.includes(String(l ?? '').trim())) {
        expect(data.params.l).toBe(String(l).trim())
        expect(data.title).toBe(copy[data.params.l].title)
        expect(data.localized).toBeUndefined()
      } else {
        // No usable l=: the page picks its language from the browser and every language is there for it.
        expect(data.params.l).toBeUndefined()
        for (const locale of LOCALES) expect(data.localized[locale].title).toBe(copy[locale].title)
      }
      // The project photo always comes from the main site, which the card proxy may fetch.
      expect(hostOf(data.imageUrl)).toBe(MAIN[name])
    }), { numRuns: 300 })
    await fc.assert(fc.asyncProperty(envName, fc.stringMatching(/^[a-z0-9][a-z0-9-]{1,63}$/).filter((slug) => slug !== 'cien-academy'), async (name, slug) => {
      const page = await getSharePage(new URL(`https://${MAIN[name]}/s/deed/${slug}`), name, async () => { throw new Error('no fetch expected') })
      expect(page.status).toBe(404)
    }), { numRuns: 200 })
  })
})
