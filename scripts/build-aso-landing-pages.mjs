import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ASO_PAGES } from './aso-landing-data.mjs';
import {
  ORIGIN,
  STORE_LINKS,
  localizedAppPath,
  localizedDharmaPath,
} from './aso-store-config.mjs';

const TODAY = new Date().toISOString().slice(0, 10);
const DEFAULT_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export const escapeHtml = (v) =>
  String(v ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');

export const escapeJsonLd = (obj) =>
  JSON.stringify(obj)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');

const nonEmpty = (v) => typeof v === 'string' && v.trim().length > 0;

function normalizeFaqs(faqs) {
  return Array.isArray(faqs) ? faqs.filter((f) => f && nonEmpty(f.q) && nonEmpty(f.a)) : [];
}

const LANG_META = {
  zh: {
    htmlLang: 'zh-CN',
    ogLocale: 'zh_CN',
    homeLabel: 'BuddhaChat 官网',
    appsLabel: 'BuddhaChat App 家族',
    dharmaLabel: '修心与典籍专题',
    dharmaFullLabel: '佛学专题大全',
    faqHeading: '常见问题（FAQ）',
    answerLabel: '核心直答',
    footerStandard: [
      { href: '/', label: 'BuddhaChat 官网' },
      { href: '/apps/', label: 'BuddhaChat App 家族' },
      { href: '/dharma/', label: '佛学专题大全' },
      { href: '/sutra/', label: '在线佛典大全' },
      { href: '/videos/', label: '法师开示视频' },
      { href: '/music/', label: '佛乐数字禅房' },
      { href: '/download', label: '下载 App' },
    ],
    footerCompliant: [
      { href: '/', label: 'BuddhaChat 官网' },
      { href: '/apps/', label: 'BuddhaChat App 家族' },
      { href: '/apps/mind-at-rest/', label: '息心冥想' },
      { href: '/apps/pocket-sutras/', label: '随身典籍' },
      { href: '/dharma/', label: '正念与修心专题' },
      { href: '/download', label: '官方下载' },
    ],
  },
  zhTw: {
    htmlLang: 'zh-TW',
    ogLocale: 'zh_TW',
    homeLabel: 'BuddhaChat 官網',
    appsLabel: 'BuddhaChat App 家族',
    dharmaLabel: '佛學專題大全',
    dharmaFullLabel: '佛學專題大全',
    faqHeading: '常見問題（FAQ）',
    answerLabel: '核心直答',
    footerStandard: [
      { href: '/', label: 'BuddhaChat 官網' },
      { href: '/apps/zh-hant/', label: 'BuddhaChat App 家族' },
      { href: '/dharma/zh-hant/', label: '佛學專題大全' },
      { href: '/sutra/', label: '線上佛典大全' },
      { href: '/videos/', label: '法師開示影片' },
      { href: '/music/', label: '佛樂數位禪房' },
      { href: '/download', label: '下載 App' },
    ],
    footerCompliant: null,
  },
  en: {
    htmlLang: 'en',
    ogLocale: 'en_US',
    homeLabel: 'BuddhaChat Home',
    appsLabel: 'BuddhaChat Apps',
    dharmaLabel: 'Dharma Topic Guides',
    dharmaFullLabel: 'Dharma Topic Guides',
    faqHeading: 'Frequently Asked Questions',
    answerLabel: 'Direct Answer',
    footerStandard: [
      { href: '/', label: 'BuddhaChat Home' },
      { href: '/apps/en/', label: 'BuddhaChat Apps' },
      { href: '/dharma/en/', label: 'Dharma Topic Guides' },
      { href: '/sutra/', label: 'Scriptures' },
      { href: '/videos/', label: 'Dharma Talks' },
      { href: '/music/', label: 'Meditation Music' },
      { href: '/download/en', label: 'Download App' },
    ],
    footerCompliant: null,
  },
};

const STYLES = `
:root{--bg:#f8f5ef;--card:#fff;--ink:#1f1d1a;--muted:#686157;--accent:#8a5a2b;--accent-dark:#6e461f;--border:#e7dfd2;--soft:#f5efe4}
*{box-sizing:border-box}
body{margin:0;font-family:-apple-system,BlinkMacSystemFont,"PingFang SC","Noto Sans SC",system-ui,sans-serif;background:var(--bg);color:var(--ink);line-height:1.75}
.wrap{max-width:920px;margin:0 auto;padding:24px 18px 68px}
.topbar{display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-bottom:18px;font-size:13px;color:var(--muted)}
.topbar a{color:var(--muted);text-decoration:none}
.topbar a:hover{text-decoration:underline}
.lang-switch{display:flex;gap:8px}
.lang-switch a{padding:3px 10px;border-radius:999px;border:1px solid var(--border);background:var(--card)}
.lang-switch a.active{background:var(--accent);color:#fff;border-color:var(--accent)}
.hero,.card{background:var(--card);border:1px solid var(--border);border-radius:16px;padding:24px 26px;margin-bottom:18px}
.eyebrow{display:inline-block;font-size:12px;font-weight:600;letter-spacing:.03em;color:var(--accent);background:var(--soft);border:1px solid #e3d4be;border-radius:999px;padding:3px 11px;margin-bottom:10px}
h1{margin:0 0 10px;font-size:28px;line-height:1.3}
h2{margin:0 0 12px;font-size:20px;line-height:1.35}
h3{margin:0 0 6px;font-size:17px;line-height:1.4}
p{margin:0 0 12px}
.lead{font-size:15.5px;color:#3d3832}
.badges{display:flex;flex-wrap:wrap;gap:8px;margin:12px 0 4px}
.badge{font-size:12.5px;padding:4px 10px;border-radius:999px;background:var(--soft);color:var(--ink);border:1px solid var(--border)}
.answer-box{background:var(--soft);border-left:4px solid var(--accent);padding:14px 16px;border-radius:8px;margin:14px 0;font-size:15px}
.cta-row{display:flex;flex-wrap:wrap;gap:10px;margin-top:16px}
.btn{display:inline-block;padding:10px 18px;border-radius:999px;background:var(--accent);color:#fff;text-decoration:none;font-size:14px;font-weight:500}
.btn:hover{background:var(--accent-dark)}
.btn.sec{background:transparent;color:var(--accent);border:1px solid var(--accent)}
.btn.sec:hover{background:#f7efe2}
.note{font-size:13px;color:var(--muted);margin-top:10px}
.app-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:14px}
.app-card{background:#fcfaf6;border:1px solid var(--border);border-radius:14px;padding:18px 18px 20px;display:flex;flex-direction:column;justify-content:space-between}
.app-card .app-badge{display:inline-block;font-size:11.5px;font-weight:600;color:var(--accent);background:#fff;border:1px solid #e1d2bc;border-radius:999px;padding:2px 9px;margin-bottom:8px}
.app-card ul{padding-left:18px;margin:10px 0 14px;font-size:14px;color:#3f3a34}
.app-card li{margin-bottom:5px}
.app-card .store-links{display:flex;flex-wrap:wrap;gap:8px;margin-top:8px}
.app-card .store-links .btn{padding:7px 13px;font-size:13px}
.app-card .detail-link{display:inline-block;margin-top:10px;font-size:13.5px;color:var(--accent);font-weight:600;text-decoration:none}
.app-card .detail-link:hover{text-decoration:underline}
.table-wrap{overflow-x:auto}
table{width:100%;border-collapse:collapse;font-size:14px}
th,td{text-align:left;padding:10px 12px;border-bottom:1px solid var(--border);vertical-align:top}
th{background:var(--soft);font-weight:600;white-space:nowrap}
.feature-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:12px}
.feature-item{background:#faf7f1;border:1px solid var(--border);border-radius:12px;padding:14px 16px}
.feature-item p{margin:0;font-size:14px;color:#413c35}
.kp-list{padding-left:20px;margin:8px 0 0}
.kp-list li{margin-bottom:8px}
.cap-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:14px}
.cap-box{background:#faf7f1;border:1px solid var(--border);border-radius:12px;padding:16px 18px}
.cap-box.limit{background:#fcf9f4;border-color:#e2d5c1}
.cap-box h3{margin:0 0 8px;font-size:16px;color:var(--ink)}
.cap-box.limit h3{color:var(--accent-dark)}
.cap-box ul{padding-left:18px;margin:0;font-size:14px;color:#413c35}
.cap-box li{margin-bottom:6px}
.sticky-cta{position:sticky;top:12px;z-index:10;background:linear-gradient(135deg,#faf4e9 0%,#f1e5d2 100%);border:1px solid #d8c2a2;border-radius:14px;padding:16px 20px;margin-bottom:18px;box-shadow:0 6px 20px rgba(64,43,18,.07)}
.sticky-cta h2{margin:0 0 4px;font-size:17px}
.sticky-cta p{margin:0 0 10px;font-size:13.5px;color:#4a433b}
.sticky-cta .cta-row{margin-top:8px}
.sticky-cta .btn{padding:8px 14px;font-size:13.5px}
.sticky-cta .companion-link{display:inline-block;margin-top:10px;font-size:13.5px;color:var(--accent);font-weight:600;text-decoration:none}
.sticky-cta .companion-link:hover{text-decoration:underline}
.verse-list{display:flex;flex-direction:column;gap:12px}
.verse-item{background:#faf7f1;border:1px solid var(--border);border-radius:12px;padding:16px 18px}
.verse-orig{font-weight:600;color:var(--ink);margin-bottom:6px;font-size:15.5px}
.verse-plain{color:#3c3730;margin-bottom:6px;font-size:14.5px}
.verse-practice{font-size:13.5px;color:var(--accent-dark);background:#fff;border-left:3px solid var(--accent);padding:6px 10px;border-radius:6px;margin:0}
.faq dt{font-weight:600;margin-top:12px}
.faq dd{margin:4px 0 10px 0;color:#413c35}
.link-grid{list-style:none;padding:0;margin:0;display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:10px}
.link-grid li{background:#faf7f1;border:1px solid var(--border);border-radius:10px;padding:12px 14px}
.link-grid a{color:var(--ink);text-decoration:none;font-weight:500;display:block}
.link-grid a:hover{color:var(--accent)}
.link-grid .meta{font-size:12.5px;color:var(--muted);margin-top:4px;display:block}
.legal-row{margin-top:12px;font-size:13px;color:var(--muted);display:flex;flex-wrap:wrap;gap:12px}
.legal-row a{color:var(--muted)}
footer{margin-top:28px;font-size:13px;color:var(--muted);display:flex;flex-wrap:wrap;gap:14px}
footer a{color:var(--muted);text-decoration:none}
footer a:hover{text-decoration:underline}
@media (max-width:640px){.hero,.card{padding:18px 18px}h1{font-size:23px}.sticky-cta{position:static}}
`;

function hreflangBlock(zhUrl, zhTwUrl, enUrl) {
  return [
    `<link rel="alternate" hreflang="zh-Hans" href="${escapeHtml(zhUrl)}" />`,
    `<link rel="alternate" hreflang="zh-Hant" href="${escapeHtml(zhTwUrl)}" />`,
    `<link rel="alternate" hreflang="en" href="${escapeHtml(enUrl)}" />`,
    `<link rel="alternate" hreflang="x-default" href="${escapeHtml(zhUrl)}" />`,
  ].join('\n  ');
}

function buildSoftwareAppSchema({ name, description, url, category, appStoreUrl, googlePlayUrl, htmlLang }) {
  return {
    '@context': 'https://schema.org',
    '@type': 'SoftwareApplication',
    name,
    description,
    url,
    inLanguage: htmlLang,
    applicationCategory: category,
    operatingSystem: 'iOS, Android',
    offers: {
      '@type': 'Offer',
      price: '0',
      priceCurrency: 'USD',
    },
    installUrl: [appStoreUrl, googlePlayUrl],
    publisher: {
      '@type': 'Organization',
      name: 'BuddhaChat',
      url: ORIGIN,
    },
  };
}

function buildFaqSchema(faqs) {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faqs.map((f) => ({
      '@type': 'Question',
      name: f.q,
      acceptedAnswer: { '@type': 'Answer', text: f.a },
    })),
  };
}

function buildBreadcrumbSchema(items) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, idx) => ({
      '@type': 'ListItem',
      position: idx + 1,
      name: item.name,
      item: item.url,
    })),
  };
}

function renderHead({ title, metaDesc, canonicalUrl, zhUrl, zhTwUrl, enUrl, ogType, ogLocale, ldGraph }) {
  return `<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${escapeHtml(title)}</title>
  <meta name="description" content="${escapeHtml(metaDesc)}" />
  <link rel="canonical" href="${escapeHtml(canonicalUrl)}" />
  ${hreflangBlock(zhUrl, zhTwUrl, enUrl)}
  <meta property="og:title" content="${escapeHtml(title)}" />
  <meta property="og:description" content="${escapeHtml(metaDesc)}" />
  <meta property="og:type" content="${escapeHtml(ogType)}" />
  <meta property="og:url" content="${escapeHtml(canonicalUrl)}" />
  <meta property="og:locale" content="${escapeHtml(ogLocale)}" />
  <meta property="og:site_name" content="BuddhaChat" />
  <meta property="og:image" content="${ORIGIN}/share/official-card-v1.jpg" />
  <meta name="twitter:card" content="summary_large_image" />
  <script type="application/ld+json">${escapeJsonLd(ldGraph)}</script>
  <style>${STYLES}</style>
</head>`;
}

function renderTopbar(breadcrumbs, paths, langKey) {
  const crumbHtml = breadcrumbs
    .map((b, i) =>
      i < breadcrumbs.length - 1
        ? `<a href="${escapeHtml(b.href)}">${escapeHtml(b.name)}</a>`
        : `<span>${escapeHtml(b.name)}</span>`,
    )
    .join(' / ');

  return `<div class="topbar">
      <nav aria-label="Breadcrumb">${crumbHtml}</nav>
      <div class="lang-switch">
        <a href="${escapeHtml(paths.zh)}" class="${langKey === 'zh' ? 'active' : ''}">简体</a>
        <a href="${escapeHtml(paths.zhTw)}" class="${langKey === 'zhTw' ? 'active' : ''}">繁體</a>
        <a href="${escapeHtml(paths.en)}" class="${langKey === 'en' ? 'active' : ''}">English</a>
      </div>
    </div>`;
}

function renderFaqSection(faqs, langMeta) {
  const validFaqs = normalizeFaqs(faqs);
  if (validFaqs.length === 0) return '';
  return `<section class="card faq">
      <h2>${escapeHtml(langMeta.faqHeading)}</h2>
      <dl>${validFaqs.map((f) => `<dt>${escapeHtml(f.q)}</dt><dd>${escapeHtml(f.a)}</dd>`).join('')}</dl>
    </section>`;
}

function renderFooter(langKey, useCompliantFooter = false) {
  const meta = LANG_META[langKey];
  const links = useCompliantFooter && meta.footerCompliant ? meta.footerCompliant : meta.footerStandard;
  return `<footer>${links.map((l) => `<a href="${escapeHtml(l.href)}">${escapeHtml(l.label)}</a>`).join('')}</footer>`;
}

export function renderAsoPage(page, langKey) {
  const langMeta = LANG_META[langKey];
  const copy = page.copy[langKey];
  const zhUrl = `${ORIGIN}${page.paths.zh}`;
  const zhTwUrl = `${ORIGIN}${page.paths.zhTw}`;
  const enUrl = `${ORIGIN}${page.paths.en}`;
  const canonicalUrl = `${ORIGIN}${page.paths[langKey]}`;

  if (page.kind === 'apps-family') {
    const validFaqs = normalizeFaqs(copy.faqs);
    const breadcrumbs = [
      { name: langMeta.homeLabel, href: '/', url: `${ORIGIN}/` },
      { name: langMeta.appsLabel, href: page.paths[langKey], url: canonicalUrl },
    ];
    const ldGraph = [
      {
        '@context': 'https://schema.org',
        '@type': 'CollectionPage',
        name: copy.h1,
        description: copy.metaDesc,
        url: canonicalUrl,
        inLanguage: langMeta.htmlLang,
        publisher: { '@type': 'Organization', name: 'BuddhaChat', url: ORIGIN },
      },
      buildSoftwareAppSchema({
        name: 'BuddhaChat',
        description: copy.apps[0].tagline,
        url: `${ORIGIN}${langKey === 'en' ? '/download/en' : '/download'}`,
        category: 'LifestyleApplication',
        appStoreUrl: STORE_LINKS.buddhachat.appStore,
        googlePlayUrl: STORE_LINKS.buddhachat.googlePlay,
        htmlLang: langMeta.htmlLang,
      }),
      buildSoftwareAppSchema({
        name: langKey === 'en' ? 'Mind at Rest: Zen Meditation' : '息心冥想',
        description: copy.apps[1].tagline,
        url: `${ORIGIN}${localizedAppPath(langKey, 'mind-at-rest')}`,
        category: 'HealthApplication',
        appStoreUrl: STORE_LINKS.mindAtRest.appStore,
        googlePlayUrl: STORE_LINKS.mindAtRest.googlePlay,
        htmlLang: langMeta.htmlLang,
      }),
      buildSoftwareAppSchema({
        name: langKey === 'en' ? 'Pocket Sutras: Buddhist Texts' : langKey === 'zhTw' ? '隨身典籍' : '随身典籍',
        description: copy.apps[2].tagline,
        url: `${ORIGIN}${localizedAppPath(langKey, 'pocket-sutras')}`,
        category: 'ReferenceApplication',
        appStoreUrl: STORE_LINKS.pocketSutras.appStore,
        googlePlayUrl: STORE_LINKS.pocketSutras.googlePlay,
        htmlLang: langMeta.htmlLang,
      }),
      buildBreadcrumbSchema(breadcrumbs),
      ...(validFaqs.length > 0 ? [buildFaqSchema(validFaqs)] : []),
    ];

    const appCardsHtml = copy.apps
      .map(
        (app) => `<article class="app-card">
          <div>
            <span class="app-badge">${escapeHtml(app.badge)}</span>
            <h3>${escapeHtml(app.name)}</h3>
            <p class="lead">${escapeHtml(app.tagline)}</p>
            <ul>${app.highlights.map((h) => `<li>${escapeHtml(h)}</li>`).join('')}</ul>
          </div>
          <div>
            <div class="store-links">
              <a class="btn" href="${escapeHtml(app.playUrl)}" target="_blank" rel="noopener noreferrer">${escapeHtml(app.playLabel)}</a>
              <a class="btn sec" href="${escapeHtml(app.iosUrl)}" target="_blank" rel="noopener noreferrer">${escapeHtml(app.iosLabel)}</a>
            </div>
            <p class="note">${escapeHtml(app.iosNote)}</p>
            <a class="detail-link" href="${escapeHtml(app.detailHref)}">${escapeHtml(app.detailLabel)}</a>
          </div>
        </article>`,
      )
      .join('');

    const tableHtml = `<div class="table-wrap"><table>
      <thead><tr>${copy.tableHeaders.map((h) => `<th>${escapeHtml(h)}</th>`).join('')}</tr></thead>
      <tbody>${copy.tableRows
        .map((row) => `<tr>${row.map((cell, i) => (i === 0 ? `<td><strong>${escapeHtml(cell)}</strong></td>` : `<td>${escapeHtml(cell)}</td>`)).join('')}</tr>`)
        .join('')}</tbody>
    </table></div>`;

    const guidesHtml = `<ul class="link-grid">${copy.guides
      .map((g) => `<li><a href="${escapeHtml(g.href)}">${escapeHtml(g.title)}</a><span class="meta">${escapeHtml(g.meta)}</span></li>`)
      .join('')}</ul>`;

    return `<!doctype html>
<html lang="${langMeta.htmlLang}">
${renderHead({
  title: copy.title,
  metaDesc: copy.metaDesc,
  canonicalUrl,
  zhUrl,
  zhTwUrl,
  enUrl,
  ogType: 'website',
  ogLocale: langMeta.ogLocale,
  ldGraph,
})}
<body>
  <div class="wrap">
    ${renderTopbar(breadcrumbs, page.paths, langKey)}
    <header class="hero">
      <span class="eyebrow">${escapeHtml(copy.eyebrow)}</span>
      <h1>${escapeHtml(copy.h1)}</h1>
      <p class="lead">${escapeHtml(copy.lead)}</p>
      <div class="badges">${copy.badges.map((b) => `<span class="badge">${escapeHtml(b)}</span>`).join('')}</div>
    </header>
    <section class="card">
      <h2>${escapeHtml(copy.cardsHeading)}</h2>
      <div class="app-grid">${appCardsHtml}</div>
    </section>
    <section class="card">
      <h2>${escapeHtml(copy.tableHeading)}</h2>
      ${tableHtml}
    </section>
    <section class="card">
      <h2>${escapeHtml(copy.guidesHeading)}</h2>
      ${guidesHtml}
    </section>
    ${renderFaqSection(copy.faqs, langMeta)}
    ${renderFooter(langKey, false)}
  </div>
</body>
</html>`;
  }

  if (page.kind === 'app-single') {
    const store = STORE_LINKS[page.appKey];
    const appName =
      page.appKey === 'mindAtRest'
        ? langKey === 'en'
          ? 'Mind at Rest: Zen Meditation'
          : '息心冥想'
        : langKey === 'en'
          ? 'Pocket Sutras: Buddhist Texts'
          : langKey === 'zhTw'
            ? '隨身典籍'
            : '随身典籍';

    const breadcrumbs = [
      { name: langMeta.homeLabel, href: '/', url: `${ORIGIN}/` },
      { name: langMeta.appsLabel, href: localizedAppPath(langKey), url: `${ORIGIN}${localizedAppPath(langKey)}` },
      { name: appName, href: page.paths[langKey], url: canonicalUrl },
    ];
    const validFaqs = normalizeFaqs(copy.faqs);
    const ldGraph = [
      buildSoftwareAppSchema({
        name: appName,
        description: copy.metaDesc,
        url: canonicalUrl,
        category: page.appKey === 'mindAtRest' ? 'HealthApplication' : 'ReferenceApplication',
        appStoreUrl: store.appStore,
        googlePlayUrl: store.googlePlay,
        htmlLang: langMeta.htmlLang,
      }),
      buildBreadcrumbSchema(breadcrumbs),
      ...(validFaqs.length > 0 ? [buildFaqSchema(validFaqs)] : []),
    ];

    const featuresHtml = `<div class="feature-grid">${copy.features
      .map((f) => `<div class="feature-item"><h3>${escapeHtml(f.title)}</h3><p>${escapeHtml(f.desc)}</p></div>`)
      .join('')}</div>`;

    const relatedHtml = `<ul class="link-grid">${copy.relatedLinks
      .map((l) => `<li><a href="${escapeHtml(l.href)}">${escapeHtml(l.title)}</a><span class="meta">${escapeHtml(l.meta)}</span></li>`)
      .join('')}</ul>`;

    return `<!doctype html>
<html lang="${langMeta.htmlLang}">
${renderHead({
  title: copy.title,
  metaDesc: copy.metaDesc,
  canonicalUrl,
  zhUrl,
  zhTwUrl,
  enUrl,
  ogType: 'website',
  ogLocale: langMeta.ogLocale,
  ldGraph,
})}
<body>
  <div class="wrap">
    ${renderTopbar(breadcrumbs, page.paths, langKey)}
    <header class="hero">
      <span class="eyebrow">${escapeHtml(copy.eyebrow)}</span>
      <h1>${escapeHtml(copy.h1)}</h1>
      <p class="lead">${escapeHtml(copy.lead)}</p>
      <div class="badges">${copy.badges.map((b) => `<span class="badge">${escapeHtml(b)}</span>`).join('')}</div>
      <div class="cta-row">
        <a class="btn" href="${escapeHtml(store.googlePlay)}" target="_blank" rel="noopener noreferrer">${escapeHtml(copy.storePrimaryLabel)}</a>
        <a class="btn sec" href="${escapeHtml(store.appStore)}" target="_blank" rel="noopener noreferrer">${escapeHtml(copy.storeIosLabel)}</a>
        <a class="btn sec" href="${escapeHtml(copy.crossLinkUrl)}" target="_blank" rel="noopener noreferrer">${escapeHtml(copy.crossLinkLabel)}</a>
      </div>
      <p class="note">${escapeHtml(copy.storeIosNote)}</p>
      <div class="legal-row">
        <span>${escapeHtml(copy.legalLabel)}:</span>
        <a href="${escapeHtml(copy.legalPrivacy)}" target="_blank" rel="noopener noreferrer">Privacy</a>
        <a href="${escapeHtml(copy.legalTerms)}" target="_blank" rel="noopener noreferrer">Terms</a>
        <a href="${escapeHtml(copy.legalSupport)}" target="_blank" rel="noopener noreferrer">Support</a>
      </div>
    </header>
    <section class="card">
      <h2>${escapeHtml(copy.featuresHeading)}</h2>
      ${featuresHtml}
    </section>
    <section class="card">
      <h2>${escapeHtml(copy.scenariosHeading)}</h2>
      <ul class="kp-list">${copy.scenarios.map((s) => `<li>${escapeHtml(s)}</li>`).join('')}</ul>
    </section>
    <section class="card">
      <h2>${escapeHtml(copy.relatedHeading)}</h2>
      ${relatedHtml}
    </section>
    ${renderFaqSection(copy.faqs, langMeta)}
    ${renderFooter(langKey, Boolean(copy.strictNoReligiousFooter))}
  </div>
</body>
</html>`;
  }

  // Guide pages (/guides/*)
  const validFaqs = normalizeFaqs(copy.faqs);
  const dharmaHubUrl = localizedDharmaPath(langKey);
  const breadcrumbs = [
    { name: langMeta.homeLabel, href: '/', url: `${ORIGIN}/` },
    { name: langMeta.dharmaFullLabel, href: dharmaHubUrl, url: `${ORIGIN}${dharmaHubUrl}` },
    { name: copy.h1, href: page.paths[langKey], url: canonicalUrl },
  ];
  const ldGraph = [
    {
      '@context': 'https://schema.org',
      '@type': 'Article',
      headline: copy.h1,
      description: copy.metaDesc,
      inLanguage: langMeta.htmlLang,
      mainEntityOfPage: canonicalUrl,
      datePublished: page.datePublished || TODAY,
      dateModified: page.dateModified || TODAY,
      author: { '@type': 'Organization', name: 'BuddhaChat', url: ORIGIN },
      publisher: { '@type': 'Organization', name: 'BuddhaChat', url: ORIGIN },
      image: `${ORIGIN}/share/official-card-v1.jpg`,
    },
    buildBreadcrumbSchema(breadcrumbs),
    ...(validFaqs.length > 0 ? [buildFaqSchema(validFaqs)] : []),
  ];

  const companionHref = localizedAppPath(langKey, page.cta?.companionKey);
  const ctaButtons = [
    nonEmpty(page.cta?.iosUrl) && nonEmpty(copy.iosBtnLabel)
      ? `<a class="btn" href="${escapeHtml(page.cta.iosUrl)}" target="_blank" rel="noopener noreferrer">${escapeHtml(copy.iosBtnLabel)}</a>`
      : '',
    nonEmpty(page.cta?.iosSecondaryUrl) && nonEmpty(copy.iosSecondaryLabel)
      ? `<a class="btn sec" href="${escapeHtml(page.cta.iosSecondaryUrl)}" target="_blank" rel="noopener noreferrer">${escapeHtml(copy.iosSecondaryLabel)}</a>`
      : '',
    nonEmpty(page.cta?.playUrl) && nonEmpty(copy.playBtnLabel)
      ? `<a class="btn sec" href="${escapeHtml(page.cta.playUrl)}" target="_blank" rel="noopener noreferrer">${escapeHtml(copy.playBtnLabel)}</a>`
      : '',
    nonEmpty(copy.webDownloadHref) && nonEmpty(copy.webDownloadLabel)
      ? `<a class="btn sec" href="${escapeHtml(copy.webDownloadHref)}">${escapeHtml(copy.webDownloadLabel)}</a>`
      : '',
  ].filter(Boolean);

  const companionLinkHtml = nonEmpty(copy.companionLabel)
    ? `<a class="companion-link" href="${escapeHtml(companionHref)}">${escapeHtml(copy.companionLabel)}</a>`
    : '';

  const stickyCtaHtml =
    nonEmpty(copy.stickyCtaTitle) || nonEmpty(copy.stickyCtaDesc) || ctaButtons.length > 0 || companionLinkHtml
      ? `<aside class="sticky-cta" aria-label="App Download">
      ${nonEmpty(copy.stickyCtaTitle) ? `<h2>${escapeHtml(copy.stickyCtaTitle)}</h2>` : ''}
      ${nonEmpty(copy.stickyCtaDesc) ? `<p>${escapeHtml(copy.stickyCtaDesc)}</p>` : ''}
      ${ctaButtons.length > 0 ? `<div class="cta-row">\n        ${ctaButtons.join('\n        ')}\n      </div>` : ''}
      ${companionLinkHtml}
    </aside>`
      : '';

  const chooseItems = Array.isArray(copy.chooseCriteria)
    ? copy.chooseCriteria.filter((c) => c && (nonEmpty(c.title) || nonEmpty(c.desc)))
    : [];
  const chooseHtml =
    chooseItems.length > 0
      ? `<section class="card">
      ${nonEmpty(copy.chooseHeading) ? `<h2>${escapeHtml(copy.chooseHeading)}</h2>` : ''}
      <div class="feature-grid">${chooseItems
        .map(
          (c) =>
            `<div class="feature-item">${nonEmpty(c.title) ? `<h3>${escapeHtml(c.title)}</h3>` : ''}${nonEmpty(c.desc) ? `<p>${escapeHtml(c.desc)}</p>` : ''}</div>`,
        )
        .join('')}</div>
    </section>`
      : '';

  const canItems = Array.isArray(copy.capabilities?.canItems)
    ? copy.capabilities.canItems.filter(nonEmpty)
    : [];
  const cannotItems = Array.isArray(copy.capabilities?.cannotItems)
    ? copy.capabilities.cannotItems.filter(nonEmpty)
    : [];
  const canBoxHtml =
    canItems.length > 0
      ? `<div class="cap-box">
          ${nonEmpty(copy.capabilities?.canTitle) ? `<h3>${escapeHtml(copy.capabilities.canTitle)}</h3>` : ''}
          <ul>${canItems.map((item) => `<li>${escapeHtml(item)}</li>`).join('')}</ul>
        </div>`
      : '';
  const cannotBoxHtml =
    cannotItems.length > 0
      ? `<div class="cap-box limit">
          ${nonEmpty(copy.capabilities?.cannotTitle) ? `<h3>${escapeHtml(copy.capabilities.cannotTitle)}</h3>` : ''}
          <ul>${cannotItems.map((item) => `<li>${escapeHtml(item)}</li>`).join('')}</ul>
        </div>`
      : '';
  const capabilitiesHtml =
    canBoxHtml || cannotBoxHtml
      ? `<section class="card">
      ${nonEmpty(copy.capabilities?.heading) ? `<h2>${escapeHtml(copy.capabilities.heading)}</h2>` : ''}
      <div class="cap-grid">
        ${canBoxHtml}
        ${cannotBoxHtml}
      </div>
      ${nonEmpty(copy.capabilities?.note) ? `<p class="note">${escapeHtml(copy.capabilities.note)}</p>` : ''}
    </section>`
      : '';

  const verseItems = Array.isArray(copy.verses)
    ? copy.verses.filter((v) => v && (nonEmpty(v.original) || nonEmpty(v.plain)))
    : [];
  const versesSectionHtml =
    verseItems.length > 0
      ? `<section class="card">
      ${nonEmpty(copy.sectionsHeading) ? `<h2>${escapeHtml(copy.sectionsHeading)}</h2>` : ''}
      <div class="verse-list">${verseItems
        .map(
          (v) => `<div class="verse-item">
        ${nonEmpty(v.original) ? `<div class="verse-orig">${escapeHtml(v.original)}</div>` : ''}
        ${nonEmpty(v.plain) ? `<p class="verse-plain">${escapeHtml(v.plain)}</p>` : ''}
        ${nonEmpty(v.practice) ? `<p class="verse-practice">${escapeHtml(v.practice)}</p>` : ''}
      </div>`,
        )
        .join('')}</div>
    </section>`
      : '';

  const tipItems = Array.isArray(copy.chantTips)
    ? copy.chantTips.filter((t) => t && (nonEmpty(t.title) || nonEmpty(t.desc)))
    : [];
  const tipsSectionHtml =
    tipItems.length > 0
      ? `<section class="card">
      ${nonEmpty(copy.chantHeading) ? `<h2>${escapeHtml(copy.chantHeading)}</h2>` : ''}
      <div class="feature-grid">${tipItems
        .map(
          (t) =>
            `<div class="feature-item">${nonEmpty(t.title) ? `<h3>${escapeHtml(t.title)}</h3>` : ''}${nonEmpty(t.desc) ? `<p>${escapeHtml(t.desc)}</p>` : ''}</div>`,
        )
        .join('')}</div>
    </section>`
      : '';

  const relatedItems = Array.isArray(copy.relatedLinks)
    ? copy.relatedLinks.filter((l) => l && nonEmpty(l.href) && nonEmpty(l.title))
    : [];
  const relatedSectionHtml =
    relatedItems.length > 0
      ? `<section class="card">
      ${nonEmpty(copy.relatedHeading) ? `<h2>${escapeHtml(copy.relatedHeading)}</h2>` : ''}
      <ul class="link-grid">${relatedItems
        .map(
          (l) =>
            `<li><a href="${escapeHtml(l.href)}">${escapeHtml(l.title)}</a>${nonEmpty(l.meta) ? `<span class="meta">${escapeHtml(l.meta)}</span>` : ''}</li>`,
        )
        .join('')}</ul>
    </section>`
      : '';

  const answerSep = langKey === 'en' ? ': ' : '：';

  return `<!doctype html>
<html lang="${langMeta.htmlLang}">
${renderHead({
  title: copy.title,
  metaDesc: copy.metaDesc,
  canonicalUrl,
  zhUrl,
  zhTwUrl,
  enUrl,
  ogType: 'article',
  ogLocale: langMeta.ogLocale,
  ldGraph,
})}
<body>
  <div class="wrap">
    ${renderTopbar(breadcrumbs, page.paths, langKey)}
    <article class="hero">
      <span class="eyebrow">${escapeHtml(copy.eyebrow)}</span>
      <h1>${escapeHtml(copy.h1)}</h1>
      <div class="answer-box"><strong>${escapeHtml(langMeta.answerLabel)}${answerSep}</strong>${escapeHtml(copy.answerFirst)}</div>
    </article>
    ${stickyCtaHtml}
    ${chooseHtml}
    ${versesSectionHtml}
    ${capabilitiesHtml}
    ${tipsSectionHtml}
    ${renderFaqSection(validFaqs, langMeta)}
    ${relatedSectionHtml}
    ${renderFooter(langKey, false)}
  </div>
</body>
</html>`;
}

export async function buildAsoLandingPages({ rootDir = DEFAULT_ROOT } = {}) {
  const sitemapUrls = [];
  const generatedFiles = [];

  for (const page of ASO_PAGES) {
    for (const langKey of ['zh', 'zhTw', 'en']) {
      const routePath = page.paths[langKey];
      const relDir = routePath.replace(/^\/|\/$/g, '');
      const outDir = path.join(rootDir, 'dist', relDir);
      const outFile = path.join(outDir, 'index.html');
      await mkdir(outDir, { recursive: true });
      const html = renderAsoPage(page, langKey);
      await writeFile(outFile, html, 'utf8');
      generatedFiles.push(outFile);
      sitemapUrls.push({
        loc: `${ORIGIN}${routePath}`,
        priority: page.priority || '0.9',
      });
    }
  }

  const sitemapXml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...sitemapUrls.map(
      (u) =>
        `  <url>\n    <loc>${escapeHtml(u.loc)}</loc>\n    <lastmod>${TODAY}</lastmod>\n    <changefreq>weekly</changefreq>\n    <priority>${u.priority}</priority>\n  </url>`,
    ),
    '</urlset>',
  ].join('\n');

  const sitemapPath = path.join(rootDir, 'dist/sitemap-aso.xml');
  await writeFile(sitemapPath, sitemapXml, 'utf8');

  return {
    pageCount: sitemapUrls.length,
    sitemapUrls,
    generatedFiles,
    sitemapPath,
  };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const result = await buildAsoLandingPages();
  console.log(`Built ${result.pageCount} trilingual ASO/pSEO landing pages + dist/sitemap-aso.xml`);
}
