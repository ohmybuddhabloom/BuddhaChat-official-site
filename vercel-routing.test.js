import { readFile } from 'node:fs/promises'
import path from 'node:path'
import process from 'node:process'
import { describe, expect, test, vi } from 'vitest'
import routerHandler from './master-router/api/index.js'
import routing from './master-router/lib/routing.js'

const {
  masterSlugFromHost,
  masterUpstreamUrl,
} = routing

describe('website product routing', () => {
  test('serves Masters PNG figures before the HTML catch-all while preserving reader routes', async () => {
    const config = JSON.parse(await readFile(path.join(process.cwd(), 'vercel.json'), 'utf8'))
    const rewrites = config.rewrites
    const figureRoute = rewrites.findIndex(route => route.source === '/masters/figures/:path*')
    expect(figureRoute).toBeGreaterThan(-1)
    expect(rewrites[figureRoute]).toEqual({
      source: '/masters/figures/:path*',
      destination: '/_masters/figures/:path*',
    })
    // Both HTML fallbacks must come later, or a valid PNG URL would return a page.
    for (const source of ['/:path*/', '/:path*']) {
      expect(figureRoute).toBeLessThan(rewrites.findIndex(route => route.source === source))
    }
    expect(rewrites).toEqual(expect.arrayContaining([
      { source: '/masters', destination: '/_masters/index.html' },
      { source: '/masters/', destination: '/_masters/index.html' },
      { source: '/masters/assets/:path*', destination: '/_masters/assets/:path*' },
      { source: '/:path*', destination: '/api/page-entry?path=:path*&via=any' },
    ]))
  })

  test('首页走构建时生成的 home.html；带 ?story= 的故事页仍由入口函数填分享信息', async () => {
    const config = JSON.parse(await readFile(path.join(process.cwd(), 'vercel.json'), 'utf8'))
    const rewrites = config.rewrites
    const storyRoute = rewrites.findIndex(
      (route) => route.source === '/' && route.has?.[0]?.key === 'story',
    )
    const homeRoute = rewrites.findIndex(
      (route) => route.source === '/' && route.destination === '/home.html',
    )
    expect(rewrites[storyRoute]).toEqual({
      source: '/',
      has: [{ type: 'query', key: 'story' }],
      destination: '/api/page-entry?page=home&via=page',
    })
    expect(homeRoute).toBeGreaterThan(storyRoute)
    expect(rewrites[homeRoute].has).toBeUndefined()
  })

  test('redirects master entry points to their public subdomain', async () => {
    const config = JSON.parse(await readFile(path.join(process.cwd(), 'vercel.json'), 'utf8'))

    expect(config.redirects).toEqual(expect.arrayContaining([
      {
        source: '/master/:slug([a-z0-9-]+)',
        destination: 'https://:slug.buddhachat.online',
        permanent: true,
      },
      {
        source: '/yuanhui',
        destination: 'https://yuanhui.buddhachat.online',
        permanent: true,
      },
    ]))
  })

  test('serves every download entry through the social-card endpoint', async () => {
    const config = JSON.parse(await readFile(path.join(process.cwd(), 'vercel.json'), 'utf8'))

    expect(config.rewrites).toEqual(expect.arrayContaining([
      {
        source: '/download',
        destination: '/api/page-entry?page=download&via=page',
      },
      {
        source: '/download/',
        destination: '/api/page-entry?page=download&via=page',
      },
      {
        source: '/download/yuanhui',
        destination: '/api/page-entry?page=download&via=page',
      },
    ]))
  })

  test('routes APK downloads through the environment-controlled API', async () => {
    const config = JSON.parse(await readFile(path.join(process.cwd(), 'vercel.json'), 'utf8'))

    expect(config.redirects.some(({ destination }) => /music\.buddhachat\.online/.test(destination))).toBe(false)
    expect(config.rewrites).toEqual(expect.arrayContaining([
      {
        source: '/download/android/latest.apk',
        destination: '/api/android-apk',
      },
      {
        source: '/downloads/android/latest.apk',
        destination: '/api/android-apk',
      },
    ]))
  })

  test('serves the Yuanhui guide through the social-card endpoint', async () => {
    const config = JSON.parse(await readFile(path.join(process.cwd(), 'vercel.json'), 'utf8'))

    expect(config.rewrites).toEqual(expect.arrayContaining([
      {
        source: '/guide/yuanhui',
        destination: '/api/page-entry?page=guide-yuanhui&via=page',
      },
      {
        source: '/guide/yuanhui/',
        destination: '/api/page-entry?page=guide-yuanhui&via=page',
      },
    ]))
  })

  test('serves future website routes through the default social-card endpoint', async () => {
    const config = JSON.parse(await readFile(path.join(process.cwd(), 'vercel.json'), 'utf8'))
    const catchAllRewrites = config.rewrites.slice(-2)

    expect(catchAllRewrites).toEqual([
      {
        source: '/:path*/',
        destination: '/api/page-entry?path=:path*&via=any',
      },
      {
        source: '/:path*',
        destination: '/api/page-entry?path=:path*&via=any',
      },
    ])
  })

  test('routes a master subdomain through the dedicated edge project', async () => {
    const config = JSON.parse(
      await readFile(
        path.join(process.cwd(), 'master-router/vercel.json'),
        'utf8',
      ),
    )

    expect(config.rewrites).toEqual(expect.arrayContaining([
      {
        source: '/',
        destination: '/api',
      },
      {
        source: '/videos/:path*',
        destination: 'https://zentube.buddhachat.online/__buddhachat_www/videos/:path*',
      },
    ]))
  })

  test('derives only master slugs and preserves the incoming query', () => {
    expect(masterSlugFromHost('yuanhui.buddhachat.online')).toBe('yuanhui')
    expect(masterSlugFromHost('www.buddhachat.online')).toBeNull()
    expect(masterSlugFromHost('attacker.example')).toBeNull()
    expect(masterUpstreamUrl('yuanhui', '/?embedded=1&lang=zh-TW')).toBe(
      'https://zentube.buddhachat.online/__buddhachat_www/videos/topics/yuanhui?embedded=1&lang=zh-TW',
    )
  })

  test('keeps video under the website videos path', async () => {
    const config = JSON.parse(await readFile(path.join(process.cwd(), 'vercel.json'), 'utf8'))

    expect(config.redirects.some(({ source }) => source === '/videos')).toBe(false)
    expect(config.rewrites).toEqual(expect.arrayContaining([
      {
        source: '/videos',
        destination: 'https://zentube.buddhachat.online/__buddhachat_www/videos/',
      },
      {
        source: '/videos/',
        destination: 'https://zentube.buddhachat.online/__buddhachat_www/videos/',
      },
      {
        source: '/videos/assets/:path*',
        destination: 'https://zentube.buddhachat.online/assets/:path*',
      },
      {
        source: '/videos/locales/:path*',
        destination: 'https://zentube.buddhachat.online/locales/:path*',
      },
      {
        source: '/videos/:path*',
        destination: 'https://zentube.buddhachat.online/__buddhachat_www/videos/:path*',
      },
    ]))
  })

  test('keeps the reader under the website sutra path', async () => {
    const config = JSON.parse(await readFile(path.join(process.cwd(), 'vercel.json'), 'utf8'))

    expect(config.redirects.some(({ source }) => source === '/sutra')).toBe(false)
    expect(config.rewrites).toEqual(expect.arrayContaining([
      {
        source: '/sutra',
        destination: 'https://sutra.buddhachat.online/sutra/',
      },
      {
        source: '/sutra/',
        destination: 'https://sutra.buddhachat.online/sutra/',
      },
      {
        source: '/sutra/:path*',
        destination: 'https://sutra.buddhachat.online/sutra/:path*',
      },
    ]))
  })

  test('keeps music under the website music path', async () => {
    const config = JSON.parse(await readFile(path.join(process.cwd(), 'vercel.json'), 'utf8'))
    const stagingHost = '(?:staging\\.buddhachat\\.online|buddha-chat-official-site-env-staging-chenjunyu-1990s-projects\\.vercel\\.app)'
    const legacyPinnedOrigin = 'https://buddhachat-music-7art93p7l-chenjunyu-1990s-projects.vercel.app'
    const rewriteFor = (host, pathname) => config.rewrites.find((rewrite) => {
      const hostCondition = rewrite.has?.find(({ type }) => type === 'host')
      if (hostCondition && !new RegExp(`^(?:${hostCondition.value})$`).test(host)) {
        return false
      }
      if (rewrite.source.endsWith('/:path*')) {
        const prefix = rewrite.source.slice(0, -'/:path*'.length)
        return pathname.startsWith(`${prefix}/`)
      }
      return rewrite.source === pathname
    })
    const destinationFor = (host, pathname) => {
      const rewrite = rewriteFor(host, pathname)
      if (!rewrite) return null
      if (!rewrite.source.endsWith('/:path*')) return rewrite.destination

      const prefix = rewrite.source.slice(0, -'/:path*'.length)
      const pathRemainder = pathname.slice(prefix.length + 1)
      return rewrite.destination.replace(':path*', pathRemainder)
    }

    expect(config.redirects.some(({ source }) => source === '/music')).toBe(false)
    expect(config.rewrites).toEqual(expect.arrayContaining([
      {
        source: '/music',
        has: [{ type: 'host', value: stagingHost }],
        destination: `${legacyPinnedOrigin}/music/`,
      },
      {
        source: '/music/',
        has: [{ type: 'host', value: stagingHost }],
        destination: `${legacyPinnedOrigin}/music/`,
      },
      {
        source: '/music/:path*',
        has: [{ type: 'host', value: stagingHost }],
        destination: `${legacyPinnedOrigin}/music/:path*`,
      },
      {
        source: '/music',
        destination: 'https://buddhachat-music.vercel.app/music/',
      },
      {
        source: '/music/',
        destination: 'https://buddhachat-music.vercel.app/music/',
      },
      {
        source: '/music/:path*',
        destination: 'https://buddhachat-music.vercel.app/music/:path*',
      },
    ]))

    for (const host of [
      'staging.buddhachat.online',
      'buddha-chat-official-site-env-staging-chenjunyu-1990s-projects.vercel.app',
    ]) {
      expect(destinationFor(host, '/music')).toBe(`${legacyPinnedOrigin}/music/`)
      expect(destinationFor(host, '/music/')).toBe(`${legacyPinnedOrigin}/music/`)
      expect(destinationFor(host, '/music/assets/index.js')).toBe(`${legacyPinnedOrigin}/music/assets/index.js`)
      expect(destinationFor(host, '/music/scene/daily')).toBe(`${legacyPinnedOrigin}/music/scene/daily`)
    }

    expect(destinationFor('www.buddhachat.online', '/music')).toBe('https://buddhachat-music.vercel.app/music/')
    expect(destinationFor('www.buddhachat.online', '/music/assets/index.js')).toBe('https://buddhachat-music.vercel.app/music/assets/index.js')
    expect(destinationFor('www.buddhachat.online', '/')).toBe('/api/page-entry?page=home&via=page')
    expect(destinationFor('www.buddhachat.online', '/api/music/state')).toBe('https://zentube.buddhachat.online/api/music/state')
  })
})

describe('Phase2 versioned music namespace (owner-v2)', () => {
  const NS = 'app137-owner-v2-01dafd9'
  const stageHost = '(?:staging\\.buddhachat\\.online|buddha-chat-official-site-env-staging-chenjunyu-1990s-projects\\.vercel\\.app)'

  test('versioned namespace routes exist, are host-scoped, and precede the legacy /music/:path* rewrite', async () => {
    const config = JSON.parse(await readFile(path.join(process.cwd(), 'vercel.json'), 'utf8'))
    const rw = config.rewrites
    const legacyIdx = rw.findIndex(r => r.source === '/music/:path*' && r.has)
    expect(legacyIdx).toBeGreaterThan(-1)

    const wanted = [
      `/music/${NS}/assets/:path*`,
      `/music/${NS}/local-audio/:path*`,
      `/music/${NS}`,
      `/music/${NS}/`,
      `/music/${NS}/:path*`,
    ]
    for (const source of wanted) {
      const idx = rw.findIndex(r => r.source === source)
      expect(idx, `${source} must exist`).toBeGreaterThan(-1)
      // 必须排在 legacy /music/:path* 之前，否则会被 legacy 先命中
      expect(idx, `${source} must precede legacy /music/:path*`).toBeLessThan(legacyIdx)
      // 必须限定 Stage host，不能外溢到 Production
      expect(rw[idx].has, `${source} must be host-scoped`).toBeTruthy()
      expect(rw[idx].has[0]).toEqual({ type: 'host', value: stageHost })
    }
  })

  test('the 1.3.7 App namespace follows the music Staging environment, not a frozen deployment', async () => {
    // A frozen deployment kept music fixes merged to music staging (e.g. following the App's
    // 简/繁 language) from ever reaching the App. The legacy v1 pin below stays frozen.
    const config = JSON.parse(await readFile(path.join(process.cwd(), 'vercel.json'), 'utf8'))
    const stagingMusic = `https://buddhachat-music-env-staging-chenjunyu-1990s-projects.vercel.app/music/${NS}`
    // Only the Staging-host rules follow music Staging; the host-less rules serve Production.
    const routes = config.rewrites.filter(r => r.source.startsWith(`/music/${NS}`) && r.has)
    expect(routes.length).toBe(5)
    for (const route of routes) expect(route.destination.startsWith(stagingMusic), route.source).toBe(true)
  })

  test('legacy v1 pin and production fallbacks stay unchanged', async () => {
    const config = JSON.parse(await readFile(path.join(process.cwd(), 'vercel.json'), 'utf8'))
    const rw = config.rewrites
    const legacyHost = rw.find(r => r.source === '/music/:path*' && r.has)
    expect(legacyHost.destination).toBe('https://buddhachat-music-7art93p7l-chenjunyu-1990s-projects.vercel.app/music/:path*')
    // 生产回落仍指向稳定 music 域，且不带 host 限定
    const prod = rw.filter(r => r.source === '/music/:path*' && !r.has)
    expect(prod.length).toBe(1)
    expect(prod[0].destination).toBe('https://buddhachat-music.vercel.app/music/:path*')
  })
})

describe('App 1.3.7 music page', () => {
  test('routes the versioned native music path, including its trailing slash, to the music project before any catch-all', async () => {
    const config = JSON.parse(await readFile(path.join(process.cwd(), 'vercel.json'), 'utf8'))
    const productionIndex = (source) => config.rewrites.findIndex((rule) => rule.source === source && !rule.has)
    const root = config.rewrites.find((rule) => rule.source === '/music/app137-owner-v2-01dafd9/' && !rule.has)

    expect(root).toEqual({
      source: '/music/app137-owner-v2-01dafd9/',
      destination: 'https://buddhachat-music.vercel.app/music/app137-owner-v2-01dafd9/',
    })
    expect(root.has).toBeUndefined()
    const prodIndex = config.rewrites.indexOf(root)
    expect(prodIndex).toBeLessThan(config.rewrites.findIndex((rule) => rule.source === '/music/:path*' && !rule.has))
    expect(prodIndex).toBeLessThan(productionIndex('/:path*'))
  })
})

describe('go smart link proxy', () => {
  test('hands a smart link redirect to the visitor instead of following it', async () => {
    const location = 'https://www.buddhachat.online/download?ch=video-share'
    const fetchMock = vi.fn(async () => new Response(null, { status: 302, headers: { location, 'cache-control': 'no-store' } }))
    vi.stubGlobal('fetch', fetchMock)
    const headers = {}
    const response = {
      statusCode: 0,
      sent: undefined,
      setHeader(key, value) { headers[key] = value },
      status(code) { this.statusCode = code; return this },
      send(body) { this.sent = body; return this },
    }
    try {
      await routerHandler({
        method: 'GET',
        url: '/l/video?itemId=topic%3A19',
        headers: { host: 'go.buddhachat.online', 'user-agent': 'iPhone' },
      }, response)
    } finally {
      vi.unstubAllGlobals()
    }
    expect(fetchMock.mock.calls[0][1].redirect).toBe('manual')
    expect(fetchMock.mock.calls[0][0]).toMatch(/\/l\/video\?itemId=topic%3A19$/)
    expect(response.statusCode).toBe(302)
    expect(headers.location).toBe(location)
  })
})

describe('account API forwards', () => {
  test('sends versioned reader sync and music state to the video site before the page fallback', async () => {
    const config = JSON.parse(await readFile(path.join(process.cwd(), 'vercel.json'), 'utf8'))
    const index = source => config.rewrites.findIndex(rule => rule.source === source && !rule.has)
    for (const [source, destination] of [
      ['/api/reader-sync/:path*', 'https://zentube.buddhachat.online/api/reader-sync/:path*'],
      ['/api/music/:path*', 'https://zentube.buddhachat.online/api/music/:path*'],
    ]) {
      expect(index(source)).toBeGreaterThanOrEqual(0)
      expect(config.rewrites[index(source)].destination).toBe(destination)
      expect(index(source)).toBeLessThan(index('/:path*/'))
    }
  })
})

describe('App 1.3.7 music page', () => {
  test('routes the versioned native music path, including its trailing slash, to the music project before any catch-all', async () => {
    const config = JSON.parse(await readFile(path.join(process.cwd(), 'vercel.json'), 'utf8'))
    const sources = config.rewrites.map((rule) => rule.source)
    const root = config.rewrites.find((rule) => rule.source === '/music/app137-owner-v2-01dafd9/' && !rule.has)

    expect(root).toEqual({
      source: '/music/app137-owner-v2-01dafd9/',
      destination: 'https://buddhachat-music.vercel.app/music/app137-owner-v2-01dafd9/',
    })
    expect(root.has).toBeUndefined()
    expect(sources.indexOf('/music/app137-owner-v2-01dafd9/')).toBeLessThan(sources.indexOf('/music/:path*'))
    expect(sources.indexOf('/music/app137-owner-v2-01dafd9/')).toBeLessThan(sources.indexOf('/:path*'))
  })
})

describe('ASO pSEO static landing pages (/apps and /guides)', () => {
  test('serves /apps/* and /guides/* static SSR pages before the catch-all SPA fallback', async () => {
    const config = JSON.parse(await readFile(path.join(process.cwd(), 'vercel.json'), 'utf8'))
    const rewrites = config.rewrites
    const catchAllSlashIdx = rewrites.findIndex((r) => r.source === '/:path*/')
    const catchAllIdx = rewrites.findIndex((r) => r.source === '/:path*')
    expect(catchAllSlashIdx).toBeGreaterThan(-1)
    expect(catchAllIdx).toBeGreaterThan(-1)

    const expectedRoutes = [
      ['/apps', '/apps/index.html'],
      ['/apps/', '/apps/index.html'],
      ['/apps/zh-hant', '/apps/zh-hant/index.html'],
      ['/apps/zh-hant/', '/apps/zh-hant/index.html'],
      ['/apps/en', '/apps/en/index.html'],
      ['/apps/en/', '/apps/en/index.html'],
      ['/apps/zh-hant/:slug', '/apps/zh-hant/:slug/index.html'],
      ['/apps/zh-hant/:slug/', '/apps/zh-hant/:slug/index.html'],
      ['/apps/en/:slug', '/apps/en/:slug/index.html'],
      ['/apps/en/:slug/', '/apps/en/:slug/index.html'],
      ['/apps/:slug', '/apps/:slug/index.html'],
      ['/apps/:slug/', '/apps/:slug/index.html'],
      ['/guides/zh-hant/:slug', '/guides/zh-hant/:slug/index.html'],
      ['/guides/zh-hant/:slug/', '/guides/zh-hant/:slug/index.html'],
      ['/guides/en/:slug', '/guides/en/:slug/index.html'],
      ['/guides/en/:slug/', '/guides/en/:slug/index.html'],
      ['/guides/:slug', '/guides/:slug/index.html'],
      ['/guides/:slug/', '/guides/:slug/index.html'],
    ]

    for (const [source, destination] of expectedRoutes) {
      const idx = rewrites.findIndex((r) => r.source === source && !r.has)
      expect(idx, `${source} must exist`).toBeGreaterThan(-1)
      expect(rewrites[idx].destination).toBe(destination)
      expect(idx, `${source} must precede /:path*/`).toBeLessThan(catchAllSlashIdx)
      expect(idx, `${source} must precede /:path*`).toBeLessThan(catchAllIdx)
    }

    // Specific locale subpaths must precede generic /:slug rules.
    const idxOf = (src) => rewrites.findIndex((r) => r.source === src && !r.has)
    expect(idxOf('/apps/zh-hant/:slug')).toBeLessThan(idxOf('/apps/:slug'))
    expect(idxOf('/apps/en/:slug')).toBeLessThan(idxOf('/apps/:slug'))
    expect(idxOf('/guides/zh-hant/:slug')).toBeLessThan(idxOf('/guides/:slug'))
    expect(idxOf('/guides/en/:slug')).toBeLessThan(idxOf('/guides/:slug'))
  })

  test('blocks indexing on staging hosts and disallows /videos/auth/ crawl waste in production robots.txt', async () => {
    const config = JSON.parse(await readFile(path.join(process.cwd(), 'vercel.json'), 'utf8'))
    const stagingNoindex = config.headers.find(
      (h) => h.source === '/(.*)' && h.has?.some((c) => c.type === 'host' && c.value.includes('staging\\.buddhachat\\.online')),
    )
    expect(stagingNoindex).toBeTruthy()
    expect(stagingNoindex.headers).toEqual(expect.arrayContaining([
      { key: 'X-Robots-Tag', value: 'noindex, nofollow' },
    ]))

    const stagingRobotsRewrite = config.rewrites.find(
      (r) => r.source === '/robots.txt' && r.destination === '/robots-staging.txt',
    )
    expect(stagingRobotsRewrite).toBeTruthy()
    expect(stagingRobotsRewrite.has).toEqual(expect.arrayContaining([
      expect.objectContaining({ type: 'host' }),
    ]))

    const stagingRobots = await readFile(path.join(process.cwd(), 'public', 'robots-staging.txt'), 'utf8')
    expect(stagingRobots).toContain('Disallow: /')

    const prodRobots = await readFile(path.join(process.cwd(), 'public', 'robots.txt'), 'utf8')
    expect(prodRobots).toContain('Disallow: /videos/auth/')
    expect(prodRobots).toContain('Disallow: /videos/api/')
  })
})
