import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { ASO_PAGES } from '../../scripts/aso-landing-data.mjs'
import { vercelRuleFor } from '../test/vercelRoute.js'
import { resolveSiteRoute } from './siteRoutes.js'

const CATCH_ALL = '/api/page-entry?path=:path*&via=any'

/** Why a public address is served, or null when it would end on the 404 page. */
function servedBy(pathname) {
  const { redirect, rewrite } = vercelRuleFor(pathname)
  if (redirect) return `redirect ${redirect}`
  if (rewrite !== CATCH_ALL) return rewrite ?? null
  const url = new URL(`https://site.test/api/page-entry?path=${encodeURIComponent(pathname.replace(/^\/+|\/+$/g, ''))}`)
  return resolveSiteRoute(url).found ? 'siteRoutes' : null
}

const locs = (file) => [...readFileSync(file, 'utf8').matchAll(/<loc>([^<]+)<\/loc>/g)]
  .map(([, loc]) => new URL(loc.replaceAll('&amp;', '&')))

// The build writes these three from the same data, after the tests have run.
const hubs = JSON.parse(readFileSync('src/content/dharma-hubs-data.json', 'utf8')).map((hub) => hub.slug)
const people = [...readFileSync('modules/masters-source/shared/masters/people.ts', 'utf8').matchAll(/^ {4}"id": "([^"]+)"/gm)].map(([, id]) => id)
const SITEMAPS = {
  '/sitemap-official.xml': locs('public/sitemap-official.xml').map((url) => url.pathname),
  '/sitemap-aso.xml': ASO_PAGES.flatMap((page) => Object.values(page.paths)),
  '/sitemap-dharma.xml': ['/dharma', '/dharma/zh-hant', '/dharma/en'].flatMap((root) => [`${root}/`, ...hubs.map((slug) => `${root}/${slug}/`)]),
  '/sitemap-masters.xml': ['/masters/', ...people.map((id) => `/masters/p/${id}/`)],
}
// These belong to other sites: their own domains, or paths the rewrites hand over whole.
const isElsewhere = (url) => url.host !== 'www.buddhachat.online' || /^\/(?:videos|sutra|music)\//.test(url.pathname)

describe('every published address is served', () => {
  it('knows every sitemap in the index', () => {
    const listed = locs('public/sitemap.xml').filter((url) => !isElsewhere(url)).map((url) => url.pathname)
    expect(listed.sort()).toEqual(Object.keys(SITEMAPS).sort())
    expect(hubs.length).toBeGreaterThan(60)
    expect(people.length).toBeGreaterThan(60)
  })

  it.each(Object.entries(SITEMAPS))('%s', (_name, pathnames) => {
    const missing = pathnames.flatMap((pathname) => [pathname, pathname.replace(/(.)\/$/, '$1')])
      .filter((pathname) => !servedBy(pathname))
    expect(missing).toEqual([])
  })
})

describe('every route in App.jsx is served', () => {
  const source = readFileSync('src/App.jsx', 'utf8')
  // The navigation links are not routes; everything else that looks like a path is.
  const routing = source.replace(/const STORY_NAV = \{[\s\S]*?\n\}\n/, '')
  const routes = [...new Set([...routing.matchAll(/(['"`])(\/[^'"`\s]*)\1/g)].map((match) => match[2]))]

  it('finds the routes', () => {
    expect(routing).not.toBe(source)
    expect(routes).toEqual(expect.arrayContaining(['/me', '/login', '/zentube', '/download/en', '/guide/app-faq', '/app/onboarding/v1', '/join/', '/lamp/', '/s/']))
  })

  it('is written with plain strings, which is what this test can read', () => {
    expect(routing).not.toMatch(/pathname\s*\.\s*(?:match|search|includes|endsWith|split)\b|\.(?:test|exec)\(\s*pathname/)
  })

  it('serves them all', () => {
    // Share pages answer for themselves, before the list is asked (api/page-entry.js).
    const missing = routes.filter((route) => route !== '/s/')
      .filter((route) => !servedBy(route.length > 1 && route.endsWith('/') ? `${route}ABCD2345` : route))
    expect(missing).toEqual([])
  })
})
