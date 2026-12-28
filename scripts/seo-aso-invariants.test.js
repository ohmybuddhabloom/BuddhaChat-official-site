import { createHash } from 'node:crypto';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import process from 'node:process';
import { describe, expect, it } from 'vitest';
import * as OpenCC from 'opencc-js';

import { ASO_PAGES } from './aso-landing-data.mjs';
import {
  ORIGIN,
  STORE_LINKS,
  SCRIPTURE_HUB_SLUGS,
  PRACTICE_HUB_SLUGS,
  MASTER_HUB_SLUGS,
  GUIDE_BY_HUB_SLUG,
  localizedAppPath,
  localizedGuidePath,
  resolveDharmaHubAsoProfile,
} from './aso-store-config.mjs';
import { buildAsoLandingPages, renderAsoPage } from './build-aso-landing-pages.mjs';
import { ASO_CARD_COPY, renderAsoConversionCard } from './build-dharma-hubs.mjs';

const LANG_KEYS = ['zh', 'zhTw', 'en'];
const HREFLANG_BY_KEY = { zh: 'zh-Hans', zhTw: 'zh-Hant', en: 'en' };
const HTML_LANG_BY_KEY = { zh: 'zh-CN', zhTw: 'zh-TW', en: 'en' };
const OG_LOCALE_BY_KEY = { zh: 'zh_CN', zhTw: 'zh_TW', en: 'en_US' };
const RESERVED_LOCALE_SEGMENTS = new Set(['en', 'zh-hant']);

// 英文页有意保留中文经文原文的白名单（附明确理由）：
// 仅限《心经》与《金刚经》两篇白话指南页的 .verse-orig 原文对照区，其余任意英文页与区块一律禁汉字与中文全角标点。
const EN_CJK_WHITELIST_PAGE_IDS = new Set([
  'heart-sutra-plain-guide',
  'diamond-sutra-plain-guide',
]);

// 繁体页 OpenCC 一对多常见正字白名单（非简体泄漏）：
// - 台：台湾通用写法（台灣、多台裝置、綜合平台）
// - 云：《金刚经》经文原句「應云何住？云何降伏其心？」中「云」表「说」（非「雲」之简体）
// - 干：繁体本字「干擾」（非「幹/乾」之简体）
// - 群：港台标准写法「社群」（「羣」为旧异体）
const TW_SHARED_HAN_WHITELIST = new Set(['台', '云', '干', '群']);

function parseSingleCharMap(dictGroups) {
  const map = new Map();
  for (const group of dictGroups) {
    for (const dictStr of group) {
      for (const entry of dictStr.split('|')) {
        const [k, v] = entry.split(' ');
        if (k && v && [...k].length === 1 && [...v].length === 1) {
          map.set(k, v);
        }
      }
    }
  }
  return map;
}

const s2tChars = parseSingleCharMap(OpenCC.Locale.from.cn);
const t2sChars = parseSingleCharMap(OpenCC.Locale.to.cn);
const s2tTargets = new Set(s2tChars.values());
const t2sTargets = new Set(t2sChars.values());

const STRICT_SIMP_ONLY = new Set(
  [...s2tChars.entries()]
    .filter(([s, t]) => s !== t && !s2tTargets.has(s) && !t2sChars.has(s) && !TW_SHARED_HAN_WHITELIST.has(s))
    .map(([s]) => s),
);
const STRICT_TRAD_ONLY = new Set(
  [...t2sChars.entries()]
    .filter(([t, s]) => t !== s && !t2sTargets.has(t) && !s2tChars.has(t))
    .map(([t]) => t),
);

function parseHtml(html) {
  return new DOMParser().parseFromString(html, 'text/html');
}

function renderAll30Pages() {
  const entries = [];
  for (const page of ASO_PAGES) {
    for (const langKey of LANG_KEYS) {
      const routePath = page.paths[langKey];
      const canonical = `${ORIGIN}${routePath}`;
      const html = renderAsoPage(page, langKey);
      const doc = parseHtml(html);
      entries.push({ page, langKey, routePath, canonical, html, doc });
    }
  }
  return entries;
}

describe('SEO/ASO 隐式不变量与有限集合穷尽验证（30 页 + 64 专题）', () => {
  const all30 = renderAll30Pages();
  const byCanonical = new Map(all30.map((entry) => [entry.canonical, entry]));

  it('I1（穷尽枚举 30 页）：三语 hreflang 构成严格等价类（自反、对称、传递、x-default 指向同组 zh-Hans），canonical/og:url/JSON-LD/面包屑完全自指一致', () => {
    expect(all30).toHaveLength(30);
    expect(byCanonical.size).toBe(30);

    const hreflangMaps = new Map();
    for (const entry of all30) {
      const { doc, canonical, langKey, page } = entry;

      // 1) canonical 自指，且 og:url 与之完全一致。
      const canonicalEl = doc.querySelector('link[rel="canonical"]');
      expect(canonicalEl?.getAttribute('href')).toBe(canonical);
      expect(doc.querySelector('meta[property="og:url"]')?.getAttribute('content')).toBe(canonical);
      expect(doc.documentElement.getAttribute('lang')).toBe(HTML_LANG_BY_KEY[langKey]);
      expect(doc.querySelector('meta[property="og:locale"]')?.getAttribute('content')).toBe(OG_LOCALE_BY_KEY[langKey]);

      // 2) 恰好 4 条 hreflang（zh-Hans、zh-Hant、en、x-default），无重复。
      const alternates = [...doc.querySelectorAll('link[rel="alternate"][hreflang]')];
      expect(alternates).toHaveLength(4);
      const map = Object.fromEntries(alternates.map((el) => [el.getAttribute('hreflang'), el.getAttribute('href')]));
      expect(Object.keys(map).sort()).toEqual(['en', 'x-default', 'zh-Hans', 'zh-Hant']);

      // 3) 自反：本语言 hreflang 指向自身 canonical；x-default 指向同组 zh-Hans。
      expect(map[HREFLANG_BY_KEY[langKey]]).toBe(canonical);
      expect(map['x-default']).toBe(map['zh-Hans']);
      expect(map['zh-Hans']).toBe(`${ORIGIN}${page.paths.zh}`);
      expect(map['zh-Hant']).toBe(`${ORIGIN}${page.paths.zhTw}`);
      expect(map.en).toBe(`${ORIGIN}${page.paths.en}`);
      hreflangMaps.set(canonical, map);

      // 4) 语言切换器仅高亮当前语言，且 3 个 href 对应同组三语。
      const switchLinks = [...doc.querySelectorAll('.lang-switch a')];
      expect(switchLinks).toHaveLength(3);
      const activeLinks = switchLinks.filter((a) => a.classList.contains('active'));
      expect(activeLinks).toHaveLength(1);
      expect(activeLinks[0].getAttribute('href')).toBe(page.paths[langKey]);
      expect(switchLinks.map((a) => a.getAttribute('href'))).toEqual([page.paths.zh, page.paths.zhTw, page.paths.en]);

      // 5) JSON-LD 主对象 URL 与面包屑最后一项均指向 canonical。
      const ld = JSON.parse(doc.querySelector('script[type="application/ld+json"]').textContent);
      const primary = ld.find((n) => ['CollectionPage', 'SoftwareApplication', 'Article'].includes(n['@type']));
      expect(primary.mainEntityOfPage || primary.url).toBe(canonical);
      expect(primary.inLanguage).toBe(HTML_LANG_BY_KEY[langKey]);
      const bc = ld.find((n) => n['@type'] === 'BreadcrumbList');
      expect(bc.itemListElement.at(-1).item).toBe(canonical);
    }

    // 6) 对称性与传递性：任意 A 指向 B，则 B 必存在于 30 页中且 B 的整组 hreflang 集合与 A 完全相等。
    for (const [sourceUrl, sourceMap] of hreflangMaps.entries()) {
      for (const targetUrl of Object.values(sourceMap)) {
        expect(byCanonical.has(targetUrl), `dangling hreflang target ${targetUrl} from ${sourceUrl}`).toBe(true);
        const targetMap = hreflangMaps.get(targetUrl);
        expect(targetMap).toEqual(sourceMap);
      }
    }
  });

  it('I2（穷尽枚举四处清单）：实际生成 30 个文件 ↔ dist/sitemap-aso.xml ↔ public/sitemap-official.xml ↔ public/llms.txt 严格 1:1 双射', async () => {
    const tmpRoot = await mkdtemp(path.join(os.tmpdir(), 'bc-seo-inv-'));
    try {
      const built = await buildAsoLandingPages({ rootDir: tmpRoot });
      expect(built.pageCount).toBe(30);
      expect(built.generatedFiles).toHaveLength(30);

      const expectedUrls = all30.map((e) => e.canonical).sort();

      // 1) dist/sitemap-aso.xml 合法且与实际文件一一对应、无重复。
      const asoSitemap = await readFile(built.sitemapPath, 'utf8');
      const asoLocs = [...asoSitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
      expect(new Set(asoLocs).size).toBe(30);
      expect([...asoLocs].sort()).toEqual(expectedUrls);

      // 2) 每个生成文件均在 tmpRoot/dist 内且路径反推 URL 恰好等于 expectedUrls。
      const distDir = path.resolve(tmpRoot, 'dist');
      const fileUrls = built.generatedFiles.map((f) => {
        const rel = path.relative(distDir, f);
        expect(rel.startsWith('..')).toBe(false);
        expect(rel.endsWith(`${path.sep}index.html`)).toBe(true);
        const route = `/${rel.slice(0, -`${path.sep}index.html`.length).split(path.sep).join('/')}/`;
        return `${ORIGIN}${route}`;
      });
      expect([...fileUrls].sort()).toEqual(expectedUrls);

      // 3) public/sitemap-official.xml 中所有 /apps/ 与 /guides/ 条目严格 1:1 匹配。
      const officialSitemap = await readFile(path.join(process.cwd(), 'public/sitemap-official.xml'), 'utf8');
      const officialAsoLocs = [...officialSitemap.matchAll(/<loc>([^<]+)<\/loc>/g)]
        .map((m) => m[1])
        .filter((u) => /\/(?:apps|guides)\//.test(u));
      expect(new Set(officialAsoLocs).size).toBe(30);
      expect([...officialAsoLocs].sort()).toEqual(expectedUrls);

      // 4) public/sitemap.xml 注册了 sitemap-aso.xml、sitemap-official.xml、sitemap-dharma.xml 且无重复。
      const masterIndex = await readFile(path.join(process.cwd(), 'public/sitemap.xml'), 'utf8');
      const indexLocs = [...masterIndex.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
      expect(new Set(indexLocs).size).toBe(indexLocs.length);
      expect(indexLocs).toContain(`${ORIGIN}/sitemap-aso.xml`);
      expect(indexLocs).toContain(`${ORIGIN}/sitemap-official.xml`);
      expect(indexLocs).toContain(`${ORIGIN}/sitemap-dharma.xml`);

      // 5) public/llms.txt 中所有 /apps/ 与 /guides/ 链接与 30 页严格 1:1 匹配。
      const llmsTxt = await readFile(path.join(process.cwd(), 'public/llms.txt'), 'utf8');
      const llmsAsoUrls = [...llmsTxt.matchAll(/https:\/\/www\.buddhachat\.online\/(?:apps|guides)\/[^\s)]*/g)].map((m) => m[0]);
      expect(new Set(llmsAsoUrls).size).toBe(30);
      expect([...llmsAsoUrls].sort()).toEqual(expectedUrls);
    } finally {
      await rm(tmpRoot, { recursive: true, force: true });
    }
  });

  it('I3（穷尽枚举 30 页 × 有/无尾斜杠）：vercel.json 首条命中规则均为对应静态 index.html，不被 /:path* 兜底劫持，且 slug 不撞保留语言段', async () => {
    const config = JSON.parse(await readFile(path.join(process.cwd(), 'vercel.json'), 'utf8'));
    const prodRewrites = config.rewrites.filter((r) => !r.has);

    function matchVercelRewrite(pathname) {
      for (const rule of prodRewrites) {
        if (rule.source === pathname) return rule.destination;
        const m = rule.source.match(/^(\/[a-z0-9/-]+)\/:slug(\/?)$/);
        if (m) {
          const [, prefix, trailingSlash] = m;
          const rx = new RegExp(`^${prefix.replace(/\//g, '\\/')}\\/([^/]+)${trailingSlash ? '\\/' : ''}$`);
          const hit = pathname.match(rx);
          if (hit) return rule.destination.replace(':slug', hit[1]);
        }
        if (rule.source === '/:path*/' && pathname.endsWith('/')) return rule.destination;
        if (rule.source === '/:path*') return rule.destination;
      }
      return null;
    }

    for (const page of ASO_PAGES) {
      expect(RESERVED_LOCALE_SEGMENTS.has(page.id), `reserved slug ${page.id}`).toBe(false);
    }

    for (const { routePath } of all30) {
      const expectedDest = `${routePath}index.html`;
      const noTrailing = routePath.slice(0, -1);
      expect(matchVercelRewrite(routePath), `rewrite mismatch for ${routePath}`).toBe(expectedDest);
      expect(matchVercelRewrite(noTrailing), `rewrite mismatch for ${noTrailing}`).toBe(expectedDest);
    }
  });

  it('I4（穷尽枚举 30 页）：标题与描述长度全部达标（中文 title 8–30 / desc 30–80；英文 title 10–60 / desc 50–155），且 30 页 title/metaDesc/h1 互不重复', () => {
    const seenTitles = new Set();
    const seenDescs = new Set();
    const seenH1s = new Set();

    for (const { page, langKey, doc } of all30) {
      const copy = page.copy[langKey];
      const titleLen = [...copy.title].length;
      const descLen = [...copy.metaDesc].length;
      const tag = `${page.id}.${langKey}`;

      if (langKey === 'en') {
        expect(titleLen, `${tag} title="${copy.title}" (${titleLen})`).toBeGreaterThanOrEqual(10);
        expect(titleLen, `${tag} title="${copy.title}" (${titleLen})`).toBeLessThanOrEqual(60);
        expect(descLen, `${tag} metaDesc="${copy.metaDesc}" (${descLen})`).toBeGreaterThanOrEqual(50);
        expect(descLen, `${tag} metaDesc="${copy.metaDesc}" (${descLen})`).toBeLessThanOrEqual(155);
      } else {
        expect(titleLen, `${tag} title="${copy.title}" (${titleLen})`).toBeGreaterThanOrEqual(8);
        expect(titleLen, `${tag} title="${copy.title}" (${titleLen})`).toBeLessThanOrEqual(30);
        expect(descLen, `${tag} metaDesc="${copy.metaDesc}" (${descLen})`).toBeGreaterThanOrEqual(30);
        expect(descLen, `${tag} metaDesc="${copy.metaDesc}" (${descLen})`).toBeLessThanOrEqual(80);
      }

      // 渲染后的 <title> 和 <meta name="description"> 与数据源一致。
      expect(doc.title).toBe(copy.title);
      expect(doc.querySelector('meta[name="description"]')?.getAttribute('content')).toBe(copy.metaDesc);

      // 全站 30 页 title / metaDesc / h1 各自唯一（防站内关键词自相残杀）。
      expect(seenTitles.has(copy.title), `duplicate title on ${tag}`).toBe(false);
      expect(seenDescs.has(copy.metaDesc), `duplicate metaDesc on ${tag}`).toBe(false);
      expect(seenH1s.has(copy.h1), `duplicate h1 on ${tag}`).toBe(false);
      seenTitles.add(copy.title);
      seenDescs.add(copy.metaDesc);
      seenH1s.add(copy.h1);
    }
  });

  it('I5（穷尽枚举 30 页）：结构化数据 JSON-LD 可解析且与可见 DOM（FAQ 问答、面包屑、Article 标题描述日期、SoftwareApplication 商店链接）逐项一致', () => {
    for (const { page, langKey, doc } of all30) {
      const tag = `${page.id}.${langKey}`;
      const scripts = doc.querySelectorAll('script[type="application/ld+json"]');
      expect(scripts, `${tag} script count`).toHaveLength(1);
      const ld = JSON.parse(scripts[0].textContent);
      expect(Array.isArray(ld)).toBe(true);

      // 1) FAQPage 与可见 <dl><dt>/<dd> 逐条逐字一致。
      const faqNode = ld.find((n) => n['@type'] === 'FAQPage');
      expect(faqNode, `${tag} missing FAQPage`).toBeTruthy();
      const dts = [...doc.querySelectorAll('.faq dt')].map((el) => el.textContent);
      const dds = [...doc.querySelectorAll('.faq dd')].map((el) => el.textContent);
      expect(dts.length, `${tag} empty FAQ`).toBeGreaterThan(0);
      expect(dts.length).toBe(dds.length);
      expect(faqNode.mainEntity).toHaveLength(dts.length);
      for (let i = 0; i < dts.length; i += 1) {
        expect(faqNode.mainEntity[i]['@type']).toBe('Question');
        expect(faqNode.mainEntity[i].name, `${tag} FAQ[${i}].q`).toBe(dts[i]);
        expect(faqNode.mainEntity[i].acceptedAnswer['@type']).toBe('Answer');
        expect(faqNode.mainEntity[i].acceptedAnswer.text, `${tag} FAQ[${i}].a`).toBe(dds[i]);
      }

      // 2) BreadcrumbList 与可见面包屑逐项一致。
      const bcNode = ld.find((n) => n['@type'] === 'BreadcrumbList');
      const crumbEls = [...doc.querySelectorAll('nav[aria-label="Breadcrumb"] > a, nav[aria-label="Breadcrumb"] > span')];
      expect(bcNode.itemListElement).toHaveLength(crumbEls.length);
      for (let i = 0; i < crumbEls.length; i += 1) {
        expect(bcNode.itemListElement[i].position).toBe(i + 1);
        expect(bcNode.itemListElement[i].name).toBe(crumbEls[i].textContent);
        if (crumbEls[i].tagName === 'A') {
          expect(bcNode.itemListElement[i].item).toBe(`${ORIGIN}${crumbEls[i].getAttribute('href')}`);
        }
      }

      // 3) 页面主 Schema 与 H1 / metaDesc / 日期 / 商店链接一致。
      if (page.kind === 'guide') {
        const article = ld.find((n) => n['@type'] === 'Article');
        expect(article.headline).toBe(doc.querySelector('h1').textContent);
        expect(article.description).toBe(doc.querySelector('meta[name="description"]').getAttribute('content'));
        expect(article.datePublished).toMatch(/^\d{4}-\d{2}-\d{2}$/);
        expect(article.dateModified).toMatch(/^\d{4}-\d{2}-\d{2}$/);
        expect(article.datePublished <= article.dateModified).toBe(true);
      } else {
        const apps = ld.filter((n) => n['@type'] === 'SoftwareApplication');
        expect(apps.length).toBeGreaterThanOrEqual(page.kind === 'apps-family' ? 3 : 1);
        const pageHrefs = new Set([...doc.querySelectorAll('a[href]')].map((a) => a.getAttribute('href')));
        for (const app of apps) {
          expect(Array.isArray(app.installUrl) && app.installUrl.length === 2).toBe(true);
          for (const u of app.installUrl) {
            expect(pageHrefs.has(u), `${tag} installUrl ${u} not visible on page`).toBe(true);
          }
        }
      }
    }
  });

  it('I6（穷尽枚举 2^5×3 = 96 种可选区块组合）：指南页可选区块任意开关组合不输出空标题、空容器或 undefined', () => {
    const baseGuide = structuredClone(ASO_PAGES.find((p) => p.id === 'ksitigarbha-sutra-reading-guide'));
    for (let mask = 0; mask < 32; mask += 1) {
      for (const langKey of LANG_KEYS) {
        const page = structuredClone(baseGuide);
        const copy = page.copy[langKey];
        if ((mask & 1) === 0) {
          delete copy.chooseCriteria;
          delete copy.chooseHeading;
        }
        if ((mask & 2) === 0) {
          delete copy.verses;
          delete copy.sectionsHeading;
        }
        if ((mask & 4) === 0) {
          delete copy.capabilities;
        }
        if ((mask & 8) === 0) {
          delete copy.chantTips;
          delete copy.chantHeading;
        }
        if ((mask & 16) === 0) {
          delete page.cta.iosSecondaryUrl;
          delete copy.iosSecondaryLabel;
        }

        const html = renderAsoPage(page, langKey);
        const doc = parseHtml(html);
        for (const h of doc.querySelectorAll('h1, h2, h3')) {
          expect(h.textContent.trim(), `mask=${mask} ${langKey}`).not.toBe('');
        }
        expect(doc.body.textContent).not.toMatch(/\bundefined\b|\bnull\b/);
        expect(() => JSON.parse(doc.querySelector('script[type="application/ld+json"]').textContent)).not.toThrow();
      }
    }
  });

  it('I7（穷尽枚举 30 页 + 专题卡片三语）：简不混繁、繁不混简、英不混中（仅白名单内经文原文允许汉字）', () => {
    for (const { page, langKey, doc } of all30) {
      const tag = `${page.id}.${langKey}`;
      // 剥离合法语言切换器（固定包含“简体 / 繁體 / English”）和 <style>。
      const clone = doc.documentElement.cloneNode(true);
      for (const el of clone.querySelectorAll('.lang-switch, style')) el.remove();

      if (langKey === 'zh') {
        const text = `${clone.textContent} ${doc.title} ${doc.querySelector('meta[name="description"]').getAttribute('content')}`;
        const tradLeaks = [...new Set([...text].filter((ch) => STRICT_TRAD_ONLY.has(ch) || /[裡後麼著臺]/.test(ch)))];
        expect(tradLeaks, `${tag} leaked Traditional chars`).toEqual([]);
      } else if (langKey === 'zhTw') {
        const text = `${clone.textContent} ${doc.title} ${doc.querySelector('meta[name="description"]').getAttribute('content')}`;
        const simpLeaks = [...new Set([...text].filter((ch) => STRICT_SIMP_ONLY.has(ch) || /[着里后么]/.test(ch)))];
        expect(simpLeaks, `${tag} leaked Simplified chars`).toEqual([]);
      } else {
        // 英文页：若在白名单内，仅允许 .verse-orig 内包含经文原文汉字与逗号句号；其余一切元素零汉字、零中文标点。
        if (EN_CJK_WHITELIST_PAGE_IDS.has(page.id)) {
          for (const el of clone.querySelectorAll('.verse-orig')) el.remove();
        }
        const text = `${clone.textContent} ${doc.title} ${doc.querySelector('meta[name="description"]').getAttribute('content')}`;
        const cjkLeaks = text.match(/[\u4E00-\u9FFF\u3400-\u4DBF]+/g) || [];
        const fullwidthLeaks = text.match(/[：，。？！（）「」『』《》]/g) || [];
        expect(cjkLeaks, `${tag} leaked Chinese chars outside whitelist`).toEqual([]);
        expect(fullwidthLeaks, `${tag} leaked Chinese fullwidth punctuation`).toEqual([]);
      }
    }

    // 同步核验 build-dharma-hubs.mjs 中 ASO_CARD_COPY 三语纯度。
    const zhCardText = JSON.stringify(ASO_CARD_COPY.zh);
    const zhTwCardText = JSON.stringify(ASO_CARD_COPY.zhTw);
    const enCardText = JSON.stringify(ASO_CARD_COPY.en);
    expect([...zhCardText].filter((ch) => STRICT_TRAD_ONLY.has(ch) || /[裡後麼著臺]/.test(ch))).toEqual([]);
    expect([...zhTwCardText].filter((ch) => STRICT_SIMP_ONLY.has(ch) || /[着里后么]/.test(ch))).toEqual([]);
    expect(enCardText.match(/[\u4E00-\u9FFF\u3400-\u4DBF]/g) || []).toEqual([]);
  });

  it('I8（穷尽枚举 30 页 + 专题卡片 + llms.txt + sitemaps）：零疗效承诺、零绝对化宣传、零内部/测试域名、零密钥特征，且简体独立 App 页遵守国内合规口径', async () => {
    const [llmsTxt, officialSitemap, masterSitemap] = await Promise.all([
      readFile(path.join(process.cwd(), 'public/llms.txt'), 'utf8'),
      readFile(path.join(process.cwd(), 'public/sitemap-official.xml'), 'utf8'),
      readFile(path.join(process.cwd(), 'public/sitemap.xml'), 'utf8'),
    ]);

    const forbiddenMedicalOrSuperlative = [
      /治疗失眠|治療失眠|治愈失眠|治癒失眠|治疗焦虑|治療焦慮|治愈焦虑|治癒焦慮/,
      /(?<![不未没無])(?:保证入睡|保證入睡)|根治失眠|立竿见影|立竿見影|药到病除|藥到病除/,
      /副交感|皮质醇|皮質醇|parasympathetic|cortisol/i,
      /疗愈|療癒/,
      /(?<!not\s)(?<!doesn't\s)(?<!does not\s)(?:cures?\s+(?:insomnia|anxiety|depression)|treats?\s+(?:insomnia|anxiety|depression)|guarantees?\s+sleep)|clinically\s+proven/i,
      /最好|最佳|排名第一|全网第一|全網第一|\bbest\s+app\b|#1\s+(?:buddhist|meditation|sleep)/i,
      /审核中|審核中|in\s+review|under\s+(?:apple|app\s+store)\s+review/i,
    ];

    const forbiddenInternalOrSecret = [
      /staging\.buddhachat\.online|staging-zentube|staging-yuanhui/i,
      /\.vercel\.app\b/i,
      /\blocalhost\b|(?<![\d.])\d{1,3}(?:\.\d{1,3}){3}(?![\d.])/, // pages never need a bare IP address
      /supabase\.co|admin\.buddhachat/i,
      /\b(?:sk-[A-Za-z0-9]{20,}|ghp_[A-Za-z0-9]{20,}|eyJhbGciOi)\b/,
    ];

    const corpus = [
      ...all30.map(({ page, langKey, html }) => [`${page.id}.${langKey}`, html]),
      ['ASO_CARD_COPY', JSON.stringify(ASO_CARD_COPY)],
      ['public/llms.txt', llmsTxt],
      ['public/sitemap-official.xml', officialSitemap],
      ['public/sitemap.xml', masterSitemap],
    ];

    for (const [name, text] of corpus) {
      for (const rx of forbiddenMedicalOrSuperlative) {
        expect(text, `${name} matched prohibited claim ${rx}`).not.toMatch(rx);
      }
      for (const rx of forbiddenInternalOrSecret) {
        expect(text, `${name} matched internal/staging/secret pattern ${rx}`).not.toMatch(rx);
      }
    }

    // 官网的安装包只有主应用：小 App 的安卓版一律指向 Google Play，不许写成能从官网安装包获取。
    for (const [name, text] of corpus) {
      expect(text, `${name} says a small app comes as our own package`).not.toMatch(/Google Play (?:或|or) ?BuddhaChat ?(?:官网|官網|official)|BuddhaChat 官[网網]安[装裝]包(?:获取|取得)/)
    }

    // 简体独立 App 页（息心冥想、随身典籍）合规口径：不含“佛经”“佛乐”，且页脚走合规精简版（不链 /sutra/ /videos/ /music/）。
    for (const id of ['mind-at-rest', 'pocket-sutras']) {
      const entry = all30.find((e) => e.page.id === id && e.langKey === 'zh');
      expect(entry.html).not.toMatch(/佛经|佛乐/);
      const footerHrefs = [...entry.doc.querySelectorAll('footer a')].map((a) => a.getAttribute('href'));
      expect(footerHrefs).not.toContain('/sutra/');
      expect(footerHrefs).not.toContain('/videos/');
      expect(footerHrefs).not.toContain('/music/');
    }
  });

  it('I9（穷尽枚举 64 专题 × 3 语 = 192 张卡片 + 14 条指南映射）：专题分类集合两两不交、指南/配套 App 目标全真实存在且三语文案齐备', async () => {
    const hubs = JSON.parse(
      await readFile(path.join(process.cwd(), 'src/content/dharma-hubs-data.json'), 'utf8'),
    );
    expect(hubs).toHaveLength(64);
    const hubSlugs = new Set(hubs.map((h) => h.slug));
    const guidePageIds = new Set(ASO_PAGES.filter((p) => p.kind === 'guide').map((p) => p.id));
    const singleAppIds = new Set(ASO_PAGES.filter((p) => p.kind === 'app-single').map((p) => p.id));
    const allGeneratedPaths = new Set(all30.map((e) => e.routePath));

    // 1) 三大专题分类集合均属真实 64 专题且两两不交。
    for (const set of [SCRIPTURE_HUB_SLUGS, PRACTICE_HUB_SLUGS, MASTER_HUB_SLUGS]) {
      for (const slug of set) expect(hubSlugs.has(slug), `unknown hub slug ${slug}`).toBe(true);
    }
    for (const slug of SCRIPTURE_HUB_SLUGS) {
      expect(PRACTICE_HUB_SLUGS.has(slug)).toBe(false);
      expect(MASTER_HUB_SLUGS.has(slug)).toBe(false);
    }
    for (const slug of PRACTICE_HUB_SLUGS) {
      expect(MASTER_HUB_SLUGS.has(slug)).toBe(false);
    }

    // 2) GUIDE_BY_HUB_SLUG 每一条：键是真实专题，值是真实 guide 页，且三语 ASO_CARD_COPY.guides 均有非空按钮文案。
    const mappedGuideTargets = new Set();
    for (const [hubSlug, guideSlug] of Object.entries(GUIDE_BY_HUB_SLUG)) {
      expect(hubSlugs.has(hubSlug), `dead GUIDE_BY_HUB_SLUG key: ${hubSlug}`).toBe(true);
      expect(guidePageIds.has(guideSlug), `missing guide target: ${hubSlug} -> ${guideSlug}`).toBe(true);
      mappedGuideTargets.add(guideSlug);
      for (const langKey of LANG_KEYS) {
        expect((ASO_CARD_COPY[langKey].guides[guideSlug] || '').trim(), `missing copy ${langKey}.${guideSlug}`).not.toBe('');
        expect(allGeneratedPaths.has(localizedGuidePath(langKey, guideSlug))).toBe(true);
      }
    }
    // 所有 7 篇指南页都至少被一个专题页链接到（无孤立指南页）。
    expect(mappedGuideTargets).toEqual(guidePageIds);

    // 3) 穷尽 64 专题 × 3 语 = 192 张转化卡片：渲染链接全部真实存在且非空。
    for (const hub of hubs) {
      const profile = resolveDharmaHubAsoProfile(hub.slug);
      if (profile.companionApp) {
        expect(singleAppIds.has(profile.companionApp)).toBe(true);
      }
      for (const langKey of LANG_KEYS) {
        const cardHtml = renderAsoConversionCard(hub, langKey);
        const doc = parseHtml(`<!doctype html><html><body>${cardHtml}</body></html>`);
        for (const a of doc.querySelectorAll('a')) {
          const href = a.getAttribute('href');
          expect(a.textContent.trim()).not.toBe('');
          if (href.startsWith('/')) {
            expect(allGeneratedPaths.has(href), `broken card link ${href} on ${hub.slug}.${langKey}`).toBe(true);
          } else {
            expect(href).toMatch(/^https:\/\/(?:apps\.apple\.com|play\.google\.com)\//);
          }
        }
        // companion 路径在 30 页内真实存在。
        const compHref = profile.companionApp ? localizedAppPath(langKey, profile.companionApp) : localizedAppPath(langKey);
        expect(allGeneratedPaths.has(compHref)).toBe(true);
      }
    }
  });

  it('I10（穷尽枚举 30 页全站链接）：站内相对链接均存在且遵循同语种闭环；外链均属白名单 HTTPS 域名且带 rel="noopener noreferrer"', async () => {
    const hubs = JSON.parse(
      await readFile(path.join(process.cwd(), 'src/content/dharma-hubs-data.json'), 'utf8'),
    );
    const validInternalRoutes = new Set([
      '/',
      '/download',
      '/download/en',
      '/sutra/',
      '/videos/',
      '/music/',
      '/masters/',
      '/dharma/',
      '/dharma/zh-hant/',
      '/dharma/en/',
      ...hubs.flatMap((h) => [`/dharma/${h.slug}/`, `/dharma/zh-hant/${h.slug}/`, `/dharma/en/${h.slug}/`]),
      ...all30.map((e) => e.routePath),
    ]);

    const allowedExternalOrigins = new Set([
      'https://apps.apple.com',
      'https://play.google.com',
      'https://legal.buddhachat.online',
    ]);

    for (const { page, langKey, doc } of all30) {
      const tag = `${page.id}.${langKey}`;
      const clone = doc.documentElement.cloneNode(true);
      for (const el of clone.querySelectorAll('.lang-switch')) el.remove();

      for (const a of clone.querySelectorAll('a[href]')) {
        const href = a.getAttribute('href');
        if (href.startsWith('/')) {
          expect(validInternalRoutes.has(href), `${tag} broken internal link ${href}`).toBe(true);
          if (/^\/(?:apps|guides|dharma)\//.test(href)) {
            const isZhTw = href.includes('/zh-hant/');
            const isEn = href.includes('/en/');
            if (langKey === 'zh') expect(isZhTw || isEn, `${tag} cross-locale link ${href}`).toBe(false);
            if (langKey === 'zhTw') expect(isZhTw, `${tag} cross-locale link ${href}`).toBe(true);
            if (langKey === 'en') expect(isEn, `${tag} cross-locale link ${href}`).toBe(true);
          }
        } else {
          const parsed = new URL(href);
          expect(parsed.protocol).toBe('https:');
          expect(allowedExternalOrigins.has(parsed.origin), `${tag} unexpected external origin ${href}`).toBe(true);
          expect(a.getAttribute('rel')).toBe('noopener noreferrer');
          expect(a.getAttribute('target')).toBe('_blank');
        }
      }
    }
  });

  it('I11（构建确定性与幂等性）：重复执行 buildAsoLandingPages 产出 30 个文件与 sitemap-aso.xml 逐字节一致', async () => {
    const tmpA = await mkdtemp(path.join(os.tmpdir(), 'bc-aso-det-a-'));
    const tmpB = await mkdtemp(path.join(os.tmpdir(), 'bc-aso-det-b-'));
    try {
      const [resA, resB] = await Promise.all([
        buildAsoLandingPages({ rootDir: tmpA }),
        buildAsoLandingPages({ rootDir: tmpB }),
      ]);
      expect(resA.pageCount).toBe(30);
      expect(resB.pageCount).toBe(30);
      expect(await readFile(resA.sitemapPath, 'utf8')).toBe(await readFile(resB.sitemapPath, 'utf8'));
      for (let i = 0; i < resA.generatedFiles.length; i += 1) {
        expect(await readFile(resA.generatedFiles[i], 'utf8')).toBe(
          await readFile(resB.generatedFiles[i], 'utf8'),
        );
      }
    } finally {
      await Promise.all([
        rm(tmpA, { recursive: true, force: true }),
        rm(tmpB, { recursive: true, force: true }),
      ]);
    }
  });

  it('I12（形式化模型源码同步守卫）：Z3 模型对应的 10 段源码行区间与 SHA-256 哈希严格一致，源码改动即报红', async () => {
    const bindingsPath = path.join(process.cwd(), 'scripts/formal/model-source-bindings.json');
    const bindings = JSON.parse(await readFile(bindingsPath, 'utf8'));
    expect(bindings.length).toBeGreaterThanOrEqual(10);

    for (const entry of bindings) {
      const content = await readFile(path.join(process.cwd(), entry.file), 'utf8');
      const lines = content.split(/\r?\n/);
      expect(entry.startLine, `${entry.ruleId} startLine`).toBeGreaterThanOrEqual(1);
      expect(entry.endLine, `${entry.ruleId} endLine`).toBeLessThanOrEqual(lines.length);
      const slice = lines.slice(entry.startLine - 1, entry.endLine).join('\n');
      const actualHash = createHash('sha256').update(slice, 'utf8').digest('hex');
      expect(
        actualHash,
        `Z3 model binding drift on ${entry.ruleId} (${entry.file}:${entry.startLine}-${entry.endLine})`,
      ).toBe(entry.sha256);
    }
  });
});
