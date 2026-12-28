import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  ORIGIN,
  localizedAppPath,
  localizedGuidePath,
  resolveDharmaHubAsoProfile,
} from './aso-store-config.mjs';

const TODAY = new Date().toISOString().slice(0, 10);
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const entityGraphPath = path.join(root, 'src/content/wikidata-entity-graph.json');
let ENTITY_GRAPH = { topics: {}, masters: {} };
try {
  ENTITY_GRAPH = JSON.parse(await readFile(entityGraphPath, 'utf8'));
} catch {
  ENTITY_GRAPH = { topics: {}, masters: {} };
}

const escapeHtml = (v) =>
  String(v ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');

const escapeJsonLd = (obj) =>
  JSON.stringify(obj)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');

const LANG_CONFIG = {
  zh: {
    htmlLang: 'zh-CN',
    ogLocale: 'zh_CN',
    prefix: '/dharma',
    brand: 'BuddhaChat',
    dirTitle: '佛学与正念专题大全（64大修心与经典聚合） · BuddhaChat',
    dirDesc: '聚合佛经全文、源慧法师3600+问答文章、诸师开示视频与冥想佛乐，按64个核心佛学与现代修心主题一站学习。',
    dirH1: '佛学与现代修心专题大全',
    dirLead: '按主题串联在线佛典、真实法师开示视频、源慧法师问答文章与大师典藏，提供直答摘要、常见问题与跨库延伸阅读。',
    homeLabel: 'BuddhaChat 官网',
    dirLabel: '佛学专题大全',
    answerHeading: '核心直答',
    pointsHeading: '核心要点',
    faqHeading: '常见问题（FAQ）',
    sutrasHeading: '相关在线佛典原文',
    articlesHeading: '精选法师问答文章',
    videosHeading: '精选法师开示视频',
    mastersHeading: '相关高僧与名家',
    relatedHeading: '延伸佛学专题',
    musicLabel: '搭配数字禅房佛乐静听',
    downloadLabel: '下载 BuddhaChat App',
    downloadHref: '/download',
  },
  zhTw: {
    htmlLang: 'zh-TW',
    ogLocale: 'zh_TW',
    prefix: '/dharma/zh-hant',
    brand: 'BuddhaChat',
    dirTitle: '佛學與正念專題大全（64大修心與經典聚合） · BuddhaChat',
    dirDesc: '聚合佛經全文、源慧法師3600+問答文章、諸師開示影片與冥想佛樂，按64個核心佛學與現代修心主題一站學習。',
    dirH1: '佛學與現代修心專題大全',
    dirLead: '按主題串聯線上佛典、真實法師開示影片、源慧法師問答文章與大師典藏，提供直答摘要、常見問題與跨庫延伸閱讀。',
    homeLabel: 'BuddhaChat 官網',
    dirLabel: '佛學專題大全',
    answerHeading: '核心直答',
    pointsHeading: '核心要點',
    faqHeading: '常見問題（FAQ）',
    sutrasHeading: '相關線上佛典原文',
    articlesHeading: '精選法師問答文章',
    videosHeading: '精選法師開示影片',
    mastersHeading: '相關高僧與名家',
    relatedHeading: '延伸佛學專題',
    musicLabel: '搭配數位禪房佛樂靜聽',
    downloadLabel: '下載 BuddhaChat App',
    downloadHref: '/download',
  },
  en: {
    htmlLang: 'en',
    ogLocale: 'en_US',
    prefix: '/dharma/en',
    brand: 'BuddhaChat',
    dirTitle: 'Buddhist Teachings & Mindfulness Topic Guides (64 Hubs) | BuddhaChat',
    dirDesc: 'Explore 64 structured Buddhist study and mindfulness hubs connecting authentic master talks, Q&A teachings, scriptures, and meditation music on BuddhaChat.',
    dirH1: 'Buddhist Teachings & Mindfulness Topic Guides',
    dirLead: 'Structured, answer-first guides uniting authentic Dharma talks, Q&A teachings, classical scriptures, and lineage masters across 64 essential themes.',
    homeLabel: 'BuddhaChat Home',
    dirLabel: 'Dharma Topic Guides',
    answerHeading: 'Direct Answer',
    pointsHeading: 'Key Takeaways',
    faqHeading: 'Frequently Asked Questions',
    sutrasHeading: 'Related Buddhist Scriptures',
    articlesHeading: 'Curated Master Q&A Teachings',
    videosHeading: 'Featured Dharma Talk Videos',
    mastersHeading: 'Related Buddhist Masters',
    relatedHeading: 'Explore Related Topics',
    musicLabel: 'Listen to Meditation & Chant Music',
    downloadLabel: 'Download BuddhaChat App',
    downloadHref: '/download/en',
  },
};

const STYLES = `
:root{--bg:#f8f5ef;--card:#fff;--ink:#1f1d1a;--muted:#686157;--accent:#8a5a2b;--border:#e7dfd2}
*{box-sizing:border-box}
body{margin:0;font-family:-apple-system,BlinkMacSystemFont,"PingFang SC","Noto Sans SC",system-ui,sans-serif;background:var(--bg);color:var(--ink);line-height:1.75}
.wrap{max-width:920px;margin:0 auto;padding:24px 18px 64px}
.topbar{display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-bottom:18px;font-size:13px;color:var(--muted)}
.topbar a{color:var(--muted);text-decoration:none}
.topbar a:hover{text-decoration:underline}
.lang-switch{display:flex;gap:8px}
.lang-switch a{padding:3px 10px;border-radius:999px;border:1px solid var(--border);background:var(--card)}
.lang-switch a.active{background:var(--accent);color:#fff;border-color:var(--accent)}
.hero,.card{background:var(--card);border:1px solid var(--border);border-radius:16px;padding:24px 26px;margin-bottom:18px}
h1{margin:0 0 10px;font-size:28px;line-height:1.3}
h2{margin:0 0 12px;font-size:19px}
.answer-box{background:#f5efe4;border-left:4px solid var(--accent);padding:14px 16px;border-radius:8px;margin:14px 0;font-size:15px}
.kp-list{padding-left:20px;margin:8px 0 0}
.kp-list li{margin-bottom:6px}
.faq dt{font-weight:600;margin-top:12px}
.faq dd{margin:4px 0 10px 0;color:#413c35}
.link-grid{list-style:none;padding:0;margin:0;display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:10px}
.link-grid li{background:#faf7f1;border:1px solid var(--border);border-radius:10px;padding:10px 12px}
.link-grid a{color:var(--ink);text-decoration:none;font-weight:500;display:block}
.link-grid a:hover{color:var(--accent)}
.link-grid .meta{font-size:12px;color:var(--muted);margin-top:4px;display:block}
.pill-list{list-style:none;padding:0;margin:0;display:flex;flex-wrap:wrap;gap:8px}
.pill-list a{display:inline-block;padding:6px 12px;border-radius:999px;background:#f5efe4;color:var(--ink);text-decoration:none;font-size:13px}
.pill-list a:hover{background:#eadbc4}
.cta-row{display:flex;flex-wrap:wrap;gap:10px;margin-top:16px}
.btn{display:inline-block;padding:9px 16px;border-radius:999px;background:var(--accent);color:#fff;text-decoration:none;font-size:14px}
.btn.sec{background:transparent;color:var(--accent);border:1px solid var(--accent)}
.aso-card{background:linear-gradient(135deg,#faf5ec 0%,#f3eadb 100%);border:1px solid #dccbb2;border-radius:16px;padding:22px 24px;margin-bottom:18px}
.aso-eyebrow{display:inline-block;font-size:12px;font-weight:600;letter-spacing:.04em;color:var(--accent);background:#fff;border:1px solid #e3d4be;border-radius:999px;padding:2px 10px;margin-bottom:8px}
.aso-card h2{margin:0 0 8px;font-size:19px}
.aso-card p{margin:0 0 12px;color:#413c35;font-size:14.5px}
.aso-actions{display:flex;flex-wrap:wrap;gap:10px;margin-top:12px}
.aso-companion{margin-top:14px;padding-top:12px;border-top:1px dashed #d8c6ab;font-size:13.5px;color:#4a433b}
.aso-companion a{color:var(--accent);font-weight:600;text-decoration:none}
.aso-companion a:hover{text-decoration:underline}
footer{margin-top:28px;font-size:13px;color:var(--muted);display:flex;flex-wrap:wrap;gap:14px}
footer a{color:var(--muted);text-decoration:none}
`;

function hreflangBlock(zhUrl, zhTwUrl, enUrl) {
  return [
    `<link rel="alternate" hreflang="zh-Hans" href="${escapeHtml(zhUrl)}" />`,
    `<link rel="alternate" hreflang="zh-Hant" href="${escapeHtml(zhTwUrl)}" />`,
    `<link rel="alternate" hreflang="en" href="${escapeHtml(enUrl)}" />`,
    `<link rel="alternate" hreflang="x-default" href="${escapeHtml(zhUrl)}" />`,
  ].join('\n  ');
}

export const ASO_CARD_COPY = {
  zh: {
    eyebrow: 'App 配套 · 移动端延伸修学',
    iosBtn: 'App Store 下载',
    playBtn: 'Google Play 下载',
    categories: {
      sutras: {
        title: '在 BuddhaChat App 中读经、看白话讲解',
        body: '收录四千余部佛典中文原文，支持简繁切换、逐段朗读与 AI 白话讲解。讲解由 AI 生成，仅供参考。',
        iosLabel: 'App Store（读经专页）',
      },
      dailyPractice: {
        title: '用 BuddhaChat App 做每日功课',
        body: '内有坐禅、木鱼、持咒诵经、念佛等每日功课，以及可设睡眠定时的冥想音乐。',
        iosLabel: 'App Store（日常修行专页）',
      },
      masterTalks: {
        title: '在 BuddhaChat App 听法师开示',
        body: '汇集 1,700 余场法师开示视频，以及问答文章与法师资料，可收藏回看。',
        iosLabel: 'App Store（法师开示专页）',
      },
      askAi: {
        title: '有具体问题？可以在 BuddhaChat App 里问 AI',
        body: '受佛法启发的 AI 对话，可以打字或语音提问。回答由 AI 生成，仅供参考，不是医疗、法律或财务建议。',
        iosLabel: 'App Store（AI 问答专页）',
      },
    },
    companion: {
      'pocket-sutras': {
        prefix: '只想纯粹阅读典籍？了解免费独立 App：',
        linkText: '随身典籍（Pocket Sutras）— 免费、无广告、无内购',
      },
      'mind-at-rest': {
        prefix: '只想纯粹听冥想与助眠音乐？了解免费独立 App：',
        linkText: '息心冥想（Mind at Rest）— 免费、无广告、无内购',
      },
      family: {
        prefix: 'BuddhaChat 的三款 App：',
        linkText: '对比 BuddhaChat、息心冥想与随身典籍 →',
      },
    },
    guides: {
      'heart-sutra-plain-guide': '阅读《心经》分段白话与念诵指南 →',
      'diamond-sutra-plain-guide': '阅读《金刚经》四处名句白话解读 →',
      'ksitigarbha-sutra-reading-guide': '阅读《地藏经》读诵入门指南 →',
      'buddhist-scripture-reading-apps': '读佛经与听经 App 怎么选 →',
      'beginner-buddhism-and-ai-dharma-apps': '初学佛、念佛与 AI 问佛 App 指南 →',
      'meditation-and-sleep-music-apps': '禅修、无广告冥想与助眠音乐 App 指南 →',
      'buddhist-calm-for-anxiety-sleep': '查看 5 分钟佛法静心练习 →',
    },
  },
  zhTw: {
    eyebrow: 'App 配套 · 行動端延伸修學',
    iosBtn: 'App Store 下載',
    playBtn: 'Google Play 下載',
    categories: {
      sutras: {
        title: '在 BuddhaChat App 中讀經、看白話講解',
        body: '收錄四千餘部佛典中文原文，支援簡繁切換、逐段朗讀與 AI 白話講解。講解由 AI 生成，僅供參考。',
        iosLabel: 'App Store（讀經專頁）',
      },
      dailyPractice: {
        title: '用 BuddhaChat App 做每日功課',
        body: '內有坐禪、木魚、持咒誦經、念佛等每日功課，以及可設睡眠定時的冥想音樂。',
        iosLabel: 'App Store（日常修行專頁）',
      },
      masterTalks: {
        title: '在 BuddhaChat App 聽法師開示',
        body: '匯集 1,700 餘場法師開示影片，以及問答文章與法師資料，可收藏回看。',
        iosLabel: 'App Store（法師開示專頁）',
      },
      askAi: {
        title: '有具體問題？可以在 BuddhaChat App 裡問 AI',
        body: '受佛法啟發的 AI 對話，可以打字或語音提問。回答由 AI 生成，僅供參考，不是醫療、法律或財務建議。',
        iosLabel: 'App Store（AI 問答專頁）',
      },
    },
    companion: {
      'pocket-sutras': {
        prefix: '只想純粹閱讀典籍？了解免費獨立 App：',
        linkText: '隨身典籍（Pocket Sutras）— 免費、無廣告、無內購',
      },
      'mind-at-rest': {
        prefix: '只想純粹聽冥想與助眠音樂？了解免費獨立 App：',
        linkText: '息心冥想（Mind at Rest）— 免費、無廣告、無內購',
      },
      family: {
        prefix: 'BuddhaChat 的三款 App：',
        linkText: '對比 BuddhaChat、息心冥想與隨身典籍 →',
      },
    },
    guides: {
      'heart-sutra-plain-guide': '閱讀《心經》分段白話與念誦指南 →',
      'diamond-sutra-plain-guide': '閱讀《金剛經》四處名句白話解讀 →',
      'ksitigarbha-sutra-reading-guide': '閱讀《地藏經》讀誦入門指南 →',
      'buddhist-scripture-reading-apps': '讀佛經與聽經 App 怎麼選 →',
      'beginner-buddhism-and-ai-dharma-apps': '初學佛、念佛與 AI 問佛 App 指南 →',
      'meditation-and-sleep-music-apps': '禪修、無廣告冥想與助眠音樂 App 指南 →',
      'buddhist-calm-for-anxiety-sleep': '查看 5 分鐘佛法靜心練習 →',
    },
  },
  en: {
    eyebrow: 'Companion App · Continue on Mobile',
    iosBtn: 'Get on App Store',
    playBtn: 'Get on Google Play',
    categories: {
      sutras: {
        title: 'Read & Listen to Buddhist Sutras in the BuddhaChat App',
        body: '4,000+ Buddhist texts in Chinese, with read-aloud and AI plain-language explanations. Explanations are AI-generated and for reference only.',
        iosLabel: 'App Store (Sutras Edition)',
      },
      dailyPractice: {
        title: 'Keep a Daily Practice in BuddhaChat',
        body: 'Sitting meditation, wooden fish, mantra and sutra recitation and nianfo, plus meditation music with a sleep timer.',
        iosLabel: 'App Store (Daily Practice)',
      },
      masterTalks: {
        title: 'Watch Dharma Talks in the BuddhaChat App',
        body: '1,700+ Dharma talk videos, plus Q&A articles and profiles of Buddhist masters, on iOS and Android.',
        iosLabel: 'App Store (Master Talks)',
      },
      askAi: {
        title: 'Have a Specific Question? Ask the AI in BuddhaChat',
        body: 'An AI companion inspired by Buddhist teachings; type or speak your question. Replies are AI-generated, for reference only, and not medical, legal or financial advice.',
        iosLabel: 'App Store (Ask AI Dharma)',
      },
    },
    companion: {
      'pocket-sutras': {
        prefix: 'Only want to read the texts? See our free companion app: ',
        linkText: 'Pocket Sutras: texts in Chinese, no ads, no in-app purchases',
      },
      'mind-at-rest': {
        prefix: 'Only want meditation and sleep music? See our free companion app: ',
        linkText: 'Mind at Rest: no ads, no in-app purchases',
      },
      family: {
        prefix: 'The three BuddhaChat apps: ',
        linkText: 'Compare BuddhaChat, Mind at Rest and Pocket Sutras →',
      },
    },
    guides: {
      'heart-sutra-plain-guide': 'Read the Heart Sutra Plain-Language Guide →',
      'diamond-sutra-plain-guide': 'Read Four Famous Passages of the Diamond Sutra →',
      'ksitigarbha-sutra-reading-guide': 'Read the Ksitigarbha Sutra Recitation Guide →',
      'buddhist-scripture-reading-apps': 'How to Choose a Buddhist Scripture Reading App →',
      'beginner-buddhism-and-ai-dharma-apps': 'Apps for Beginners, Daily Practice & AI Dharma Q&A →',
      'meditation-and-sleep-music-apps': 'Ad-Free Meditation, Sitting & Sleep Music Apps →',
      'buddhist-calm-for-anxiety-sleep': 'Try the 5-Minute Buddhist Calm Practice →',
    },
  },
};

export function renderAsoConversionCard(hub, langKey) {
  const profile = resolveDharmaHubAsoProfile(hub.slug);
  const copy = ASO_CARD_COPY[langKey];
  const cat = copy.categories[profile.category];
  const companionHref = profile.companionApp
    ? localizedAppPath(langKey, profile.companionApp)
    : localizedAppPath(langKey);
  const companionCopy = profile.companionApp
    ? copy.companion[profile.companionApp]
    : copy.companion.family;
  const guideLabel =
    profile.guideSlug && Object.hasOwn(copy.guides, profile.guideSlug)
      ? String(copy.guides[profile.guideSlug] ?? '').trim()
      : '';
  const guideBtnHtml =
    profile.guideSlug && guideLabel
      ? `<a class="btn sec" href="${escapeHtml(localizedGuidePath(langKey, profile.guideSlug))}">${escapeHtml(guideLabel)}</a>`
      : '';

  return `<aside class="aso-card" data-aso-category="${escapeHtml(profile.category)}">
      <span class="aso-eyebrow">${escapeHtml(copy.eyebrow)}</span>
      <h2>${escapeHtml(cat.title)}</h2>
      <p>${escapeHtml(cat.body)}</p>
      <div class="aso-actions">
        <a class="btn" href="${escapeHtml(profile.cppUrl)}" target="_blank" rel="noopener noreferrer">${escapeHtml(cat.iosLabel)}</a>
        <a class="btn sec" href="${escapeHtml(profile.googlePlayUrl)}" target="_blank" rel="noopener noreferrer">${escapeHtml(copy.playBtn)}</a>
        ${guideBtnHtml}
      </div>
      <div class="aso-companion">${escapeHtml(companionCopy.prefix)}<a href="${escapeHtml(companionHref)}">${escapeHtml(companionCopy.linkText)}</a></div>
    </aside>`;
}

function renderHubPage(hub, langKey, allHubs) {
  const cfg = LANG_CONFIG[langKey];
  const ed = hub.editorial[langKey];
  const titleText = langKey === 'en' ? hub.en : langKey === 'zhTw' ? hub.zhTw : hub.zh;
  const zhUrl = `${ORIGIN}/dharma/${encodeURIComponent(hub.slug)}/`;
  const zhTwUrl = `${ORIGIN}/dharma/zh-hant/${encodeURIComponent(hub.slug)}/`;
  const enUrl = `${ORIGIN}/dharma/en/${encodeURIComponent(hub.slug)}/`;
  const canonicalUrl = langKey === 'en' ? enUrl : langKey === 'zhTw' ? zhTwUrl : zhUrl;
  const dirUrl = `${ORIGIN}${cfg.prefix}/`;
  const fullTitle = `${titleText} | ${cfg.brand}`;

  const topicEntity = ENTITY_GRAPH.topics?.[hub.slug];
  const ldGraph = [
    {
      '@context': 'https://schema.org',
      '@type': 'CollectionPage',
      name: titleText,
      description: ed.metaDesc || ed.answerFirst,
      url: canonicalUrl,
      inLanguage: cfg.htmlLang,
      numberOfItems: (hub.articles?.length || 0) + (hub.videos?.length || 0) + (hub.sutras?.length || 0),
      ...(topicEntity?.sameAs?.length
        ? {
            about: {
              '@type': 'Thing',
              name: titleText,
              sameAs: topicEntity.sameAs,
            },
          }
        : {}),
      publisher: { '@type': 'Organization', name: 'BuddhaChat', url: ORIGIN },
    },
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: cfg.homeLabel, item: `${ORIGIN}/` },
        { '@type': 'ListItem', position: 2, name: cfg.dirLabel, item: dirUrl },
        { '@type': 'ListItem', position: 3, name: titleText, item: canonicalUrl },
      ],
    },
  ];
  if (Array.isArray(ed.faqs) && ed.faqs.length) {
    ldGraph.push({
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: ed.faqs.map((f) => ({
        '@type': 'Question',
        name: f.q,
        acceptedAnswer: { '@type': 'Answer', text: f.a },
      })),
    });
  }

  const sutrasHtml = hub.sutras?.length
    ? `<section class="card"><h2>${cfg.sutrasHeading}</h2><ul class="link-grid">${hub.sutras
        .map(
          (s) =>
            `<li><a href="/sutra/?book=${encodeURIComponent(s.key)}">《${escapeHtml(s.title)}》</a><span class="meta">${escapeHtml(s.author || '')}${s.category ? ` · ${escapeHtml(s.category)}` : ''}</span></li>`,
        )
        .join('')}</ul></section>`
    : '';

  const articlesHtml = hub.articles?.length
    ? `<section class="card"><h2>${cfg.articlesHeading}（${hub.articles.length}）</h2><ul class="link-grid">${hub.articles
        .map(
          (a) =>
            `<li><a href="https://yuanhui.buddhachat.online/articles/${encodeURIComponent(a.id)}">${escapeHtml(a.title)}</a><span class="meta">${escapeHtml(a.answerFirst || '')}</span></li>`,
        )
        .join('')}</ul></section>`
    : '';

  const videosHtml = hub.videos?.length
    ? `<section class="card"><h2>${cfg.videosHeading}（${hub.videos.length}）</h2><ul class="link-grid">${hub.videos
        .map(
          (v) =>
            `<li><a href="/videos/video/${encodeURIComponent(v.id)}">${escapeHtml(v.title)}</a><span class="meta">${escapeHtml(v.author || 'BuddhaChat')}${v.answerFirst ? ` · ${escapeHtml(v.answerFirst.slice(0, 68))}` : ''}</span></li>`,
        )
        .join('')}</ul></section>`
    : '';

  const mastersHtml = hub.masters?.length
    ? `<section class="card"><h2>${cfg.mastersHeading}</h2><ul class="pill-list">${hub.masters
        .map(
          (m) =>
            `<li><a href="/masters/p/${encodeURIComponent(m.id)}/">${escapeHtml(langKey === 'en' && m.name_en ? `${m.name_en} (${m.name})` : m.name)}</a></li>`,
        )
        .join('')}</ul></section>`
    : '';

  const relatedHubs = allHubs
    .filter((other) => other.slug !== hub.slug && other.group === hub.group)
    .slice(0, 10);
  const relatedHtml = relatedHubs.length
    ? `<nav class="card" aria-label="${cfg.relatedHeading}"><h2>${cfg.relatedHeading}</h2><ul class="pill-list">${relatedHubs
        .map((r) => {
          const rTitle = langKey === 'en' ? r.en : langKey === 'zhTw' ? r.zhTw : r.zh;
          return `<li><a href="${cfg.prefix}/${encodeURIComponent(r.slug)}/">${escapeHtml(rTitle)}</a></li>`;
        })
        .join('')}</ul></nav>`
    : '';

  return `<!doctype html>
<html lang="${cfg.htmlLang}">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${escapeHtml(fullTitle)}</title>
  <meta name="description" content="${escapeHtml(ed.metaDesc || ed.answerFirst)}" />
  <link rel="canonical" href="${escapeHtml(canonicalUrl)}" />
  ${hreflangBlock(zhUrl, zhTwUrl, enUrl)}
  <meta property="og:title" content="${escapeHtml(fullTitle)}" />
  <meta property="og:description" content="${escapeHtml(ed.metaDesc || ed.answerFirst)}" />
  <meta property="og:type" content="article" />
  <meta property="og:url" content="${escapeHtml(canonicalUrl)}" />
  <meta property="og:locale" content="${cfg.ogLocale}" />
  <meta property="og:site_name" content="BuddhaChat" />
  <meta property="og:image" content="${ORIGIN}/share/official-card-v1.jpg" />
  <meta name="twitter:card" content="summary_large_image" />
  <script type="application/ld+json">${escapeJsonLd(ldGraph)}</script>
  <style>${STYLES}</style>
</head>
<body>
  <div class="wrap">
    <div class="topbar">
      <nav aria-label="Breadcrumb"><a href="/">${cfg.homeLabel}</a> / <a href="${cfg.prefix}/">${cfg.dirLabel}</a> / <span>${escapeHtml(titleText)}</span></nav>
      <div class="lang-switch">
        <a href="/dharma/${encodeURIComponent(hub.slug)}/" class="${langKey === 'zh' ? 'active' : ''}">简体</a>
        <a href="/dharma/zh-hant/${encodeURIComponent(hub.slug)}/" class="${langKey === 'zhTw' ? 'active' : ''}">繁體</a>
        <a href="/dharma/en/${encodeURIComponent(hub.slug)}/" class="${langKey === 'en' ? 'active' : ''}">English</a>
      </div>
    </div>
    <article class="hero">
      <h1>${escapeHtml(titleText)}</h1>
      <div class="answer-box"><strong>${cfg.answerHeading}：</strong>${escapeHtml(ed.answerFirst)}</div>
      <h2>${cfg.pointsHeading}</h2>
      <ul class="kp-list">${(ed.keyPoints || []).map((kp) => `<li>${escapeHtml(kp)}</li>`).join('')}</ul>
      <div class="cta-row">
        <a class="btn" href="${cfg.downloadHref}">${cfg.downloadLabel}</a>
        <a class="btn sec" href="/music/">${cfg.musicLabel}${hub.musicScene ? `（${escapeHtml(hub.musicScene)}）` : ''}</a>
      </div>
    </article>
    <section class="card faq">
      <h2>${cfg.faqHeading}</h2>
      <dl>${(ed.faqs || []).map((f) => `<dt>${escapeHtml(f.q)}</dt><dd>${escapeHtml(f.a)}</dd>`).join('')}</dl>
    </section>
    ${renderAsoConversionCard(hub, langKey)}
    ${sutrasHtml}
    ${articlesHtml}
    ${videosHtml}
    ${mastersHtml}
    ${relatedHtml}
    <footer>
      <a href="/">${cfg.homeLabel}</a>
      <a href="${cfg.prefix}/">${cfg.dirLabel}</a>
      <a href="${localizedAppPath(langKey)}">${langKey === 'en' ? 'BuddhaChat Apps' : 'BuddhaChat App 家族'}</a>
      <a href="/sutra/">${langKey === 'en' ? 'Scriptures' : '在线佛典大全'}</a>
      <a href="/videos/">${langKey === 'en' ? 'Dharma Talks' : '法师开示视频'}</a>
      <a href="/masters/">${langKey === 'en' ? 'Masters Archive' : '法师与名家典藏'}</a>
      <a href="/music/">${langKey === 'en' ? 'Meditation Music' : '佛乐数字禅房'}</a>
      <a href="https://yuanhui.buddhachat.online/">${langKey === 'en' ? 'Venerable Yuanhui' : '释源慧法师'}</a>
      <a href="https://wanxing.buddhachat.online/">${langKey === 'en' ? 'Master Wanxing' : '释万行法师'}</a>
    </footer>
  </div>
</body>
</html>`;
}

function renderDirectoryPage(hubs, langKey) {
  const cfg = LANG_CONFIG[langKey];
  const zhUrl = `${ORIGIN}/dharma/`;
  const zhTwUrl = `${ORIGIN}/dharma/zh-hant/`;
  const enUrl = `${ORIGIN}/dharma/en/`;
  const canonicalUrl = langKey === 'en' ? enUrl : langKey === 'zhTw' ? zhTwUrl : zhUrl;

  const groups = new Map();
  for (const h of hubs) {
    if (!groups.has(h.group)) groups.set(h.group, []);
    groups.get(h.group).push(h);
  }
  const sectionsHtml = Array.from(groups.entries())
    .map(([groupName, list]) => {
      const items = list
        .map((h) => {
          const t = langKey === 'en' ? h.en : langKey === 'zhTw' ? h.zhTw : h.zh;
          const desc = (h.editorial[langKey]?.metaDesc || '').slice(0, 88);
          return `<li><a href="${cfg.prefix}/${encodeURIComponent(h.slug)}/">${escapeHtml(t)}</a><span class="meta">${escapeHtml(desc)}</span></li>`;
        })
        .join('');
      return `<section class="card"><h2>${escapeHtml(groupName)}（${list.length}）</h2><ul class="link-grid">${items}</ul></section>`;
    })
    .join('');

  const ld = {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: cfg.dirH1,
    description: cfg.dirDesc,
    url: canonicalUrl,
    inLanguage: cfg.htmlLang,
    numberOfItems: hubs.length,
    publisher: { '@type': 'Organization', name: 'BuddhaChat', url: ORIGIN },
  };

  return `<!doctype html>
<html lang="${cfg.htmlLang}">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${escapeHtml(cfg.dirTitle)}</title>
  <meta name="description" content="${escapeHtml(cfg.dirDesc)}" />
  <link rel="canonical" href="${escapeHtml(canonicalUrl)}" />
  ${hreflangBlock(zhUrl, zhTwUrl, enUrl)}
  <meta property="og:title" content="${escapeHtml(cfg.dirTitle)}" />
  <meta property="og:description" content="${escapeHtml(cfg.dirDesc)}" />
  <meta property="og:type" content="website" />
  <meta property="og:url" content="${escapeHtml(canonicalUrl)}" />
  <meta property="og:locale" content="${cfg.ogLocale}" />
  <meta property="og:image" content="${ORIGIN}/share/official-card-v1.jpg" />
  <script type="application/ld+json">${escapeJsonLd(ld)}</script>
  <style>${STYLES}</style>
</head>
<body>
  <div class="wrap">
    <div class="topbar">
      <nav aria-label="Breadcrumb"><a href="/">${cfg.homeLabel}</a> / <span>${cfg.dirLabel}</span></nav>
      <div class="lang-switch">
        <a href="/dharma/" class="${langKey === 'zh' ? 'active' : ''}">简体</a>
        <a href="/dharma/zh-hant/" class="${langKey === 'zhTw' ? 'active' : ''}">繁體</a>
        <a href="/dharma/en/" class="${langKey === 'en' ? 'active' : ''}">English</a>
      </div>
    </div>
    <header class="hero">
      <h1>${escapeHtml(cfg.dirH1)}</h1>
      <p>${escapeHtml(cfg.dirLead)}</p>
    </header>
    ${sectionsHtml}
    <footer>
      <a href="/">${cfg.homeLabel}</a>
      <a href="${localizedAppPath(langKey)}">${langKey === 'en' ? 'BuddhaChat Apps' : 'BuddhaChat App 家族'}</a>
      <a href="/sutra/">${langKey === 'en' ? 'Scriptures' : '在线佛典大全'}</a>
      <a href="/videos/">${langKey === 'en' ? 'Dharma Talks' : '法师开示视频'}</a>
      <a href="/masters/">${langKey === 'en' ? 'Masters Archive' : '法师与名家典藏'}</a>
      <a href="/music/">${langKey === 'en' ? 'Meditation Music' : '佛乐数字禅房'}</a>
    </footer>
  </div>
</body>
</html>`;
}

export async function buildDharmaHubs({ rootDir = root } = {}) {
  const hubsDataPath = path.join(rootDir, 'src/content/dharma-hubs-data.json');
  let hubs = [];
  try {
    hubs = JSON.parse(await readFile(hubsDataPath, 'utf8'));
  } catch {
    console.warn('No src/content/dharma-hubs-data.json found; skipping dharma hub generation.');
    return { pageCount: 0, sitemapUrls: [] };
  }

  const sitemapUrls = [];
  for (const langKey of ['zh', 'zhTw', 'en']) {
    const cfg = LANG_CONFIG[langKey];
    const baseDir = path.join(rootDir, 'dist', cfg.prefix.replace(/^\//, ''));
    await mkdir(baseDir, { recursive: true });
    await writeFile(path.join(baseDir, 'index.html'), renderDirectoryPage(hubs, langKey), 'utf8');
    sitemapUrls.push({ loc: `${ORIGIN}${cfg.prefix}/`, priority: '0.9' });

    for (const hub of hubs) {
      const slugDir = path.join(baseDir, hub.slug);
      await mkdir(slugDir, { recursive: true });
      await writeFile(path.join(slugDir, 'index.html'), renderHubPage(hub, langKey, hubs), 'utf8');
      sitemapUrls.push({ loc: `${ORIGIN}${cfg.prefix}/${encodeURIComponent(hub.slug)}/`, priority: '0.8' });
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
  await writeFile(path.join(rootDir, 'dist/sitemap-dharma.xml'), sitemapXml, 'utf8');
  return { pageCount: sitemapUrls.length, sitemapUrls };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const result = await buildDharmaHubs();
  if (result.pageCount > 0) {
    console.log(`Built ${result.pageCount} trilingual Dharma Topic Hub pages + dist/sitemap-dharma.xml`);
  }
}
