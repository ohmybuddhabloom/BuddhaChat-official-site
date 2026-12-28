import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import * as OpenCC from 'opencc-js';

// FC_SEED=<n> 可复现任意一次失败（fast-check 失败时会打印 seed）。
if (process.env.FC_SEED) fc.configureGlobal({ seed: Number(process.env.FC_SEED) });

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
  localizedDharmaPath,
  resolveDharmaHubAsoProfile,
} from './aso-store-config.mjs';
import {
  escapeHtml,
  escapeJsonLd,
  renderAsoPage,
} from './build-aso-landing-pages.mjs';
import { renderAsoConversionCard } from './build-dharma-hubs.mjs';

const LANG_KEYS = ['zh', 'zhTw', 'en'];
const GUIDE_IDS = new Set(ASO_PAGES.filter((p) => p.kind === 'guide').map((p) => p.id));

// 从 OpenCC 单字映射表构造严格简/繁独占字集（用于 P6）。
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
const TW_SHARED_WHITELIST = new Set(['台', '云', '干', '群']);

const STRICT_SIMP_ONLY = [...s2tChars.entries()]
  .filter(([s, t]) => s !== t && !s2tTargets.has(s) && !t2sChars.has(s) && !TW_SHARED_WHITELIST.has(s))
  .map(([s]) => s);

const STRICT_TRAD_ONLY = [...t2sChars.entries()]
  .filter(([t, s]) => t !== s && !t2sTargets.has(t) && !s2tChars.has(t))
  .map(([t]) => t);

// 构造含对抗性 HTML/JSON/Unicode 片段的任意字符串生成器。
const ADVERSARIAL_TOKENS = [
  '<script>alert(1)</script>',
  '</script><img src=x onerror=alert(1)>',
  '</SCRIPT>',
  '</ScRiPt>',
  '<!--',
  '-->',
  ']]>',
  '" onclick="alert(1)',
  "' onmouseover='alert(1)",
  '&amp;&lt;&gt;&quot;&#39;',
  '<div class="x">a & b</div>',
  '\u2028',
  '\u2029',
  '《心经》与“空性”🙏',
  '\\u003c/script\\u003e',
  '$&$\'$`',
];

// 不含 \r 和 NUL 的任意对抗文本（HTML5 解析器会规范化 \r→\n、\0→\uFFFD，另行单测注入安全）。
const safeRoundtripText = fc
  .oneof(
    { weight: 3, arbitrary: fc.constantFrom(...ADVERSARIAL_TOKENS) },
    { weight: 4, arbitrary: fc.string({ minLength: 1, maxLength: 80 }) },
    {
      weight: 3,
      arbitrary: fc
        .tuple(
          fc.string({ maxLength: 24 }),
          fc.constantFrom(...ADVERSARIAL_TOKENS),
          fc.string({ maxLength: 24 }),
        )
        .map(([a, b, c]) => `${a}${b}${c}`),
    },
  )
  .map((s) => s.replace(/\r/g, '\n').replaceAll('\0', ''))
  .filter((s) => s.trim().length > 0);

const validSlugArb = fc
  .stringMatching(/^[a-z0-9][a-z0-9-]{0,30}$/)
  .filter((s) => !s.endsWith('-') && !s.includes('--') && s !== 'en' && s !== 'zh-hant');

function parseHtml(html) {
  return new DOMParser().parseFromString(html, 'text/html');
}

function makeGuideFixture(overrides = {}) {
  return {
    id: 'prop-test-guide',
    kind: 'guide',
    datePublished: '2026-12-26',
    dateModified: '2026-12-26',
    paths: {
      zh: '/guides/prop-test-guide/',
      zhTw: '/guides/zh-hant/prop-test-guide/',
      en: '/guides/en/prop-test-guide/',
    },
    priority: '0.9',
    cta: {
      iosUrl: STORE_LINKS.buddhachat.cpp.sutras,
      iosSecondaryUrl: STORE_LINKS.pocketSutras.appStore,
      playUrl: STORE_LINKS.pocketSutras.googlePlay,
      companionKey: 'pocket-sutras',
      ...(overrides.cta || {}),
    },
    copy: {
      zh: {
        title: '测试指南 | BuddhaChat',
        metaDesc: '用于属性测试的简体指南描述文字，验证转义与可选区块安全渲染。',
        h1: '测试指南主标题',
        eyebrow: '指南标签',
        answerFirst: '核心直答内容，用于验证页面与结构化数据的一致性。',
        stickyCtaTitle: '下载配套应用',
        stickyCtaDesc: '说明文案。',
        iosBtnLabel: 'App Store',
        iosSecondaryLabel: '随身典籍 iOS',
        playBtnLabel: 'Google Play',
        webDownloadHref: '/download',
        webDownloadLabel: '官方下载',
        companionLabel: '查看随身典籍 →',
        chooseHeading: '怎么选',
        chooseCriteria: [{ title: '维度一', desc: '说明一' }],
        sectionsHeading: '核心段落',
        verses: [{ original: '原文一句', plain: '白话解释', practice: '日常练习' }],
        capabilities: {
          heading: '能做什么，不能做什么',
          canTitle: '能做什么',
          canItems: ['能力一'],
          cannotTitle: '不能做什么',
          cannotItems: ['边界一'],
          note: '补充提示',
        },
        chantHeading: '上手步骤',
        chantTips: [{ title: '步骤一', desc: '做法一' }],
        relatedHeading: '延伸阅读',
        relatedLinks: [{ href: '/apps/', title: 'App 家族', meta: '三款对比' }],
        faqs: [{ q: '问题一？', a: '回答一。' }],
        ...(overrides.copyZh || {}),
      },
      zhTw: {
        title: '測試指南 | BuddhaChat',
        metaDesc: '用於屬性測試的繁體指南描述文字，驗證轉義與可選區塊安全渲染。',
        h1: '測試指南主標題',
        eyebrow: '指南標籤',
        answerFirst: '核心直答內容。',
        stickyCtaTitle: '下載配套應用',
        stickyCtaDesc: '說明文案。',
        iosBtnLabel: 'App Store',
        iosSecondaryLabel: '隨身典籍 iOS',
        playBtnLabel: 'Google Play',
        webDownloadHref: '/download',
        webDownloadLabel: '官方下載',
        companionLabel: '查看隨身典籍 →',
        chooseHeading: '怎麼選',
        chooseCriteria: [{ title: '維度一', desc: '說明一' }],
        sectionsHeading: '核心段落',
        verses: [{ original: '原文一句', plain: '白話解釋', practice: '日常練習' }],
        capabilities: {
          heading: '能做什麼，不能做什麼',
          canTitle: '能做什麼',
          canItems: ['能力一'],
          cannotTitle: '不能做什麼',
          cannotItems: ['邊界一'],
          note: '補充提示',
        },
        chantHeading: '上手步驟',
        chantTips: [{ title: '步驟一', desc: '做法一' }],
        relatedHeading: '延伸閱讀',
        relatedLinks: [{ href: '/apps/zh-hant/', title: 'App 家族', meta: '三款對比' }],
        faqs: [{ q: '問題一？', a: '回答一。' }],
        ...(overrides.copyZhTw || {}),
      },
      en: {
        title: 'Test Guide | BuddhaChat',
        metaDesc: 'English test guide description for property-based verification of escaping and optional blocks.',
        h1: 'Test Guide Heading',
        eyebrow: 'Guide Tag',
        answerFirst: 'Direct answer for testing.',
        stickyCtaTitle: 'Download Companion App',
        stickyCtaDesc: 'Description text.',
        iosBtnLabel: 'App Store',
        iosSecondaryLabel: 'Pocket Sutras iOS',
        playBtnLabel: 'Google Play',
        webDownloadHref: '/download/en',
        webDownloadLabel: 'Download',
        companionLabel: 'Explore Pocket Sutras →',
        chooseHeading: 'How to Choose',
        chooseCriteria: [{ title: 'Criterion 1', desc: 'Detail 1' }],
        sectionsHeading: 'Key Passages',
        verses: [{ original: 'Passage 1', plain: 'Plain note', practice: 'Practice note' }],
        capabilities: {
          heading: 'What It Can and Cannot Do',
          canTitle: 'Can Do',
          canItems: ['Capability 1'],
          cannotTitle: 'Cannot Do',
          cannotItems: ['Limit 1'],
          note: 'Note text',
        },
        chantHeading: 'Getting Started',
        chantTips: [{ title: 'Step 1', desc: 'Action 1' }],
        relatedHeading: 'Continue Exploring',
        relatedLinks: [{ href: '/apps/en/', title: 'Apps', meta: 'Compare three apps' }],
        faqs: [{ q: 'Question 1?', a: 'Answer 1.' }],
        ...(overrides.copyEn || {}),
      },
    },
  };
}

describe('SEO/ASO 属性测试（fast-check）', () => {
  it('P1（numRuns=1000）：escapeHtml 对任意字符串（含标签、引号、实体、Unicode）绝不产生标签注入且文本与属性无损往返', async () => {
    // 1a) 任意文本（含 \r、NUL、null、undefined）绝不破坏 HTML 标签或属性结构。
    await fc.assert(
      fc.property(
        fc.oneof(
          fc.string({ maxLength: 120 }),
          fc.constantFrom(...ADVERSARIAL_TOKENS, null, undefined, 0, '\r\n\0<>'),
        ),
        (raw) => {
          const escaped = escapeHtml(raw);
          expect(escaped).not.toMatch(/[<>"']/);
          expect(escaped.replace(/&(?:amp|lt|gt|quot|#39);/g, '')).not.toContain('&');

          const doc = parseHtml(
            `<!doctype html><html><head><meta name="description" content="${escaped}" /></head><body><div id="t">${escaped}</div></body></html>`,
          );
          expect(doc.querySelectorAll('script, img, iframe, svg')).toHaveLength(0);
          expect(doc.getElementById('t').children).toHaveLength(0);
          expect(doc.querySelectorAll('meta[name="description"]')).toHaveLength(1);
        },
      ),
      { numRuns: 1000 },
    );

    // 1b) 合法 HTML5 文本字符集在 DOM 文本节点与属性值上严格无损往返。
    await fc.assert(
      fc.property(safeRoundtripText, (text) => {
        const escaped = escapeHtml(text);
        const doc = parseHtml(
          `<!doctype html><html><head><meta name="description" content="${escaped}" /></head><body><div id="t">${escaped}</div></body></html>`,
        );
        expect(doc.getElementById('t').textContent).toBe(text);
        expect(doc.querySelector('meta[name="description"]').getAttribute('content')).toBe(text);
      }),
      { numRuns: 500 },
    );
  });

  it('P2（numRuns=600）：escapeJsonLd 对任意 JSON 对象（含 </script>、<!--、-->、行分隔符）绝不破坏脚本标签且无损往返', async () => {
    const payloadArb = fc.oneof(
      fc.constantFrom(...ADVERSARIAL_TOKENS),
      fc.string({ maxLength: 100 }),
      fc.integer(),
      fc.boolean(),
    );
    const jsonObjArb = fc.dictionary(
      fc.string({ minLength: 1, maxLength: 20 }),
      fc.oneof(payloadArb, fc.array(payloadArb, { maxLength: 5 })),
      { minKeys: 1, maxLength: 8 },
    );

    await fc.assert(
      fc.property(jsonObjArb, (obj) => {
        const serialized = escapeJsonLd(obj);
        // 绝不出现原始 <、>、& 或 JS 非法行分隔符 \u2028/\u2029。
        expect(serialized).not.toContain('<');
        expect(serialized).not.toContain('>');
        expect(serialized).not.toContain('&');
        expect(serialized).not.toMatch(/[\u2028\u2029]/);

        const html = `<!doctype html><html><head><script type="application/ld+json">${serialized}</script></head><body></body></html>`;
        expect(html.split(/<\/script>/i)).toHaveLength(2);

        const doc = parseHtml(html);
        const scripts = doc.querySelectorAll('script[type="application/ld+json"]');
        expect(scripts).toHaveLength(1);
        expect(JSON.parse(scripts[0].textContent)).toEqual(JSON.parse(JSON.stringify(obj)));
      }),
      { numRuns: 600 },
    );
  });

  it('P3（numRuns=300）：renderAsoPage 对三种页面类型×三语注入任意对抗文案时 HTML 完好、零 XSS 节点且 JSON-LD 与可见文本一致', async () => {
    const pageIdxArb = fc.integer({ min: 0, max: ASO_PAGES.length - 1 });
    const langArb = fc.constantFrom(...LANG_KEYS);

    await fc.assert(
      fc.property(
        pageIdxArb,
        langArb,
        safeRoundtripText,
        safeRoundtripText,
        safeRoundtripText,
        safeRoundtripText,
        safeRoundtripText,
        (pageIdx, langKey, advTitle, advDesc, advH1, advFaqQ, advFaqA) => {
          const base = structuredClone(ASO_PAGES[pageIdx]);
          const copy = base.copy[langKey];
          copy.title = advTitle;
          copy.metaDesc = advDesc;
          copy.h1 = advH1;
          copy.faqs = [{ q: advFaqQ, a: advFaqA }, ...copy.faqs.slice(1)];
          if (base.kind === 'guide') {
            copy.answerFirst = advDesc;
          } else {
            copy.lead = advDesc;
          }

          const html = renderAsoPage(base, langKey);
          const doc = parseHtml(html);

          // 仅允许唯一一个 JSON-LD 脚本，绝不因文案注入产生额外 script/img/iframe。
          const allScripts = doc.querySelectorAll('script');
          expect(allScripts).toHaveLength(1);
          expect(allScripts[0].getAttribute('type')).toBe('application/ld+json');
          expect(doc.querySelectorAll('img, iframe, svg')).toHaveLength(0);

          // 标题、描述、H1 原样无损呈现（<title> 元素 textContent 保留首尾空白，避免 document.title 规范化差异）。
          expect(doc.querySelector('title').textContent).toBe(advTitle);
          expect(doc.querySelector('meta[name="description"]').getAttribute('content')).toBe(advDesc);
          expect(doc.querySelector('h1').textContent).toBe(advH1);

          // JSON-LD 可解析，且 FAQPage 与可见 <dt>/<dd> 严格一致。
          const ld = JSON.parse(allScripts[0].textContent);
          expect(Array.isArray(ld)).toBe(true);
          const faqSchema = ld.find((node) => node['@type'] === 'FAQPage');
          const visibleDts = [...doc.querySelectorAll('.faq dt')].map((el) => el.textContent);
          const visibleDds = [...doc.querySelectorAll('.faq dd')].map((el) => el.textContent);
          expect(faqSchema.mainEntity).toHaveLength(visibleDts.length);
          expect(visibleDts).toHaveLength(visibleDds.length);
          for (let i = 0; i < visibleDts.length; i += 1) {
            expect(faqSchema.mainEntity[i].name).toBe(visibleDts[i]);
            expect(faqSchema.mainEntity[i].acceptedAnswer.text).toBe(visibleDds[i]);
          }
          expect(visibleDts[0]).toBe(advFaqQ);
          expect(visibleDds[0]).toBe(advFaqA);

          // BreadcrumbList 与顶部可见面包屑一致。
          const breadcrumbSchema = ld.find((node) => node['@type'] === 'BreadcrumbList');
          const visibleCrumbs = [...doc.querySelectorAll('nav[aria-label="Breadcrumb"] > a, nav[aria-label="Breadcrumb"] > span')].map(
            (el) => el.textContent,
          );
          expect(breadcrumbSchema.itemListElement.map((x) => x.name)).toEqual(visibleCrumbs);
        },
      ),
      { numRuns: 300 },
    );
  });

  it('P4（numRuns=400）：renderAsoPage 可选区块缺失任意组合时不崩溃、不输出空标题/空容器或字面 undefined/null', async () => {
    const optHeading = fc.constantFrom('有效标题', '', '   ', undefined, null);
    const optItems = fc.constantFrom(
      [{ title: '子项标题', desc: '子项说明' }],
      [{ title: '', desc: '无标题说明' }],
      [{ title: undefined, desc: '缺失标题说明' }],
      [],
      undefined,
    );
    const optVerses = fc.constantFrom(
      [{ original: '原文', plain: '白话', practice: '练习' }],
      [{ original: '原文', plain: '白话', practice: '' }],
      [{ original: '原文', plain: '白话', practice: undefined }],
      [],
      undefined,
    );
    const optCaps = fc.constantFrom(
      undefined,
      {},
      { heading: '边界', canTitle: '能', canItems: ['A'], cannotTitle: '不能', cannotItems: ['B'], note: '注' },
      { heading: '', canTitle: '能', canItems: ['A'], cannotTitle: '不能', cannotItems: ['B'], note: '' },
      { heading: '边界', canTitle: '', canItems: ['A'], cannotTitle: '', cannotItems: [], note: '   ' },
      { heading: '边界', canTitle: '能', canItems: [], cannotTitle: '不能', cannotItems: ['B'] },
      { heading: '边界', canTitle: '能', canItems: [], cannotTitle: '不能', cannotItems: [] },
      { heading: '边界', canTitle: '能', canItems: undefined, cannotTitle: '不能', cannotItems: undefined },
    );
    const optRelated = fc.constantFrom(
      [{ href: '/apps/', title: '应用家族', meta: '说明' }],
      [{ href: '/apps/', title: '应用家族', meta: '' }],
      [],
      undefined,
    );
    const optFaqs = fc.constantFrom(
      [{ q: '问题？', a: '回答。' }],
      [],
      undefined,
    );
    const optLabel = fc.constantFrom('按钮文字', '', '   ', undefined);

    await fc.assert(
      fc.property(
        fc.constantFrom(...LANG_KEYS),
        fc.record({
          chooseHeading: optHeading,
          chooseCriteria: optItems,
          sectionsHeading: optHeading,
          verses: optVerses,
          capabilities: optCaps,
          chantHeading: optHeading,
          chantTips: optItems,
          relatedHeading: optHeading,
          relatedLinks: optRelated,
          faqs: optFaqs,
          iosSecondaryUrl: fc.constantFrom(STORE_LINKS.pocketSutras.appStore, '', undefined),
          iosSecondaryLabel: optLabel,
          companionLabel: optLabel,
          stickyCtaTitle: optLabel,
          stickyCtaDesc: optLabel,
          datePublished: fc.constantFrom('2026-12-26', undefined),
          dateModified: fc.constantFrom('2026-12-26', undefined),
        }),
        (langKey, cfg) => {
          const copyPatch = {
            chooseHeading: cfg.chooseHeading,
            chooseCriteria: cfg.chooseCriteria,
            sectionsHeading: cfg.sectionsHeading,
            verses: cfg.verses,
            capabilities: cfg.capabilities,
            chantHeading: cfg.chantHeading,
            chantTips: cfg.chantTips,
            relatedHeading: cfg.relatedHeading,
            relatedLinks: cfg.relatedLinks,
            faqs: cfg.faqs,
            iosSecondaryLabel: cfg.iosSecondaryLabel,
            companionLabel: cfg.companionLabel,
            stickyCtaTitle: cfg.stickyCtaTitle,
            stickyCtaDesc: cfg.stickyCtaDesc,
          };
          const page = makeGuideFixture({
            cta: { iosSecondaryUrl: cfg.iosSecondaryUrl },
            copyZh: copyPatch,
            copyZhTw: copyPatch,
            copyEn: copyPatch,
          });
          page.datePublished = cfg.datePublished;
          page.dateModified = cfg.dateModified;

          const html = renderAsoPage(page, langKey);
          const doc = parseHtml(html);

          // 1) 绝不输出空标题（h1/h2/h3）或空链接/空列表项/空列表/空卡片。
          for (const heading of doc.querySelectorAll('h1, h2, h3')) {
            expect(heading.textContent.trim(), `empty <${heading.tagName.toLowerCase()}>`).not.toBe('');
          }
          for (const a of doc.querySelectorAll('a')) {
            expect(a.textContent.trim(), `empty <a> href=${a.getAttribute('href')}`).not.toBe('');
            expect((a.getAttribute('href') || '').trim(), 'empty href').not.toBe('');
          }
          for (const list of doc.querySelectorAll('ul, dl')) {
            expect(list.children.length, `empty <${list.tagName.toLowerCase()}>`).toBeGreaterThan(0);
          }
          for (const box of doc.querySelectorAll('.cap-box')) {
            expect(box.querySelectorAll('li').length, 'empty .cap-box').toBeGreaterThan(0);
          }
          for (const sec of doc.querySelectorAll('section.card')) {
            expect(sec.textContent.trim(), 'empty section.card').not.toBe('');
          }

          // 2) 绝不向可见正文或标签属性泄露字面 undefined / null。
          const bodyText = doc.body.textContent;
          expect(bodyText).not.toMatch(/\bundefined\b|\bnull\b/);
          for (const el of doc.querySelectorAll('a, meta, link')) {
            for (const attr of el.getAttributeNames()) {
              expect(el.getAttribute(attr)).not.toMatch(/\bundefined\b|\bnull\b/);
            }
          }

          // 3) JSON-LD 合法；无 FAQ 时不输出空 mainEntity 的 FAQPage。
          const ld = JSON.parse(doc.querySelector('script[type="application/ld+json"]').textContent);
          const faqNode = ld.find((n) => n['@type'] === 'FAQPage');
          if (cfg.faqs && cfg.faqs.length > 0) {
            expect(faqNode?.mainEntity?.length).toBe(cfg.faqs.length);
          } else {
            expect(faqNode).toBeUndefined();
          }
        },
      ),
      { numRuns: 400 },
    );
  });

  it('P5（numRuns=500）：路径构造与专题映射函数单射无冲突、分类与 CPP/配套 App 严格绑定且不受原型链污染', async () => {
    // 5a) 路径构造单射性 & 格式规范（排除保留语言段 en / zh-hant）。
    await fc.assert(
      fc.property(
        fc.constantFrom(...LANG_KEYS),
        fc.constantFrom(...LANG_KEYS),
        fc.oneof(fc.constant(''), validSlugArb),
        fc.oneof(fc.constant(''), validSlugArb),
        (l1, l2, s1, s2) => {
          const p1 = localizedAppPath(l1, s1);
          const p2 = localizedAppPath(l2, s2);
          expect(p1).toMatch(/^\/apps\/(?:(?:zh-hant|en)\/)?(?:[a-z0-9-]+\/)?$/);
          expect(p1).not.toContain('//');
          if (p1 === p2) {
            expect(l1).toBe(l2);
            expect(s1).toBe(s2);
          }

          const d1 = localizedDharmaPath(l1, s1);
          const d2 = localizedDharmaPath(l2, s2);
          expect(d1).not.toContain('//');
          if (d1 === d2) {
            expect(l1).toBe(l2);
            expect(s1).toBe(s2);
          }
          expect(p1).not.toBe(d1);
        },
      ),
      { numRuns: 500 },
    );

    // 5b) 指南路径单射性。
    await fc.assert(
      fc.property(
        fc.constantFrom(...LANG_KEYS),
        fc.constantFrom(...LANG_KEYS),
        validSlugArb,
        validSlugArb,
        (l1, l2, s1, s2) => {
          const g1 = localizedGuidePath(l1, s1);
          const g2 = localizedGuidePath(l2, s2);
          expect(g1).toMatch(/^\/guides\/(?:(?:zh-hant|en)\/)?[a-z0-9-]+\/$/);
          if (g1 === g2) {
            expect(l1).toBe(l2);
            expect(s1).toBe(s2);
          }
        },
      ),
      { numRuns: 500 },
    );

    // 5c) resolveDharmaHubAsoProfile 对任意字符串（含原型链属性名）全定义且输出契约恒成立。
    const protoKeys = ['toString', 'constructor', 'valueOf', 'hasOwnProperty', '__proto__', 'prototype'];
    const hubSlugArb = fc.oneof(
      fc.constantFrom(...protoKeys),
      fc.constantFrom(...SCRIPTURE_HUB_SLUGS, ...PRACTICE_HUB_SLUGS, ...MASTER_HUB_SLUGS, ...Object.keys(GUIDE_BY_HUB_SLUG)),
      fc.string({ maxLength: 40 }),
    );

    await fc.assert(
      fc.property(hubSlugArb, (slug) => {
        const profile = resolveDharmaHubAsoProfile(slug);
        expect(['sutras', 'dailyPractice', 'masterTalks', 'askAi']).toContain(profile.category);
        expect(profile.cppUrl).toBe(STORE_LINKS.buddhachat.cpp[profile.category]);
        expect(profile.googlePlayUrl).toBe(STORE_LINKS.buddhachat.googlePlay);

        if (profile.category === 'sutras') expect(profile.companionApp).toBe('pocket-sutras');
        else if (profile.category === 'dailyPractice') expect(profile.companionApp).toBe('mind-at-rest');
        else expect(profile.companionApp).toBeNull();

        if (profile.guideSlug !== null) {
          expect(typeof profile.guideSlug).toBe('string');
          expect(Object.hasOwn(GUIDE_BY_HUB_SLUG, slug)).toBe(true);
          expect(GUIDE_IDS.has(profile.guideSlug)).toBe(true);
        }
      }),
      { numRuns: 500 },
    );
  });

  it('P6（numRuns=300）：三语脚本纯度检测器对任意单字跨语种注入 100% 必抓（无漏报）', async () => {
    const strictSimpSet = new Set(STRICT_SIMP_ONLY);
    const strictTradSet = new Set(STRICT_TRAD_ONLY);

    await fc.assert(
      fc.property(
        fc.constantFrom(...STRICT_TRAD_ONLY),
        fc.constantFrom(...STRICT_SIMP_ONLY),
        fc.constantFrom('经', '經', '佛', '禅', '禪', '心', '道'),
        (tradChar, simpChar, anyHanChar) => {
          // 简体页混入任一严格繁体字 -> 必检出。
          const zhPage = makeGuideFixture({ copyZh: { answerFirst: `测试简体文本${tradChar}混入` } });
          const zhBody = renderAsoPage(zhPage, 'zh').replace(/<div class="lang-switch">[\s\S]*?<\/div>/g, '');
          expect([...zhBody].some((ch) => strictTradSet.has(ch))).toBe(true);

          // 繁体页混入任一严格简体字 -> 必检出。
          const twPage = makeGuideFixture({ copyZhTw: { answerFirst: `測試繁體文本${simpChar}混入` } });
          const twBody = renderAsoPage(twPage, 'zhTw').replace(/<div class="lang-switch">[\s\S]*?<\/div>/g, '');
          expect([...twBody].some((ch) => strictSimpSet.has(ch))).toBe(true);

          // 英文页非白名单区域混入任一汉字 -> 必检出。
          const enPage = makeGuideFixture({ copyEn: { answerFirst: `English text ${anyHanChar} leaked` } });
          const enBody = renderAsoPage(enPage, 'en').replace(/<div class="lang-switch">[\s\S]*?<\/div>/g, '');
          expect(/[\u4E00-\u9FFF]/.test(enBody)).toBe(true);
        },
      ),
      { numRuns: 300 },
    );
  });

  it('P7（numRuns=300）：专题页转化卡片 renderAsoConversionCard 对任意 slug（含原型链键与特殊字符）× 三语安全渲染且链接合法', async () => {
    const validRoutes = new Set(ASO_PAGES.flatMap((p) => LANG_KEYS.map((l) => p.paths[l])));
    const slugArb = fc.oneof(
      fc.constantFrom('toString', 'constructor', '__proto__', '" onclick="x', '<script>'),
      fc.constantFrom(...Object.keys(GUIDE_BY_HUB_SLUG), ...SCRIPTURE_HUB_SLUGS, ...PRACTICE_HUB_SLUGS, ...MASTER_HUB_SLUGS),
      fc.string({ maxLength: 32 }),
    );

    await fc.assert(
      fc.property(slugArb, fc.constantFrom(...LANG_KEYS), (slug, langKey) => {
        const html = renderAsoConversionCard({ slug }, langKey);
        const doc = parseHtml(`<!doctype html><html><body>${html}</body></html>`);
        expect(doc.querySelectorAll('script, img, iframe')).toHaveLength(0);

        const links = [...doc.querySelectorAll('a')];
        expect(links.length).toBeGreaterThanOrEqual(3);
        for (const a of links) {
          const href = a.getAttribute('href') || '';
          expect(a.textContent.trim()).not.toBe('');
          expect(href).not.toMatch(/\bundefined\b|\bnull\b/);
          if (href.startsWith('/')) {
            expect(validRoutes.has(href), `unknown route ${href} for slug=${slug}`).toBe(true);
          } else {
            expect(href).toMatch(/^https:\/\/(?:apps\.apple\.com|play\.google\.com)\//);
          }
        }
      }),
      { numRuns: 300 },
    );
  });
});
