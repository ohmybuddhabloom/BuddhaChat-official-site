import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises'
import { readFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import * as fc from 'fast-check'
import { afterEach, describe, expect, it } from 'vitest'

import { LANDING_SECTIONS, LANDING_TAG, addLandingAnalytics, buildLandingAnalytics } from './add-landing-analytics.mjs'

describe('landing page counter in the build', () => {
  let root
  afterEach(() => root && rm(root, { recursive: true, force: true }))

  it('adds the tag once, right before the end of the page, and changes nothing else', () => {
    fc.assert(fc.property(fc.string(), fc.string(), (body, tail) => {
      fc.pre(!`${body}${tail}`.includes('</body>'))
      const page = `${body}</body>${tail}`
      const built = addLandingAnalytics(page)
      expect(built.replace(`${LANDING_TAG}\n`, () => '')).toBe(page)
      expect(built.indexOf(LANDING_TAG)).toBe(body.length)
      expect(addLandingAnalytics(built)).toBe(built)
    }))
    expect(() => addLandingAnalytics('<p>')).toThrow()
  })

  it('covers every page of every section and ships files that import only each other', async () => {
    root = await mkdtemp(path.join(os.tmpdir(), 'landing-'))
    await mkdir(path.join(root, 'src/lib'), { recursive: true })
    for (const file of ['analytics.js', 'landingAnalytics.js']) {
      await writeFile(path.join(root, 'src/lib', file), await readFile(path.join(process.cwd(), 'src/lib', file)))
    }
    for (const section of LANDING_SECTIONS) {
      await mkdir(path.join(root, 'dist', section, 'en/x'), { recursive: true })
      for (const name of ['index.html', 'en/x/index.html']) await writeFile(path.join(root, 'dist', section, name), '<body></body>')
    }

    expect(await buildLandingAnalytics(root)).toBe(LANDING_SECTIONS.length * 2)
    for (const section of LANDING_SECTIONS) {
      expect(await readFile(path.join(root, 'dist', section, 'en/x/index.html'), 'utf8')).toContain(LANDING_TAG)
    }
    const shipped = await readdir(path.join(root, 'dist/landing'))
    for (const file of shipped) {
      const source = await readFile(path.join(root, 'dist/landing', file), 'utf8')
      expect(source).not.toContain('import.meta')
      for (const [, target] of source.matchAll(/from '([^']+)'/g)) expect(shipped).toContain(target.replace('./', ''))
    }
  })
})

describe('search engines in the report', () => {
  const sql = readFileSync('sql/reports/search-download-clicks.sql', 'utf8')
  const isSearch = (referrer) => new RegExp(sql.match(/referrer ~ '([^']+)'/)[1]).test(referrer)

  it.each([
    'https://www.google.com/', 'https://google.com/', 'https://www.google.co.nz/', 'https://www.google.com.hk/', 'https://www.google.de/',
    'https://www.bing.com/', 'https://cn.bing.com/search', 'https://www.baidu.com/link', 'https://m.baidu.com/', 'https://www.sogou.com/link',
    'https://www.so.com/link', 'https://m.sm.cn/s', 'https://duckduckgo.com/', 'https://search.yahoo.com/', 'https://tw.search.yahoo.com/',
    'https://yandex.ru/', 'https://www.ecosia.org/', 'https://search.brave.com/', 'android-app://com.google.android.googlequicksearchbox',
  ])('counts %s', (referrer) => expect(isSearch(referrer)).toBe(true))

  it.each([
    'https://accounts.google.com/', 'https://mail.google.com/', 'https://gemini.google.com/', 'https://play.google.com/store', 'https://chatgpt.com/',
    'https://www.buddhachat.online/sutra/', 'https://yuanhui.buddhachat.online/', 'https://google.evil.com/', 'https://notbing.com/', 'https://also.com/',
    'https://mail.yahoo.com/', 'https://example.com/https://www.google.com/', 'android-app://com.google.android.gm', 'null/', '',
  ])('does not count %s', (referrer) => expect(isSearch(referrer)).toBe(false))

  it('never counts another domain that only mentions a search engine', () => {
    fc.assert(fc.property(
      fc.constantFrom('google.com', 'bing.com', 'baidu.com', 'so.com'), fc.stringMatching(/^[a-z]{3,12}$/),
      (engine, word) => {
        for (const bad of [`https://${engine}.${word}.net/`, `https://${word}${engine}/`, `https://${word}.net/${engine}/`]) {
          expect(isSearch(bad), bad).toBe(false)
        }
      },
    ))
  })
})
