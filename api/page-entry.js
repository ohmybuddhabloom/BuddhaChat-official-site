import { readFile } from 'node:fs/promises'
import path from 'node:path'
import process from 'node:process'
import { SACRED_STORIES_BY_SLUG } from '../src/content/sacredStories.js'
import { readSharePath, readShareParams, SHARE_HOST_HEADER, shareEnvironmentFor, shareLinks } from '../src/lib/sharePage.js'
import { dropVisitorPage, resolveSiteRoute } from '../src/lib/siteRoutes.js'
import { getPublicOrigin, PUBLIC_ORIGINS } from './_lib/public-origin.js'
import { loadShareContent, shareCardUrl, sharePosterUrl } from './_lib/shareContent.js'

const ORIGIN = 'https://www.buddhachat.online'
const SITE_NAME = 'BuddhaChat'
const DEFAULT_TITLE = 'BuddhaChat｜一念连接，万法相伴'
const DEFAULT_DESCRIPTION =
  '佛经全文、白话解释、大师朗读、法师开示视频与冥想佛乐，在 BuddhaChat 一站连接。'

// The home page text is English, so search engines get an English title and description; the share
// card keeps the site-wide Chinese slogan above.
const HOME_TITLE = 'BuddhaChat: Dharma Talks, Sutras & Daily Practice'
const HOME_DESCRIPTION =
  'BuddhaChat brings Dharma talks, sutra reading, Buddhist music, daily practice and an AI companion together in one app for iOS and Android.'

const STORY_IMAGES = {
  'children-of-scripture': '/share/children-of-scripture-card-v1.jpg',
  'journey-of-amethyst': '/share/journey-of-amethyst-card-v1.jpg',
  'a-life-in-thangka': '/share/a-life-in-thangka-card-v1.jpg',
}

const escapeHtml = (value) =>
  String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')

const absoluteUrl = (pathname) => new URL(pathname, ORIGIN).toString()

const PUBLISHER = { '@type': 'Organization', name: SITE_NAME, url: ORIGIN }

const buildAppsJsonLd = (isEnglish) =>
  JSON.stringify([
    {
      name: SITE_NAME,
      applicationCategory: 'LifestyleApplication',
      url: `${ORIGIN}${isEnglish ? '/download/en' : '/download'}`,
      appStore: 'https://apps.apple.com/app/id6762049050',
      googlePlay: 'https://play.google.com/store/apps/details?id=com.chriskevin.buddhachat',
    },
    {
      name: isEnglish ? 'Mind at Rest: Zen Meditation' : '息心冥想',
      applicationCategory: 'HealthApplication',
      appStore: 'https://apps.apple.com/app/id6843915535',
      googlePlay: 'https://play.google.com/store/apps/details?id=online.buddhachat.xixin',
    },
    {
      name: isEnglish ? 'Pocket Sutras: Buddhist Texts' : '随身典籍',
      applicationCategory: 'ReferenceApplication',
      appStore: 'https://apps.apple.com/app/id6843914861',
      googlePlay: 'https://play.google.com/store/apps/details?id=online.buddhachat.classics',
    },
  ].map(({ appStore, googlePlay, url = appStore, ...app }) => ({
    '@context': 'https://schema.org',
    '@type': 'SoftwareApplication',
    ...app,
    url,
    operatingSystem: 'iOS, Android',
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
    installUrl: [appStore, googlePlay],
    publisher: PUBLISHER,
  }))).replace(/</g, '\\u003c')

const isDownloadPage = (url) =>
  url.searchParams.get('page') === 'download' ||
  url.pathname === '/download' ||
  url.pathname === '/download/' ||
  url.pathname === '/download/yuanhui'

const isEnglishDownloadPage = (url) =>
  url.searchParams.get('page') === 'download-en' ||
  url.pathname === '/download/en' ||
  url.searchParams.get('path') === 'download/en'

const isJoinInvitePage = (url) => {
  const rewrittenPath = url.searchParams.get('path')?.trim()
  const sourcePath = rewrittenPath ? `/${rewrittenPath.replace(/^\/+/, '')}` : url.pathname
  return sourcePath === '/join' || sourcePath.startsWith('/join/')
}

const isLampInvitePage = (url) => {
  const rewrittenPath = url.searchParams.get('path')?.trim()
  const sourcePath = rewrittenPath ? `/${rewrittenPath.replace(/^\/+/, '')}` : url.pathname
  return sourcePath === '/lamp' || sourcePath.startsWith('/lamp/')
}

const isHomePage = (url) =>
  url.pathname === '/api/page-entry' ? url.searchParams.get('page') === 'home' : url.pathname === '/'

const isAppFaqGuidePage = (url) =>
  /^\/?guide\/app-faq\/?$/.test(url.searchParams.get('path')?.trim() || url.pathname)

const isYuanhuiGuidePage = (url) =>
  url.searchParams.get('page') === 'guide-yuanhui' ||
  url.pathname === '/guide/yuanhui' ||
  url.pathname === '/guide/yuanhui/'

const canonicalPathFromUrl = (url) => {
  const rewrittenPath = url.searchParams.get('path')?.trim()
  const isInternalHomeEntry =
    url.pathname === '/api/page-entry' &&
    url.searchParams.get('page') === 'home'

  if (isInternalHomeEntry) {
    return `${ORIGIN}/`
  }

  const sourcePath = rewrittenPath
    ? `/${rewrittenPath.replace(/^\/+/, '')}`
    : url.pathname
  const normalizedUrl = new URL(sourcePath || '/', ORIGIN)
  const normalizedPath =
    normalizedUrl.pathname === '/'
      ? '/'
      : normalizedUrl.pathname.replace(/\/+$/, '')

  return `${ORIGIN}${normalizedPath}`
}

const renderStorySsrHtml = (story) => {
  const blocksHtml = (story.blocks || [])
    .map((block) => {
      if (block.type === 'heading' && block.text) {
        return `<h2>${escapeHtml(block.text)}</h2>`
      }
      if (block.type === 'paragraph' && block.text) {
        return `<p>${escapeHtml(block.text)}</p>`
      }
      return ''
    })
    .filter(Boolean)
    .join('')
  const metaParts = [story.kicker, story.location].filter(Boolean).map(escapeHtml).join(' · ')
  return `<main id="official-ssr-content" style="max-width:760px;margin:24px auto;padding:0 16px;line-height:1.8"><article><header>${metaParts ? `<p>${metaParts}</p>` : ''}<h1>${escapeHtml(story.title)}</h1>${story.lead ? `<p>${escapeHtml(story.lead)}</p>` : ''}</header>${blocksHtml}<p><a href="/">Back to BuddhaChat</a></p></article></main>`
}

const buildStoryJsonLd = (story, canonicalUrl, imageUrl) => {
  const plainBody = (story.blocks || [])
    .filter((b) => (b.type === 'heading' || b.type === 'paragraph') && b.text)
    .map((b) => b.text.trim())
    .join('\n\n')
  return JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: story.title,
    name: story.title,
    description: story.summary,
    image: imageUrl,
    inLanguage: 'en',
    articleSection: story.kicker || 'BuddhaChat Chronicles',
    datePublished: story.publishedAt || '2026-01-01',
    author: {
      '@type': 'Organization',
      name: 'BuddhaChat Editorial',
      url: ORIGIN,
    },
    wordCount: plainBody ? plainBody.split(/\s+/).length : undefined,
    articleBody: plainBody ? plainBody.slice(0, 8000) : undefined,
    publisher: {
      '@type': 'Organization',
      name: SITE_NAME,
      url: ORIGIN,
    },
    mainEntityOfPage: canonicalUrl,
  }).replace(/</g, '\\u003c')
}

export function getPageMeta(url) {
  const storySlug = url.searchParams.get('story')?.trim()
  const story = storySlug ? SACRED_STORIES_BY_SLUG[storySlug] : null

  if (story) {
    const canonicalUrl = `${ORIGIN}/?story=${encodeURIComponent(story.slug)}`
    const imageUrl = absoluteUrl(STORY_IMAGES[story.slug])
    return {
      title: story.title,
      description: story.summary,
      canonicalUrl,
      imageUrl,
      type: 'article',
      locale: 'en_US',
      jsonLd: buildStoryJsonLd(story, canonicalUrl, imageUrl),
      ssrBodyHtml: renderStorySsrHtml(story),
    }
  }

  if (isEnglishDownloadPage(url)) {
    return {
      title: 'Download BuddhaChat | One Mindful Connection, Boundless Dharma by Your Side',
      description:
        'Scriptures, Dharma talks, meditation music, and daily practice—all together in BuddhaChat.',
      canonicalUrl: `${ORIGIN}/download/en`,
      imageUrl: absoluteUrl('/share/download-card-v1.jpg'),
      type: 'website',
      locale: 'en_US',
      appsJsonLd: buildAppsJsonLd(true),
      hreflangLinks: [
        { hreflang: 'zh-Hans', href: `${ORIGIN}/download` },
        { hreflang: 'en', href: `${ORIGIN}/download/en` },
        { hreflang: 'x-default', href: `${ORIGIN}/download` },
      ],
      ssrBodyHtml:
        '<main id="official-ssr-content" style="max-width:760px;margin:24px auto;padding:0 16px;line-height:1.8"><article><h1>Download BuddhaChat</h1><p>BuddhaChat brings together Buddhist scriptures, verified Dharma talks from living masters, meditation music, and daily practice in one calm app for iOS and Android.</p><ul><li><a href="/sutra/">Buddhist Scripture Library</a></li><li><a href="/videos/">Master Dharma Talks</a></li><li><a href="/music/">Meditation Music</a></li><li><a href="/masters/">Masters Directory</a></li></ul></article></main>',
    }
  }

  if (isDownloadPage(url)) {
    return {
      title: '下载 BuddhaChat｜一念连接，万法相伴',
      description:
        '经书、法师开示视频、冥想佛乐与每日修行，一站汇聚在 BuddhaChat。',
      canonicalUrl: `${ORIGIN}/download`,
      imageUrl: absoluteUrl('/share/download-card-v1.jpg'),
      type: 'website',
      htmlLang: 'zh-Hans',
      appsJsonLd: buildAppsJsonLd(false),
      hreflangLinks: [
        { hreflang: 'zh-Hans', href: `${ORIGIN}/download` },
        { hreflang: 'en', href: `${ORIGIN}/download/en` },
        { hreflang: 'x-default', href: `${ORIGIN}/download` },
      ],
      ssrBodyHtml:
        '<main id="official-ssr-content" style="max-width:760px;margin:24px auto;padding:0 16px;line-height:1.8"><article><h1>下载 BuddhaChat App</h1><p>BuddhaChat 汇聚在线佛经全文与白话解说、真实法师开示视频、数字禅房佛乐与每日静修工具，支持 iOS 与 Android 官方客户端下载。</p><ul><li><a href="/sutra/">在线佛典大全</a></li><li><a href="/videos/">法师开示视频</a></li><li><a href="/music/">佛乐与冥想</a></li><li><a href="/masters/">法师与名家典藏</a></li></ul></article></main>',
    }
  }

  if (isJoinInvitePage(url)) {
    // Invite links are mostly forwarded in WeChat: the card should say what it is, and must not
    // index one canonical page per invite code.
    return {
      title: '道场邀请｜一起在 BuddhaChat 共修',
      description: '有同修邀请你加入 BuddhaChat 道场，一起念诵、打卡、交流。',
      canonicalUrl: `${ORIGIN}/download`,
      imageUrl: absoluteUrl('/share/download-card-v1.jpg'),
      type: 'website',
    }
  }

  if (isLampInvitePage(url)) {
    // 传灯 links are forwarded in WeChat (Owner 2026-11-22): the card names the lamp, not one page per code.
    return {
      title: '一位师兄为你点亮了一盏灯｜BuddhaChat',
      description: '诸恶莫作，众善奉行，自净其意，是诸佛教。千余位法师的开示，十二种语言，分文不取。',
      canonicalUrl: `${ORIGIN}/download`,
      imageUrl: absoluteUrl('/share/lamp-card-v1.jpg'),
      type: 'website',
    }
  }

  if (isYuanhuiGuidePage(url)) {
    return {
      title: 'BuddhaChat 手机端使用指南｜从扫码到源慧法师专区',
      description:
        '从官方下载、安装和首次使用，到每日修行及进入源慧法师专区，跟着指南一步一步完成。',
      canonicalUrl: `${ORIGIN}/guide/yuanhui`,
      imageUrl: absoluteUrl('/share/download-card-v1.jpg'),
      type: 'article',
      htmlLang: 'zh-Hans',
      ssrBodyHtml:
        '<main id="official-ssr-content" style="max-width:760px;margin:24px auto;padding:0 16px;line-height:1.8"><article><h1>BuddhaChat 手机端使用指南：从扫码下载到源慧法师专区</h1><p>本指南介绍如何通过官方渠道下载安装 BuddhaChat App、完成首次引导与日常修行，并直达源慧法师开示视频与问答文章专区。</p><p><a href="/download">前往官方下载页</a> · <a href="https://yuanhui.buddhachat.online/">进入源慧法师主页</a></p></article></main>',
    }
  }

  const siteMeta = {
    title: DEFAULT_TITLE,
    description: DEFAULT_DESCRIPTION,
    canonicalUrl: canonicalPathFromUrl(url),
    imageUrl: absoluteUrl('/share/official-card-v1.jpg'),
    type: 'website',
  }

  if (isHomePage(url)) {
    return {
      ...siteMeta,
      title: HOME_TITLE,
      description: HOME_DESCRIPTION,
      shareTitle: DEFAULT_TITLE,
      shareDescription: DEFAULT_DESCRIPTION,
      appsJsonLd: buildAppsJsonLd(true),
    }
  }

  if (isAppFaqGuidePage(url)) return { ...siteMeta, htmlLang: 'zh-Hans' }

  return siteMeta
}

const stripExistingMeta = (head) =>
  head
    .replace(/<title>[\s\S]*?<\/title>/i, '')
    .replace(/\s*<meta\s+name="description"[^>]*>\s*/gi, '')
    .replace(/\s*<link\s+rel="canonical"[^>]*>\s*/gi, '')
    .replace(/\s*<meta\s+property="og:[^"]+"[^>]*>\s*/gi, '')
    .replace(/\s*<meta\s+name="twitter:[^"]+"[^>]*>\s*/gi, '')

export function injectPageMeta(html, meta) {
  const title = escapeHtml(meta.title)
  const description = escapeHtml(meta.description)
  const shareTitle = escapeHtml(meta.shareTitle ?? meta.title)
  const shareDescription = escapeHtml(meta.shareDescription ?? meta.description)
  const canonicalUrl = escapeHtml(meta.canonicalUrl)
  const imageUrl = escapeHtml(meta.imageUrl)
  const hreflangTags = Array.isArray(meta.hreflangLinks)
    ? meta.hreflangLinks
        .map(
          (item) =>
            `\n    <link rel="alternate" hreflang="${escapeHtml(item.hreflang)}" href="${escapeHtml(item.href)}" />`,
        )
        .join('')
    : ''
  const jsonLdTag = meta.jsonLd
    ? `\n    <script type="application/ld+json">${meta.jsonLd}</script>`
    : ''
  const appsJsonLdTag = meta.appsJsonLd
    ? `\n    <script type="application/ld+json">${meta.appsJsonLd}</script>`
    : ''
  const ssrStyleTag = meta.ssrBodyHtml
    ? '\n    <style>#root:not(:empty)+#official-ssr-content{display:none}</style>'
    : ''
  const tags = `
    <title>${title}</title>
    <meta name="description" content="${description}" />
    <link rel="canonical" href="${canonicalUrl}" />${hreflangTags}
    <meta property="og:title" content="${shareTitle}" />
    <meta property="og:description" content="${shareDescription}" />
    <meta property="og:type" content="${escapeHtml(meta.type)}" />
    <meta property="og:url" content="${canonicalUrl}" />
    <meta property="og:site_name" content="${SITE_NAME}" />
    <meta property="og:locale" content="${escapeHtml(meta.locale ?? 'zh_CN')}" />
    <meta property="og:image" content="${imageUrl}" />
    <meta property="og:image:url" content="${imageUrl}" />
    <meta property="og:image:secure_url" content="${imageUrl}" />
    <meta property="og:image:type" content="image/jpeg" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta property="og:image:alt" content="${shareTitle}" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${shareTitle}" />
    <meta name="twitter:description" content="${shareDescription}" />
    <meta name="twitter:image" content="${imageUrl}" />
    <meta name="twitter:image:alt" content="${shareTitle}" />${jsonLdTag}${appsJsonLdTag}${ssrStyleTag}`

  let rendered = html.replace(/<head>([\s\S]*?)<\/head>/i, (_match, head) => {
    const cleanHead = meta.jsonLd
      ? stripExistingMeta(head).replace(
          /\s*<script\s+type="application\/ld\+json"[^>]*>[\s\S]*?<\/script>\s*/gi,
          '',
        )
      : stripExistingMeta(head)
    return `<head>${tags}${cleanHead}</head>`
  })
  if (meta.htmlLang) {
    rendered = rendered.replace(/(<html\b[^>]*\blang=")[^"]*"/i, `$1${meta.htmlLang}"`)
  }
  if (meta.ssrBodyHtml) {
    rendered = rendered.replace(
      /<div\s+id="root"><\/div>/i,
      () => `<div id="root"></div>${meta.ssrBodyHtml}`,
    )
  }
  return rendered
}

const SHARE_LOCALES = { 'zh-Hans': 'zh_CN', 'zh-Hant': 'zh_TW', en: 'en_US' }

/**
 * Share pages arrive only through the site-wide catch-all rewrite (`?path=s/...`) or directly. A
 * dedicated page (download, guides) carries `page=` and must never be taken over by a query value.
 */
const sharePathOf = (url) => {
  if (url.searchParams.has('page')) return null
  const rewritten = url.searchParams.getAll('path')
  if (rewritten.length > 1) return null
  if (rewritten.length === 1) return `/${rewritten[0].trim().replace(/^\/+/, '')}`
  return url.pathname
}

const SHARE_PARAM_KEYS = ['r', 'ch', 'h', 'i', 'l']

/**
 * 1.4.5 share pages, /s/<type>/<id>: the card a chat app shows comes from the content itself, and the
 * page receives the same content so it renders without a second request. A missing item answers 404
 * with the plain site card; an unreachable source still answers the page, which then explains itself.
 */
export async function getSharePage(url, environmentName, fetcher = fetch, shareHost = null) {
  const sourcePath = sharePathOf(url)
  if (!sourcePath?.startsWith('/s/')) return null
  const env = shareEnvironmentFor(environmentName, shareHost)
  const share = readSharePath(sourcePath)
  if (share?.asset) return null
  const params = readShareParams(url.search)
  if (!share) {
    // An unknown type or a malformed id is a missing page, not a temporary failure.
    return {
      status: 404,
      cache: 'public, s-maxage=60',
      meta: { title: DEFAULT_TITLE, description: DEFAULT_DESCRIPTION, canonicalUrl: `${env.site}/download`, imageUrl: `${env.site}/share/official-card-v1.jpg`, type: 'website' },
      data: { state: 'missing', params, links: { downloadUrl: `${env.site}/download` } },
    }
  }
  const links = shareLinks(env, share.type, share.id, params)
  links.cardUrl = shareCardUrl(links.canonical)
  links.posterUrl = sharePosterUrl(links.page)
  // The scripture reader already owns a share page with its own card; the share values travel along.
  if (share.type === 'sutra') {
    const target = new URL(`${env.site}/sutra/s/${encodeURIComponent(share.id)}`)
    for (const key of SHARE_PARAM_KEYS) if (params[key] !== undefined) target.searchParams.set(key, String(params[key]))
    return { status: 302, location: target.toString() }
  }
  const fallbackMeta = {
    title: DEFAULT_TITLE,
    description: DEFAULT_DESCRIPTION,
    canonicalUrl: links.canonical,
    imageUrl: `${env.site}/share/official-card-v1.jpg`,
    type: 'website',
    locale: SHARE_LOCALES[params.l],
  }
  let content
  try {
    content = await loadShareContent(share.type, share.id, env, fetcher, params)
  } catch {
    return { status: 200, cache: 'public, s-maxage=30', meta: fallbackMeta, data: { type: share.type, id: share.id, params, links, state: 'unavailable' } }
  }
  if (!content) {
    return { status: 404, cache: 'public, s-maxage=60', meta: fallbackMeta, data: { type: share.type, id: share.id, params, links, state: 'missing' } }
  }
  return {
    status: 200,
    // Short stale window: a removed question or article must stop showing within minutes.
    cache: 'public, s-maxage=300, stale-while-revalidate=600',
    meta: {
      title: content.author ? `${content.title}｜${content.author}` : content.title,
      description: content.summary || DEFAULT_DESCRIPTION,
      canonicalUrl: links.canonical,
      imageUrl: content.imageUrl ? links.cardUrl : `${env.site}/share/official-card-v1.jpg`,
      type: content.media?.kind === 'video' ? 'video.other' : 'article',
      locale: SHARE_LOCALES[params.l],
    },
    data: { ...content, params, links, state: 'ready' },
  }
}

export function injectShareData(html, data) {
  // `<` is escaped so content text can never close the script element.
  const json = JSON.stringify(data).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029')
  // A callback keeps `$&`, `$'` and friends in the content from acting as replacement patterns.
  return html.replace(/<\/head>/i, () => `<script>window.__BC_SHARE__=${json}</script></head>`)
}

const NOT_FOUND_META = {
  title: '找不到页面｜BuddhaChat',
  description: '这个网址不存在，或者页面已经移走了。',
  canonicalUrl: `${ORIGIN}/`,
  imageUrl: absoluteUrl('/share/official-card-v1.jpg'),
  type: 'website',
  ssrBodyHtml:
    '<main id="official-ssr-content" style="max-width:680px;margin:0 auto;padding:72px 20px;line-height:1.8"><h1>找不到页面</h1><p>这个网址不存在，或者页面已经移走了。</p><p lang="en">Page not found. This address does not exist, or the page has moved.</p><p><a href="/">回到首页 · Home</a></p></main>',
}

export default async function handler(req, res) {
  const asked = new URL(req.url, ORIGIN).search
  const url = dropVisitorPage(new URL(req.url, ORIGIN))
  const indexHtml = await readFile(
    path.join(process.cwd(), 'dist/spa.html'),
    'utf8',
  )

  res.setHeader('content-type', 'text/html; charset=utf-8')
  const route = resolveSiteRoute(url)
  if (route.redirect) {
    // Only the raw query is passed on: re-encoding it could change a campaign or return value.
    const query = asked.slice(1).split('&').filter((pair) => pair && pair !== 'via=any' && !pair.startsWith('path=')).join('&')
    res.statusCode = 308
    res.setHeader('location', `${route.redirect}${query ? `?${query}` : ''}`)
    res.setHeader('cache-control', 'public, s-maxage=300')
    res.end()
    return
  }
  const share = await getSharePage(
    url,
    getPublicOrigin(req) === PUBLIC_ORIGINS.staging ? 'staging' : 'production',
    fetch,
    req.headers?.[SHARE_HOST_HEADER],
  )
  // Pages opened on the backup share domain carry links on it: they are cached apart.
  if (share) res.setHeader('vary', SHARE_HOST_HEADER)
  if (share?.location) {
    res.statusCode = share.status
    res.setHeader('location', share.location)
    res.setHeader('cache-control', 'public, s-maxage=300')
    res.end()
    return
  }
  if (share) {
    res.statusCode = share.status
    res.setHeader('cache-control', share.cache)
    res.end(injectShareData(injectPageMeta(indexHtml, share.meta), share.data))
    return
  }

  if (!route.found) {
    res.statusCode = 404
    res.setHeader('cache-control', 'public, s-maxage=60')
    res.end(injectPageMeta(indexHtml, NOT_FOUND_META))
    return
  }

  res.statusCode = 200
  res.setHeader(
    'cache-control',
    'public, s-maxage=300, stale-while-revalidate=86400',
  )
  res.end(injectPageMeta(indexHtml, getPageMeta(url)))
}
