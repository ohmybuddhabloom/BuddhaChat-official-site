import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const pages = ['privacy.html', 'terms.html', 'account-deletion.html']

describe('legal social metadata', () => {
  it.each(pages)('%s has one complete card', (page) => {
    const html = readFileSync(
      path.join(process.cwd(), 'legal-site', page),
      'utf8',
    )

    expect(html.match(/property="og:title"/g)).toHaveLength(1)
    expect(html.match(/rel="canonical"/g)).toHaveLength(1)
    expect(html).toContain('property="og:image:width" content="1200"')
    expect(html).toContain('property="og:image:height" content="630"')
    expect(html).toContain('property="og:image:alt"')
    expect(html).not.toMatch(/vercel\.app|zentube/)
  })
})

describe('community translation terms', () => {
  it('tells people their Community messages are translated by MiniMax', () => {
    const html = readFileSync(path.join(process.cwd(), 'legal-site', 'terms.html'), 'utf8')
    const section = html.slice(html.indexOf('9. Community Guidelines'), html.indexOf('10. Child Safety'))
    expect(section).toContain('sent to MiniMax, our translation provider')
    expect(section).toContain('Only the message text is sent')
    expect(html).toContain('Effective Date: November 4, 2026')
  })
})

describe('community translation privacy', () => {
  it('says Community messages may be translated when sent or opened, not only on request', () => {
    const html = readFileSync(path.join(process.cwd(), 'legal-site', 'privacy.html'), 'utf8')
    expect(html).toContain("Translating Community messages into each reader's language")
    expect(html).toContain('may be translated when it is sent or when it is opened')
    expect(html).not.toContain('when you choose to view a translation')
    expect(html).toContain('Effective Date: December 22, 2026')
    expect(html).toContain('Apple\'s Search Ads attribution token and send it to RevenueCat')
    expect(html).toContain('never use your spiritual preferences, prayers, readings, or Ask conversations for ad targeting')
  })
})
