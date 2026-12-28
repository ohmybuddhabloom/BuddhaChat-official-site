import { mkdtemp, readFile, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import process from 'node:process';
import { describe, expect, test } from 'vitest';
import { ASO_PAGES } from './aso-landing-data.mjs';
import { buildAsoLandingPages, renderAsoPage } from './build-aso-landing-pages.mjs';
import { STORE_LINKS, resolveDharmaHubAsoProfile } from './aso-store-config.mjs';

describe('ASO pSEO landing pages and Dharma hub CPP routing', () => {
  test('generates all 30 trilingual landing pages + sitemap-aso.xml with valid SEO, JSON-LD, store links, and zh-CN compliance', async () => {
    const tmpRoot = await mkdtemp(path.join(os.tmpdir(), 'bc-aso-test-'));
    try {
      const result = await buildAsoLandingPages({ rootDir: tmpRoot });
      expect(result.pageCount).toBe(30);
      expect(result.generatedFiles).toHaveLength(30);

      const sitemapXml = await readFile(result.sitemapPath, 'utf8');
      expect(sitemapXml).toContain('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">');

      const officialSitemap = await readFile(path.join(process.cwd(), 'public/sitemap-official.xml'), 'utf8');
      const llmsTxt = await readFile(path.join(process.cwd(), 'public/llms.txt'), 'utf8');

      const expectedPaths = [
        '/apps/',
        '/apps/zh-hant/',
        '/apps/en/',
        '/apps/mind-at-rest/',
        '/apps/zh-hant/mind-at-rest/',
        '/apps/en/mind-at-rest/',
        '/apps/pocket-sutras/',
        '/apps/zh-hant/pocket-sutras/',
        '/apps/en/pocket-sutras/',
        '/guides/heart-sutra-plain-guide/',
        '/guides/zh-hant/heart-sutra-plain-guide/',
        '/guides/en/heart-sutra-plain-guide/',
        '/guides/diamond-sutra-plain-guide/',
        '/guides/zh-hant/diamond-sutra-plain-guide/',
        '/guides/en/diamond-sutra-plain-guide/',
        '/guides/buddhist-calm-for-anxiety-sleep/',
        '/guides/zh-hant/buddhist-calm-for-anxiety-sleep/',
        '/guides/en/buddhist-calm-for-anxiety-sleep/',
        '/guides/buddhist-scripture-reading-apps/',
        '/guides/zh-hant/buddhist-scripture-reading-apps/',
        '/guides/en/buddhist-scripture-reading-apps/',
        '/guides/ksitigarbha-sutra-reading-guide/',
        '/guides/zh-hant/ksitigarbha-sutra-reading-guide/',
        '/guides/en/ksitigarbha-sutra-reading-guide/',
        '/guides/beginner-buddhism-and-ai-dharma-apps/',
        '/guides/zh-hant/beginner-buddhism-and-ai-dharma-apps/',
        '/guides/en/beginner-buddhism-and-ai-dharma-apps/',
        '/guides/meditation-and-sleep-music-apps/',
        '/guides/zh-hant/meditation-and-sleep-music-apps/',
        '/guides/en/meditation-and-sleep-music-apps/',
      ];

      for (const routePath of expectedPaths) {
        const canonical = `https://www.buddhachat.online${routePath}`;
        expect(sitemapXml).toContain(`<loc>${canonical}</loc>`);
        expect(officialSitemap).toContain(`<loc>${canonical}</loc>`);
        expect(llmsTxt).toContain(`(${canonical})`);

        const filePath = path.join(tmpRoot, 'dist', routePath.replace(/^\/|\/$/g, ''), 'index.html');
        const html = await readFile(filePath, 'utf8');

        expect(html).toContain(`<link rel="canonical" href="${canonical}" />`);
        expect(html).toContain('hreflang="zh-Hans"');
        expect(html).toContain('hreflang="zh-Hant"');
        expect(html).toContain('hreflang="en"');
        expect(html).toContain('hreflang="x-default"');
        expect(html).toContain('property="og:title"');
        expect(html).toContain('property="og:description"');
        expect(html).toContain('property="og:url"');

        const ldMatch = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
        expect(ldMatch, `JSON-LD missing on ${routePath}`).toBeTruthy();
        const ld = JSON.parse(ldMatch[1]);
        expect(Array.isArray(ld)).toBe(true);
        const types = ld.map((item) => item['@type']);
        expect(types).toContain('BreadcrumbList');
        expect(types).toContain('FAQPage');
        if (routePath.startsWith('/apps/')) {
          expect(types).toContain('SoftwareApplication');
        } else {
          expect(types).toContain('Article');
        }
      }

      // Strict zh-CN compliance: Mind at Rest & Pocket Sutras zh-CN pages must not mention 佛经 or 佛乐.
      const mindAtRestZh = await readFile(path.join(tmpRoot, 'dist/apps/mind-at-rest/index.html'), 'utf8');
      expect(mindAtRestZh).not.toContain('佛经');
      expect(mindAtRestZh).not.toContain('佛乐');
      expect(mindAtRestZh).toContain(STORE_LINKS.mindAtRest.googlePlay);
      expect(mindAtRestZh).toContain(STORE_LINKS.mindAtRest.appStore);

      const pocketSutrasZh = await readFile(path.join(tmpRoot, 'dist/apps/pocket-sutras/index.html'), 'utf8');
      expect(pocketSutrasZh).not.toContain('佛经');
      expect(pocketSutrasZh).not.toContain('佛乐');
      expect(pocketSutrasZh).toContain(STORE_LINKS.pocketSutras.googlePlay);
      expect(pocketSutrasZh).toContain(STORE_LINKS.pocketSutras.appStore);

      // Verify exact CPP links on guide pages.
      const heartGuideEn = await readFile(
        path.join(tmpRoot, 'dist/guides/en/heart-sutra-plain-guide/index.html'),
        'utf8',
      );
      expect(heartGuideEn).toContain(STORE_LINKS.buddhachat.cpp.sutras);
      expect(heartGuideEn).toContain('/apps/en/pocket-sutras/');

      const diamondGuideZh = await readFile(
        path.join(tmpRoot, 'dist/guides/diamond-sutra-plain-guide/index.html'),
        'utf8',
      );
      expect(diamondGuideZh).toContain(STORE_LINKS.buddhachat.cpp.sutras);
      expect(diamondGuideZh).toContain('/apps/pocket-sutras/');

      const anxietyGuideEn = await readFile(
        path.join(tmpRoot, 'dist/guides/en/buddhist-calm-for-anxiety-sleep/index.html'),
        'utf8',
      );
      expect(anxietyGuideEn).toContain(STORE_LINKS.buddhachat.cpp.askAi);
      expect(anxietyGuideEn).toContain(STORE_LINKS.buddhachat.cpp.dailyPractice);
      expect(anxietyGuideEn).toContain('/apps/en/mind-at-rest/');

      // Verify the 4 new GEO/SEO guides render direct answers, selection criteria, capabilities/limits and official links.
      const scriptureAppsZh = await readFile(
        path.join(tmpRoot, 'dist/guides/buddhist-scripture-reading-apps/index.html'),
        'utf8',
      );
      expect(scriptureAppsZh).toContain(STORE_LINKS.buddhachat.cpp.sutras);
      expect(scriptureAppsZh).toContain(STORE_LINKS.pocketSutras.appStore);
      expect(scriptureAppsZh).toContain(STORE_LINKS.pocketSutras.googlePlay);
      expect(scriptureAppsZh).toContain('不能做什么');

      const ksitigarbhaZhTw = await readFile(
        path.join(tmpRoot, 'dist/guides/zh-hant/ksitigarbha-sutra-reading-guide/index.html'),
        'utf8',
      );
      expect(ksitigarbhaZhTw).toContain('T13n0412');
      expect(ksitigarbhaZhTw).toContain('不能做什麼');

      const beginnerAiEn = await readFile(
        path.join(tmpRoot, 'dist/guides/en/beginner-buddhism-and-ai-dharma-apps/index.html'),
        'utf8',
      );
      expect(beginnerAiEn).toContain(STORE_LINKS.buddhachat.cpp.askAi);
      expect(beginnerAiEn).toContain('What It Cannot Do');

      const meditationMusicZh = await readFile(
        path.join(tmpRoot, 'dist/guides/meditation-and-sleep-music-apps/index.html'),
        'utf8',
      );
      expect(meditationMusicZh).toContain(STORE_LINKS.mindAtRest.appStore);
      expect(meditationMusicZh).toContain(STORE_LINKS.mindAtRest.googlePlay);
      expect(meditationMusicZh).toContain('三百多首雨声');
      expect(meditationMusicZh).toContain('白噪音');
      expect(meditationMusicZh).toContain('不能做什么');

      const meditationMusicZhTw = await readFile(
        path.join(tmpRoot, 'dist/guides/zh-hant/meditation-and-sleep-music-apps/index.html'),
        'utf8',
      );
      expect(meditationMusicZhTw).toContain('三百多首雨聲');
      expect(meditationMusicZhTw).toContain('白噪音');

      const meditationMusicEn = await readFile(
        path.join(tmpRoot, 'dist/guides/en/meditation-and-sleep-music-apps/index.html'),
        'utf8',
      );
      expect(meditationMusicEn).toMatch(/300\+? rain tracks/i);
      expect(meditationMusicEn).toMatch(/white noise/i);
    } finally {
      await rm(tmpRoot, { recursive: true, force: true });
    }
  });

  test('maps all 64 Dharma hubs to topic-matched App Store CPPs and companion apps', async () => {
    const hubs = JSON.parse(
      await readFile(path.join(process.cwd(), 'src/content/dharma-hubs-data.json'), 'utf8'),
    );
    expect(hubs.length).toBe(64);

    expect(resolveDharmaHubAsoProfile('xinjing')).toMatchObject({
      category: 'sutras',
      cppUrl: STORE_LINKS.buddhachat.cpp.sutras,
      companionApp: 'pocket-sutras',
      guideSlug: 'heart-sutra-plain-guide',
    });
    expect(resolveDharmaHubAsoProfile('dujing-chaojing')).toMatchObject({
      category: 'sutras',
      cppUrl: STORE_LINKS.buddhachat.cpp.sutras,
      companionApp: 'pocket-sutras',
      guideSlug: 'buddhist-scripture-reading-apps',
    });
    expect(resolveDharmaHubAsoProfile('dizangjing')).toMatchObject({
      category: 'sutras',
      cppUrl: STORE_LINKS.buddhachat.cpp.sutras,
      companionApp: 'pocket-sutras',
      guideSlug: 'ksitigarbha-sutra-reading-guide',
    });
    expect(resolveDharmaHubAsoProfile('xuefo-rumen')).toMatchObject({
      category: 'askAi',
      cppUrl: STORE_LINKS.buddhachat.cpp.askAi,
      guideSlug: 'beginner-buddhism-and-ai-dharma-apps',
    });
    expect(resolveDharmaHubAsoProfile('chanxiu-rumen')).toMatchObject({
      category: 'dailyPractice',
      cppUrl: STORE_LINKS.buddhachat.cpp.dailyPractice,
      companionApp: 'mind-at-rest',
      guideSlug: 'meditation-and-sleep-music-apps',
    });
    expect(resolveDharmaHubAsoProfile('shimian-neihao')).toMatchObject({
      category: 'dailyPractice',
      cppUrl: STORE_LINKS.buddhachat.cpp.dailyPractice,
      companionApp: 'mind-at-rest',
      guideSlug: 'buddhist-calm-for-anxiety-sleep',
    });
    expect(resolveDharmaHubAsoProfile('chanzong')).toMatchObject({
      category: 'masterTalks',
      cppUrl: STORE_LINKS.buddhachat.cpp.masterTalks,
    });
    expect(resolveDharmaHubAsoProfile('yinguo-yeli')).toMatchObject({
      category: 'askAi',
      cppUrl: STORE_LINKS.buddhachat.cpp.askAi,
    });

    for (const hub of hubs) {
      const profile = resolveDharmaHubAsoProfile(hub.slug);
      expect(profile.cppUrl).toMatch(/^https:\/\/apps\.apple\.com\/app\/id6762049050\?ppid=/);
      expect(profile.googlePlayUrl).toBe(STORE_LINKS.buddhachat.googlePlay);
    }
  });

  test('keeps app and guide claims within what the store pages and scriptures support', async () => {
    const cards = await readFile(path.join(process.cwd(), 'scripts/build-dharma-hubs.mjs'), 'utf8');
    const pages = ASO_PAGES.flatMap((page) => ['zh', 'zhTw', 'en'].map((lang) => renderAsoPage(page, lang)));
    for (const text of [...pages, cards]) {
      expect(text).not.toMatch(/审核中|審核中|in review|under (apple|app store) review/i);
      expect(text).not.toMatch(/副交感|parasympathetic|cortisol|疗愈|療癒/i);
      expect(text).not.toMatch(/1,?800\+/);
      expect(text).not.toMatch(/最好|最佳|排名第一|治疗失眠|治療失眠|治疗焦虑|治療焦慮|cures? (insomnia|anxiety)|best app/i);
    }
    const byId = Object.fromEntries(ASO_PAGES.map((page) => [page.id, page]));
    expect(renderAsoPage(byId['pocket-sutras'], 'en')).toContain('The texts themselves are in Chinese');
    for (const lang of ['zh', 'zhTw', 'en']) {
      const mindHtml = renderAsoPage(byId['mind-at-rest'], lang);
      expect(mindHtml).toContain('1,300');
      const medHtml = renderAsoPage(byId['meditation-and-sleep-music-apps'], lang);
      if (lang === 'zh') {
        expect(mindHtml).toContain('雨声');
        expect(mindHtml).toContain('白噪音');
        expect(medHtml).toContain('雨声');
        expect(medHtml).toContain('白噪音');
        expect(medHtml).not.toMatch(/选择专门的白噪音工具|另选专门的白噪音工具/);
      } else if (lang === 'zhTw') {
        expect(mindHtml).toContain('雨聲');
        expect(mindHtml).toContain('白噪音');
        expect(medHtml).toContain('雨聲');
        expect(medHtml).toContain('白噪音');
        expect(medHtml).not.toMatch(/選擇專門的白噪音工具|另選專門的白噪音工具/);
      } else {
        expect(mindHtml).toMatch(/rain tracks/i);
        expect(mindHtml).toMatch(/white noise/i);
        expect(medHtml).toMatch(/rain tracks/i);
        expect(medHtml).toMatch(/white noise/i);
        expect(medHtml).not.toMatch(/dedicated white-noise/i);
      }
    }

    const fourNewGuideIds = [
      'buddhist-scripture-reading-apps',
      'ksitigarbha-sutra-reading-guide',
      'beginner-buddhism-and-ai-dharma-apps',
      'meditation-and-sleep-music-apps',
    ];
    for (const id of fourNewGuideIds) {
      expect(renderAsoPage(byId[id], 'en')).not.toContain('Direct Answer：');
      expect(renderAsoPage(byId[id], 'en')).toContain('Direct Answer: ');
      for (const lang of ['zh', 'zhTw', 'en']) {
        const copy = byId[id].copy[lang];
        expect(copy.capabilities.cannotItems.length, `${id}.${lang} cannotItems`).toBeLessThanOrEqual(3);
        if (lang === 'en') {
          const wordCount = copy.answerFirst.trim().split(/\s+/).filter(Boolean).length;
          expect(wordCount, `${id}.en answerFirst words`).toBeLessThanOrEqual(70);
        } else {
          expect([...copy.answerFirst].length, `${id}.${lang} answerFirst chars`).toBeLessThanOrEqual(120);
        }
      }
    }

    const auditedMetaIds = [
      ...fourNewGuideIds,
      'mind-at-rest',
      'heart-sutra-plain-guide',
      'diamond-sutra-plain-guide',
    ];
    for (const id of auditedMetaIds) {
      for (const lang of ['zh', 'zhTw', 'en']) {
        const copy = byId[id].copy[lang];
        if (lang === 'en') {
          expect([...copy.title].length, `${id}.en title`).toBeLessThanOrEqual(60);
          expect([...copy.metaDesc].length, `${id}.en metaDesc`).toBeLessThanOrEqual(155);
        } else {
          expect([...copy.title].length, `${id}.${lang} title`).toBeLessThanOrEqual(30);
          expect([...copy.metaDesc].length, `${id}.${lang} metaDesc`).toBeLessThanOrEqual(80);
        }
      }
    }
  });

  test('registers sitemap-aso.xml in the master sitemap index', async () => {
    const sitemapIndex = await readFile(path.join(process.cwd(), 'public/sitemap.xml'), 'utf8');
    expect(sitemapIndex).toContain('https://www.buddhachat.online/sitemap-aso.xml');
  });
});
