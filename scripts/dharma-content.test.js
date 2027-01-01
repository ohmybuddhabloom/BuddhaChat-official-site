import { describe, expect, it } from 'vitest';
import { copyFile, mkdir, mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import * as fc from 'fast-check';
import * as OpenCC from 'opencc-js';
import { buildDharmaHubs } from './build-dharma-hubs.mjs';
import { ownerKept, problems } from './check-dharma-content.mjs';
import hubs from '../src/content/dharma-hubs-data.json';

const routes = { zh: '/dharma/', zhTw: '/dharma/zh-hant/', en: '/dharma/en/' };
const origin = 'https://www.buddhachat.online';
const topic = slug => hubs.find(h => h.slug === slug);

describe('专题、推荐与三语目录', () => {
  it('负责人 2026-12-30 定：4 条视频回到原来的 7 个推荐位', () => {
    const places = {
      ekqmlgibpFj: [['amituojing', 9]], '-vyzz3oBeZQ': [['chizhou', 5]],
      'eB2_F7qw6Q4': [['caifu-bushi', 9], ['mengjing-ganying', 5], ['buddhism-science', 8]],
      DSdUgfhoxvn: [['shengbing-yangsheng', 8], ['buddhism-science', 15]],
    };
    const found = hubs.flatMap(h => h.videos.flatMap((v, i) => ownerKept.has(v.id) ? [[v.id, h.slug, i]] : []));
    expect(found.sort()).toEqual(Object.entries(places).flatMap(([id, at]) => at.map(([slug, i]) => [id, slug, i])).sort());
    for (const h of hubs) expect(new Set(h.videos.map(v => v.id)).size).toBe(h.videos.length);
  });

  it('只放行这 4 个标题本身：换标题、换编号、加摘要、用在问答上，照样报错', () => {
    const others = hubs.flatMap(h => h.videos).filter(v => !ownerKept.has(v.id)).map(v => v.id);
    fc.assert(fc.property(fc.constantFrom(...ownerKept.entries()), fc.constantFrom(...others), fc.integer({ min: 0, max: hubs.length - 1 }),
      fc.constantFrom('念佛治好了抑郁症', '盐水吸引财富', '增福延寿', '激活自愈基因'), fc.integer({ min: 0, max: 4 }),
      ([id, title], other, index, phrase, way) => {
        const h = structuredClone(hubs[index]);
        const advice = '如有持续困扰，请及时就医。';
        const item = [{ id, title: title + ' ' + phrase, answerFirst: advice }, { id: other, title, answerFirst: advice },
          { id, title, answerFirst: advice + phrase }, null, { id, title: title.slice(1), answerFirst: advice }][way];
        if (item) h.videos.push(item); else h.articles.push({ id, title, answerFirst: advice });
        return problems(h).length > 0;
      }), { numRuns: 400, seed: 20261230 });
  });

  it('提到精神疾病的两条必须带就医提示，另外两条不配站方摘要', () => {
    const summary = id => [...new Set(hubs.flatMap(h => h.videos).filter(v => v.id === id).map(v => v.answerFirst))];
    for (const id of ['ekqmlgibpFj', '-vyzz3oBeZQ']) expect(summary(id)).toEqual(['本站提示：如有精神疾病或持续的情绪困扰，请及时就医。宗教修行不能替代专业诊疗。']);
    for (const id of ['eB2_F7qw6Q4', 'DSdUgfhoxvn']) expect(summary(id)).toEqual(['']);
    for (const id of ['ekqmlgibpFj', '-vyzz3oBeZQ']) {
      const h = structuredClone(hubs.find(x => x.videos.some(v => v.id === id)));
      h.videos.find(v => v.id === id).answerFirst = '';
      expect(problems(h)).toEqual([id + ' 缺少及时就医提示']);
    }
  });

  it('逐条检查站方说明、问答、推荐标题和摘要', () => {
    expect(hubs.flatMap(h => problems(h).map(p => h.slug + ' ' + p))).toEqual([]);
  });

  it('繁体编辑区没有简体专用字，原始视频题名保持原语言', () => {
    const toTraditional = OpenCC.Converter({ from: 'cn', to: 'tw' });
    const toSimplified = OpenCC.Converter({ from: 'tw', to: 'cn' });
    const chars = new Set(hubs.flatMap(h => [...(h.zhTw + JSON.stringify(h.editorial.zhTw))]));
    // 排除「云何」「干擾」一类两种字形都成立的用字。
    const onlySimplified = [...chars].filter(c => !'云干群台'.includes(c) &&
      toSimplified(c) === c && toTraditional(c) !== c);
    expect(onlySimplified).toEqual([]);
  });

  it('核对玄奘译心经、大悲心陀罗尼经与成唯识论卷二的关键原句或释义', () => {
    // CBETA T0251、T1060、T1585 卷二 7b26–29。只核对列明的片段，释义不作原文。
    expect(topic('xinjing').articles.find(a => a.id === 'yuanhui-129-q001').answerFirst).toContain('“照见五蕴皆空”');
    expect(topic('xinjing').editorial.zh.keyPoints.join('')).toContain('无苦集灭道，无智亦无得');
    expect(topic('chizhou').editorial.zh.answerFirst).toContain('诵持大悲章句');
    expect(topic('chizhou').editorial.zhTw.answerFirst).toContain('誦持大悲章句');
    expect(topic('chizhou').editorial.zh.faqs.some(f => f.a.includes('即说咒曰'))).toBe(true);
    expect(topic('weishi').editorial.zh.keyPoints.join('')).toContain('异熟指第八识，思量指第七识');
    expect(topic('donghuachan').editorial.zh.keyPoints.join('')).toContain('广东韶关翁源东华山');
  });

  it('把危险说法随机塞进任意专题的编辑区、推荐或问答都会报错', () => {
    const violations = ['念佛治好了抑郁症', '激活自愈基因', '精神分裂靠消业', '镇 宅辟邪', '增福延壽',
      '盐水吸引财富', '治療抑鬱', '观照五蕴皆空', '知之为乐', 'activate dormant genes',
      'Mantras cure depression', 'attract wealth', 'Mindfulness can ease insomnia'];
    fc.assert(fc.property(fc.integer({ min: 0, max: hubs.length - 1 }), fc.constantFrom(...Object.keys(routes)),
      fc.constantFrom(...violations), fc.integer({ min: 0, max: 7 }), (index, lang, phrase, position) => {
        const h = structuredClone(hubs[index]);
        const ed = h.editorial[lang];
        const targets = [[h, lang], [ed, 'metaDesc'], [ed, 'answerFirst'], [ed.keyPoints, 0],
          [ed.faqs[0], 'a'], [ed.faqs[0], 'q'], [h.videos[0], 'title'], [h.articles[0], 'answerFirst']];
        const [obj, key] = targets[position];
        obj[key] += ' ' + phrase;
        return problems(h).length > 0;
      }), { numRuns: 400, seed: 2511060 });
  });

  it('所有旧路径都生成页面，三语目录、规范网址、站点地图、问答与各页内容一致', async () => {
    const rootDir = await mkdtemp(path.join(tmpdir(), 'hubs-'));
    const source = 'src/content/dharma-hubs-data.json';
    const html = uri => readFile(path.join(rootDir, 'dist', uri, 'index.html'), 'utf8');
    try {
      await mkdir(path.join(rootDir, 'src/content'), { recursive: true });
      await copyFile(source, path.join(rootDir, source));
      const { pageCount, sitemapUrls } = await buildDharmaHubs({ rootDir });
      const urls = new Set(sitemapUrls.map(s => s.loc));
      expect(pageCount).toBe(195);
      expect(urls.size).toBe(195);
      for (const [lang, prefix] of Object.entries(routes)) {
        const index = await html(prefix);
        expect(index).toContain('rel="canonical" href="' + origin + prefix + '"');
        for (const h of hubs) {
          const uri = prefix + h.slug + '/';
          expect(urls.has(origin + uri)).toBe(true);
          expect(index.includes('href="' + uri + '"')).toBe(true);
          const page = await html(uri);
          expect(page.includes('rel="canonical" href="' + origin + uri + '"')).toBe(true);
          for (const alt of Object.values(routes)) expect(page.includes('href="' + origin + alt + h.slug + '/"')).toBe(true);
          const graph = JSON.parse(page.match(/<script type="application\/ld\+json">([^<]+)<\/script>/)[1]);
          expect(graph[0].description).toBe(h.editorial[lang].metaDesc);
          const faq = graph.find(item => item['@type'] === 'FAQPage');
          expect(faq.mainEntity.map(item => ({ q: item.name, a: item.acceptedAnswer.text }))).toEqual(h.editorial[lang].faqs);
          if (['chizhou', 'donghuachan', 'weishi'].includes(h.slug)) {
            expect(index).toContain(h.editorial[lang].metaDesc);
            expect(page).toContain(h.editorial[lang].answerFirst);
          }
        }
      }
    } finally {
      await rm(rootDir, { recursive: true, force: true });
    }
  }, 30000);
});
