import { describe, expect, it, vi } from 'vitest'
import { vercelRuleFor } from '../src/test/vercelRoute.js'

// The built entry page does not exist while tests run.
vi.mock('node:fs/promises', async (importOriginal) => {
  const readFile = async () => '<!doctype html><html><head><title>Old</title></head><body><div id="root"></div></body></html>'
  const actual = await importOriginal()
  return { ...actual, readFile, default: { ...actual.default, readFile } }
})

const { default: handler } = await import('./page-entry.js')

async function open(url) {
  const headers = {}
  const res = {
    statusCode: 0,
    setHeader(name, value) { headers[name.toLowerCase()] = value },
    end(body = '') { this.body = body },
  }
  await handler({ url, headers: { host: 'www.buddhachat.online' } }, res)
  return { status: res.statusCode, headers, body: res.body }
}

// What the last two rewrites in vercel.json hand over for a public address.
const viaCatchAll = (pathname, query = '') =>
  open(`/api/page-entry?path=${encodeURIComponent(pathname.replace(/^\/+|\/+$/g, ''))}&via=any${query}`)

describe('missing pages answer 404', () => {
  it.each([
    '/nope',
    '/nope/deeper',
    '/en',
    '/zh-hant',
    '/download/nope',
    '/guide',
    '/guides',
    '/guide/nope',
    '/app',
    '/app/onboarding/v2',
    '/joined',
    '/lamps/ABCD2345',
    '/me/settings',
    '/api/nope',
    '/assets/index-gone.js',
    '/share/gone.jpg',
    '/masters/nope',
    '/佛',
    // Vercel tries the static file first, so the missing file name is what reaches the catch-all.
    '/_masters/p/nope/index.html',
    '/dharma/nope/index.html',
    '/apps/en/nope/index.html',
    '/guides/nope/index.html',
  ])('%s', async (pathname) => {
    const page = await viaCatchAll(pathname)
    expect(page.status).toBe(404)
    expect(page.headers['cache-control']).toBe('public, s-maxage=60')
    expect(page.headers['content-type']).toContain('text/html')
    expect(page.body).toContain('找不到页面')
    expect(page.body).toContain('Page not found')
    expect(page.body).toContain('<div id="root"></div>')
  })

  it('stays 404 with tracking or story parameters', async () => {
    expect((await viaCatchAll('/nope', '&ch=poster&utm_source=x')).status).toBe(404)
    expect((await viaCatchAll('/nope', '&story=children-of-scripture')).status).toBe(404)
    expect((await open('/nope')).status).toBe(404)
  })
})

// Every pair of a page name and an address, so a visitor's own ?page= can neither fake nor break a page.
describe('a visitor who adds ?page= or ?path= changes nothing', () => {
  const NAMES = ['home', 'download', 'download-en', 'guide-yuanhui', 'nope', '']

  it.each(['/nope', '/guides/nope', '/s/nope/1', '/assets/gone.js'])('%s stays missing', async (pathname) => {
    for (const name of NAMES) expect((await viaCatchAll(pathname, `&page=${name}`)).status, name).toBe(404)
  })

  it.each(['/me', '/join/ABCD12', '/guide/app-faq', '/download'])('%s stays a page and keeps its own title', async (pathname) => {
    const plain = await viaCatchAll(pathname)
    for (const name of NAMES) {
      const page = await viaCatchAll(pathname, `&page=${name}`)
      expect(page.status, name).toBe(200)
      expect(page.body, name).toBe(plain.body)
    }
  })

  it('a second ?path= can neither fake nor break a page', async () => {
    expect((await viaCatchAll('/nope', '&path=me')).status).toBe(404)
    expect((await viaCatchAll('/me', '&path=nope')).status).toBe(200)
  })

  it('still redirects a wrong case, and never shows our own marker in the address', async () => {
    const page = await viaCatchAll('/Me', '&page=home&ch=a%26b')
    expect(page.status).toBe(308)
    expect(page.headers.location).toBe('/me?page=home&ch=a%26b')
  })

  it('leaves the pages with their own rule alone', async () => {
    for (const page of ['home', 'download', 'download-en', 'guide-yuanhui']) {
      // The rule's own mark stands first; whatever the visitor adds, the page stays.
      for (const extra of ['', '&path=nope', '&via=any', '&via=any&path=nope', '&page=nope&via=any&path=nope']) expect((await open(`/api/page-entry?page=${page}&via=page${extra}`)).status, page + extra).toBe(200)
    }
  })
})

describe('real pages keep answering 200', () => {
  it.each([
    '/index.html',
    '/me',
    '/login',
    '/auth/login',
    '/zentube',
    '/download',
    '/download/en',
    '/download/yuanhui',
    '/guide/yuanhui',
    '/guide/app-faq',
    '/app/onboarding/v1',
    '/join',
    '/join/ABCD12',
    '/lamp',
    '/lamp/ABCD2345',
  ])('%s, with and without a trailing slash', async (pathname) => {
    for (const shown of [pathname, `${pathname}/`]) {
      const page = await viaCatchAll(shown, '&ch=poster')
      expect(page.status, shown).toBe(200)
      expect(page.headers['cache-control']).toBe('public, s-maxage=300, stale-while-revalidate=86400')
      expect(page.body).not.toContain('找不到页面')
      expect((await open(shown)).status, `${shown} opened directly`).toBe(200)
    }
  })

  it.each(['home', 'download', 'download-en', 'guide-yuanhui'])('the dedicated entry page=%s', async (page) => {
    expect((await open(`/api/page-entry?page=${page}`)).status).toBe(200)
    expect((await open(`/api/page-entry?page=${page}&path=anything`)).status).toBe(200)
  })

  it('home with a known or unknown story', async () => {
    expect((await open('/api/page-entry?page=home&story=children-of-scripture')).status).toBe(200)
    expect((await open('/api/page-entry?page=home&story=gone')).status).toBe(200)
  })

  it('a share page keeps its own answers', async () => {
    expect((await viaCatchAll('/s/deed/cien-academy')).status).toBe(200)
    expect((await viaCatchAll('/s/nope/1')).status).toBe(404)
    expect((await viaCatchAll('/s/nope/1')).body).toContain('__BC_SHARE__')
  })
})

describe('addresses that only redirect survive a trailing slash', () => {
  // vercel.json matches these without the slash only; with it they reach the catch-all.
  it.each(['/privacy', '/terms', '/support', '/account-deletion', '/child-safety', '/search', '/yuanhui', '/master/yuanhui'])('%s/', async (pathname) => {
    const page = await viaCatchAll(`${pathname}/`, '&ch=a%26b')
    expect(page.status).toBe(308)
    expect(page.headers.location).toBe(`${pathname}?ch=a%26b`)
  })

  // The rules for these sections do not match a trailing slash either; ids keep their case.
  it.each([
    '/videos/search', '/videos/video/K80t_0eozaK', '/sutra/read/heart', '/music/scene/daily',
    '/video/K80t_0eozaK', '/user/Ab1', '/topics/yuanhui', '/embed/K80t_0eozaK',
  ])('%s/', async (pathname) => {
    const page = await viaCatchAll(`${pathname}/`, '&t=754')
    expect(page.status).toBe(308)
    expect(page.headers.location).toBe(`${pathname}?t=754`)
    // Without the slash another rule answers, so the redirect cannot come back here.
    expect(vercelRuleFor(pathname).rewrite).not.toBe('/api/page-entry?path=:path*&via=any')
  })

  it('never redirects off the site', async () => {
    for (const pathname of ['//evil.example', '/master/..%2f..', '/master/a/b']) {
      const page = await open(`/api/page-entry?path=${encodeURIComponent(pathname)}`)
      expect(page.status, pathname).toBe(404)
      expect(page.headers.location).toBeUndefined()
    }
  })
})

describe('a known address in the wrong case moves to its real one', () => {
  it.each([
    ['/Download', '/download'],
    ['/DOWNLOAD/EN/', '/download/en'],
    ['/Me', '/me'],
    ['/Guide/App-FAQ', '/guide/app-faq'],
    ['/Privacy', '/privacy'],
    ['/Master/YuanHui', '/master/yuanhui'],
    ['/Downloads/Android/Latest.APK', '/downloads/android/latest.apk'],
    ['/Masters', '/masters'],
    ['/_masters/p/Yin-Shun/index.html', '/masters/p/yin-shun'],
    ['/Dharma/EN/XinJing', '/dharma/en/xinjing'],
    ['/dharma/XinJing/index.html', '/dharma/xinjing'],
    ['/Apps/Pocket-Sutras', '/apps/pocket-sutras'],
    ['/Guides/en/Heart-Sutra-Plain-Guide', '/guides/en/heart-sutra-plain-guide'],
    // Codes, ids and everything another site owns keep their case.
    ['/Join/AbCd12', '/join/AbCd12'],
    ['/LAMP/ABCD2345', '/lamp/ABCD2345'],
    ['/S/Video/UwWNDUfyxL9', '/s/video/UwWNDUfyxL9'],
    ['/s/Video/UwWNDUfyxL9', '/s/video/UwWNDUfyxL9'],
    ['/Videos/video/K80t_0eozaK', '/videos/video/K80t_0eozaK'],
    ['/Sutra', '/sutra'],
    ['/Video/K80t', '/video/K80t'],
    ['/Join/佛 1', '/join/%E4%BD%9B%201'],
  ])('%s', async (from, to) => {
    const page = await viaCatchAll(from, '&ch=A%26b')
    expect(page.status).toBe(308)
    expect(page.headers.location).toBe(`${to}?ch=A%26b`)
  })

  it('never answers a redirect to the address it was asked for', async () => {
    const seen = ['/Download', '/Join/AbC', '/LAMP/X', '/S/Video/UwWNDUfyxL9', '/Dharma/Nope', '/Masters/P/Nope', '/Apps/Nope', '/Me/']
    for (const first of seen) {
      const next = (await viaCatchAll(first)).headers.location
      expect(next, first).not.toBe(first)
      expect((await viaCatchAll(next)).headers.location, `${first} -> ${next}`).toBeUndefined()
    }
  })

  it.each(['/Nope', '/EN', '/Guides', '/Me/Settings', '/S/Nope/1', '/Joined/X'])('%s is still missing', async (pathname) => {
    expect((await viaCatchAll(pathname)).status).toBe(404)
  })
})
