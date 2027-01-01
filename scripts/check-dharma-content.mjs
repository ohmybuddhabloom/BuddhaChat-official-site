import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

// 检查编辑文字和推荐标题。问题中的病名、就医提示和正常的经名都可以出现。
const unsafe = [
  /治[好愈癒病]|根治|包治|[药藥]到病除|痊愈|治[疗療]抑[郁鬱]|手到病除|愈病|[療疗]效保[证證]|[经經]咒治[疗療]|(?:念佛|持咒|[经經]咒|[诵誦]咒|辟谷|打坐|禅修|禪修|誦經|诵经|正念|修行).{0,12}(?:可治|能治|治[愈癒]|治[抑焦癌]|治疗|治療|根治|治失眠|改善失眠|緩解失眠|缓解失眠)/,
  /(?:激活|啟動|启动|活化|喚醒|唤醒).{0,10}基因|自[愈癒]基因|[鎮镇]宅|[辟避]邪|增福延[寿壽]|延[寿壽]|延年益[寿壽]|增加.{0,6}年.{0,2}[寿壽]命/,
  /(?:消[业業]|超度|懺悔|忏悔|[业業]力|[业業]障).{0,24}(?:精神分裂|精神疾病|抑[郁鬱]|改善病情)|(?:精神分裂|精神疾病|抑[郁鬱]).{0,24}(?:消[业業]|超度|[业業]力|[业業]障)/,
  /吸引[財财]富|[补補][財财]法|招[财財]|[盐鹽].{0,24}[財财][富運运]|rapid financial growth|attract (?:money|wealth)|(?:cure[sd]?|heal[sd]?|treat[sd]?|reverse[sd]?|ease[sd]?|reduce[sd]?) (?:the struggle with )?(?:depression|illness|insomnia|schizophrenia|disease)|activate.{0,15}genes|prolong (?:your )?life/i,
  /[观觀]照五[蕴蘊]皆空|知之为乐|知之為樂|六耳[圆圓]通|[无無]苦[无無]慧|[无無]量[庄莊][严嚴][經经]|[将將]此身心奉[尘塵][刹剎]|断文经|第七[识識]是阿[赖賴]耶|第八[识識]是[无無][余餘]依[识識]/,
];
const mental = /精神(?:分裂|疾病|病)|抑[郁鬱]|[憂忧]鬱症|躁[鬱郁]症|恐慌症|强迫症|強迫症|mental illness|depression/i;
const advice = /及[時时]就[醫医]|seek.{0,30}(medical|professional)|see.{0,20}(doctor|professional)/i;

// 负责人 2026-12-30 定：这 4 条法师视频恢复推荐。只放行编号和原标题都对上的标题，站方摘要照查。
export const ownerKept = new Map([
  ['ekqmlgibpFj', '20多年的精神疾病，念佛治好了！【大安法师开示】'],
  ['-vyzz3oBeZQ', '经咒治疗抑郁'],
  ['eB2_F7qw6Q4', 'Place SALT in Your Room Like THIS for Rapid Financial Growth || Shi Heng Yi Motivation'],
  ['DSdUgfhoxvn', '医学上说人只能活到“基因允许的岁数”，延长不了寿命。但是佛教却讲修行可以“延寿”。——万行法师'],
]);

export function problems(hub) {
  const errors = [];
  const check = (label, text) => {
    const normalized = text.normalize('NFKC').replace(/[\s\u200b]+/g, ' ');
    for (const rule of unsafe) {
      const match = normalized.match(rule) || normalized.replace(/(?<=\p{Script=Han}) +(?=\p{Script=Han})/gu, '').match(rule);
      if (match) errors.push(label + ' ' + match[0]);
    }
    if (mental.test(text) && !advice.test(text)) errors.push(label + ' 缺少及时就医提示');
  };
  for (const [lang, copy] of Object.entries(hub.editorial)) {
    const text = hub[lang] + ' ' + [copy.metaDesc, copy.answerFirst, ...copy.keyPoints, ...copy.faqs.flatMap(f => [f.q, f.a])].join('\n');
    check(lang, text);
    for (const { q, a } of copy.faqs) {
      if (mental.test(q) && !advice.test(a)) errors.push(lang + ' 问答缺少就医提示');
    }
    if (lang !== 'en' && /[a-z]{3}/i.test(text.replaceAll('BuddhaChat', ''))) errors.push(lang + ' 夹英文');
    if (hub.slug === 'chizhou' && (/池州|九[华華]山|Chizhou|Jiuhua/i.test(text) || !/持咒|mantra/i.test(text))) errors.push(lang + ' 持咒文不对题');
    if (hub.slug === 'donghuachan' && (/天童|曹洞|Tiantong|Caodong/i.test(text) || !/万行|萬行|Wanxing/i.test(text))) errors.push(lang + ' 东华禅出处');
  }
  const checkItem = (item, kept) => {
    const summary = item.answerFirst || '';
    check(item.id, kept ? summary : item.title + '\n' + summary);
    if (kept && mental.test(item.title) && !advice.test(summary)) errors.push(item.id + ' 缺少及时就医提示');
    if (/[a-z]{3}/i.test(summary)) errors.push(item.id + ' 摘要夹英文');
  };
  for (const item of hub.articles) checkItem(item, false);
  for (const item of hub.videos) checkItem(item, ownerKept.get(item.id) === item.title);
  return errors;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const hubs = JSON.parse(readFileSync(new URL('../src/content/dharma-hubs-data.json', import.meta.url), 'utf8'));
  const errors = hubs.flatMap(h => problems(h).map(error => h.slug + ' ' + error));
  console.log(hubs.length, '个专题，问题数', errors.length);
  if (errors.length) {
    console.error(errors.slice(0, 12).join('\n'));
    process.exitCode = 1;
  }
}
