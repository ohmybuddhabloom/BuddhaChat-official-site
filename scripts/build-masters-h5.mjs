import { createHash } from 'node:crypto';
import { cp, mkdir, readFile, writeFile } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ORIGIN = 'https://www.buddhachat.online';
const TODAY = new Date().toISOString().slice(0, 10);

const escapeHtml = (v) =>
  String(v ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');

const escapeJsonLd = (obj) => JSON.stringify(obj).replace(/</g, '\\u003c');

const REGION_LABELS = {
  'cn-mainland': '中国大陆 · 汉传',
  'cn-taiwan': '中国台湾 · 汉传',
  'cn-hk': '中国香港 · 汉传',
  'se-asia': '东南亚 · 南传上座部',
  'east-asia': '东亚 · 日韩禅宗',
  'south-asia': '南亚 · 佛学传承',
  'west': '国际 · 正念与禅修',
  'tibetan': '藏传佛教传承',
};

const MASTERS_SEO_HEAD = [
  '<meta name="description" content="BuddhaChat 法师与名家典藏：收录印顺导师、圣严法师、星云大师、虚云老和尚、弘一法师、南怀瑾、楼宇烈、一行禅师、阿姜查等62位中外高僧大德与佛学名家人物档案、原始著作与开示讲记。" />',
  `<link rel="canonical" href="${ORIGIN}/masters/" />`,
  '<meta property="og:title" content="法师与名家典藏 · BuddhaChat" />',
  '<meta property="og:description" content="62位中外高僧大德与佛学名家人物档案、原始著作、讲记与开示影音一站浏览。" />',
  '<meta property="og:type" content="website" />',
  `<meta property="og:url" content="${ORIGIN}/masters/" />`,
  `<meta property="og:image" content="${ORIGIN}/share/official-card-v1.jpg" />`,
  '<meta name="twitter:card" content="summary_large_image" />',
  `<script type="application/ld+json">${escapeJsonLd({
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: '法师与名家典藏 · BuddhaChat',
    url: `${ORIGIN}/masters/`,
    inLanguage: 'zh-CN',
    description:
      '收录印顺导师、圣严法师、星云大师、虚云老和尚、弘一法师、南怀瑾、楼宇烈、一行禅师、阿姜查等62位中外高僧大德与佛学名家人物档案、原始著作与讲记。',
    publisher: { '@type': 'Organization', name: 'BuddhaChat', url: ORIGIN },
  })}</script>`,
  '<style>#root:not(:empty)+#masters-ssr-content{display:none}</style>',
].join('');

function parseTsJsonExport(sourceText, marker) {
  const idx = sourceText.indexOf(marker);
  if (idx < 0) return null;
  const eq = sourceText.indexOf('=', idx);
  if (eq < 0) return null;
  let i = eq + 1;
  while (i < sourceText.length && /\s/.test(sourceText[i])) i++;
  const open = sourceText[i];
  const close = open === '[' ? ']' : open === '{' ? '}' : null;
  if (!close) return null;
  let depth = 0;
  let inStr = false;
  let esc = false;
  for (let j = i; j < sourceText.length; j++) {
    const ch = sourceText[j];
    if (inStr) {
      if (esc) { esc = false; continue; }
      if (ch === '\\') { esc = true; continue; }
      if (ch === '"') inStr = false;
      continue;
    }
    if (ch === '"') { inStr = true; continue; }
    if (ch === open) depth++;
    else if (ch === close) {
      depth--;
      if (depth === 0) {
        return JSON.parse(sourceText.slice(i, j + 1));
      }
    }
  }
  return null;
}

async function readJsonSafe(filePath, fallback) {
  try {
    return JSON.parse(await readFile(filePath, 'utf8'));
  } catch {
    return fallback;
  }
}

async function loadMastersDataset(sourceDir) {
  const sharedDir = path.join(sourceDir, 'shared/masters');
  const peopleSrc = await readFile(path.join(sharedDir, 'people.ts'), 'utf8');
  const people = (parseTsJsonExport(peopleSrc, 'export const people') || []).filter(
    (p) => p && !p.hidden && p.id,
  );

  let profileCopy = {};
  try {
    const pcSrc = await readFile(path.join(sharedDir, 'profileCopy.ts'), 'utf8');
    profileCopy = parseTsJsonExport(pcSrc, 'export const profileCopy') || {};
  } catch {
    profileCopy = {};
  }

  const collectionsByPerson = new Map();
  const addCollection = (personId, title, category = '') => {
    if (!personId || !title) return;
    if (!collectionsByPerson.has(personId)) collectionsByPerson.set(personId, []);
    const arr = collectionsByPerson.get(personId);
    if (!arr.some((c) => c.title === title)) arr.push({ title, category });
  };

  for (const c of await readJsonSafe(path.join(sharedDir, 'collection-index.json'), [])) {
    addCollection(c.person_id, c.title, c.category || '');
  }
  const hist = await readJsonSafe(path.join(sharedDir, 'historical-masters.json'), {});
  for (const c of hist.collections || []) {
    addCollection(c.person_id, c.title, c.category || '');
  }
  const yinshun = await readJsonSafe(path.join(sharedDir, 'yinshun-library.json'), {});
  for (const c of yinshun.collections || []) {
    addCollection('yin-shun', c.title || c.name, c.category || '佛学著作');
  }
  const dzongsar = await readJsonSafe(path.join(sharedDir, 'dzongsar-books-20261201.json'), {});
  for (const b of dzongsar.books || dzongsar.items || (Array.isArray(dzongsar) ? dzongsar : [])) {
    addCollection('dzongsar-khyentse', b.title || b.name, '著作');
  }
  const lou = await readJsonSafe(path.join(sharedDir, 'lou-yulie-guides.json'), []);
  for (const g of Array.isArray(lou) ? lou : lou.items || []) {
    addCollection('lou-yulie', g.title || g.name, '专题导读');
  }

  const worksByPerson = new Map();
  const articleIndex = await readJsonSafe(path.join(sharedDir, 'article-index.json'), []);
  for (const a of articleIndex) {
    if (!a?.person_id || !a?.title) continue;
    if (!worksByPerson.has(a.person_id)) worksByPerson.set(a.person_id, { count: 0, samples: [] });
    const entry = worksByPerson.get(a.person_id);
    entry.count += 1;
    if (entry.samples.length < 36 && !entry.samples.includes(a.title)) {
      entry.samples.push(a.title);
    }
  }

  return { people, profileCopy, collectionsByPerson, worksByPerson };
}

function renderMasterPageHtml(person, copy, collections, worksInfo, relatedMasters, entityGraphEntry) {
  const pageUrl = `${ORIGIN}/masters/p/${encodeURIComponent(person.id)}/`;
  const displayName = person.name_en ? `${person.name}（${person.name_en}）` : person.name;
  const regionLabel = REGION_LABELS[person.region] || '佛学与正念传承';
  const intro =
    (copy?.intro && copy.intro.trim()) ||
    `${person.name}${person.name_en ? ` (${person.name_en})` : ''}，${person.type || '法师'}，专注${person.label || '佛学著作与禅修指导'}。在 BuddhaChat 浏览完整生平资料、著作书目与相关开示。`;
  const bio = (copy?.bio && copy.bio.trim()) || intro;
  const metaDesc = intro.replace(/\s+/g, ' ').slice(0, 155);
  const title = `${person.name}${person.name_en ? ` (${person.name_en})` : ''} — 生平、著作与开示典藏 · BuddhaChat`;
  const sameAs = Array.from(
    new Set([
      ...(entityGraphEntry?.sameAs || []),
      ...(person.url ? [person.url] : []),
      ...((copy?.sources || []).map((s) => s?.url).filter(Boolean)),
    ]),
  ).slice(0, 10);

  const personLd = {
    '@context': 'https://schema.org',
    '@type': 'Person',
    name: person.name,
    ...(person.name_en ? { alternateName: [person.name_en, ...(person.name_hant ? [person.name_hant] : [])] } : {}),
    description: bio.slice(0, 600),
    url: pageUrl,
    ...(person.portrait ? { image: person.portrait } : {}),
    ...(sameAs.length ? { sameAs } : {}),
    jobTitle: `${person.type || '法师'} · ${person.label || '佛学典藏'}`,
  };
  const breadcrumbLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'BuddhaChat', item: `${ORIGIN}/` },
      { '@type': 'ListItem', position: 2, name: '法师与名家典藏', item: `${ORIGIN}/masters/` },
      { '@type': 'ListItem', position: 3, name: person.name, item: pageUrl },
    ],
  };
  const ldGraph = [personLd, breadcrumbLd];
  if (collections.length || (worksInfo?.count || 0) > 0) {
    ldGraph.push({
      '@context': 'https://schema.org',
      '@type': 'CollectionPage',
      name: `${person.name}著作与开示合集`,
      url: pageUrl,
      about: { '@type': 'Person', name: person.name },
      numberOfItems: worksInfo?.count || collections.length,
      publisher: { '@type': 'Organization', name: 'BuddhaChat', url: ORIGIN },
    });
  }

  const collectionsHtml = collections.length
    ? `<section class="card"><h2>代表著作与文集目录（共 ${collections.length} 部）</h2><ul class="grid-list">${collections
        .map(
          (c) =>
            `<li><strong>${escapeHtml(c.title)}</strong>${c.category ? `<span class="tag">${escapeHtml(c.category)}</span>` : ''}</li>`,
        )
        .join('')}</ul></section>`
    : '';

  const worksHtml =
    worksInfo && worksInfo.samples.length
      ? `<section class="card"><h2>收录篇目精选（全库共收录 ${worksInfo.count} 篇）</h2><ul class="works-list">${worksInfo.samples
          .map((t) => `<li>${escapeHtml(t)}</li>`)
          .join('')}</ul><p class="hint">完整原文与全文检索请进入 <a href="/masters/">BuddhaChat 大师典藏阅读器</a>。</p></section>`
      : '';

  const sourcesHtml =
    copy?.sources && copy.sources.length
      ? `<section class="card"><h2>权威参考与资料出处</h2><ul>${copy.sources
          .map(
            (s) =>
              `<li><a href="${escapeHtml(s.url)}" rel="noopener noreferrer" target="_blank">${escapeHtml(s.title)}</a>${s.institution ? ` · <span class="muted">${escapeHtml(s.institution)}</span>` : ''}</li>`,
          )
          .join('')}</ul></section>`
      : '';

  const relatedHtml = relatedMasters.length
    ? `<nav class="card" aria-label="相关法师与名家"><h2>相关法师与名家</h2><ul class="pill-list">${relatedMasters
        .map(
          (m) =>
            `<li><a href="/masters/p/${encodeURIComponent(m.id)}/">${escapeHtml(m.name)}${m.name_en ? ` · ${escapeHtml(m.name_en)}` : ''}</a></li>`,
        )
        .join('')}</ul></nav>`
    : '';

  return `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${escapeHtml(title)}</title>
  <meta name="description" content="${escapeHtml(metaDesc)}" />
  <link rel="canonical" href="${escapeHtml(pageUrl)}" />
  <meta property="og:title" content="${escapeHtml(title)}" />
  <meta property="og:description" content="${escapeHtml(metaDesc)}" />
  <meta property="og:type" content="profile" />
  <meta property="og:url" content="${escapeHtml(pageUrl)}" />
  <meta property="og:site_name" content="BuddhaChat" />
  <meta property="og:image" content="${escapeHtml(person.portrait || `${ORIGIN}/share/official-card-v1.jpg`)}" />
  <meta name="twitter:card" content="summary_large_image" />
  <script type="application/ld+json">${escapeJsonLd(ldGraph)}</script>
  <style>
    :root{--bg:#f8f5ef;--card:#fff;--ink:#1f1d1a;--muted:#686157;--accent:#8a5a2b;--border:#e7dfd2}
    *{box-sizing:border-box}
    body{margin:0;font-family:-apple-system,BlinkMacSystemFont,"PingFang SC","Noto Serif SC",serif;background:var(--bg);color:var(--ink);line-height:1.75}
    .wrap{max-width:860px;margin:0 auto;padding:24px 18px 64px}
    .crumb{font-size:13px;color:var(--muted);margin-bottom:18px}
    .crumb a{color:var(--muted);text-decoration:none}
    .crumb a:hover{text-decoration:underline}
    .hero{background:var(--card);border:1px solid var(--border);border-radius:16px;padding:28px;margin-bottom:20px}
    h1{margin:0 0 8px;font-size:28px;line-height:1.3}
    .sub{color:var(--muted);font-size:14px;margin:0 0 16px}
    .answer-box{background:#f5efe4;border-left:4px solid var(--accent);padding:14px 16px;border-radius:8px;margin:16px 0}
    .cta-row{display:flex;flex-wrap:wrap;gap:10px;margin-top:18px}
    .btn{display:inline-block;padding:10px 18px;border-radius:999px;background:var(--accent);color:#fff;text-decoration:none;font-size:14px}
    .btn.sec{background:transparent;color:var(--accent);border:1px solid var(--accent)}
    .card{background:var(--card);border:1px solid var(--border);border-radius:14px;padding:22px 24px;margin-bottom:18px}
    h2{margin:0 0 12px;font-size:18px}
    ul{padding-left:20px;margin:0}
    li{margin-bottom:6px}
    .grid-list{list-style:none;padding:0;display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:10px}
    .grid-list li{background:#faf7f1;border:1px solid var(--border);border-radius:10px;padding:10px 12px;margin:0}
    .tag{display:inline-block;font-size:12px;color:var(--muted);margin-left:6px}
    .works-list{columns:2;column-gap:24px;font-size:14px}
    @media(max-width:640px){.works-list{columns:1}}
    .pill-list{list-style:none;padding:0;display:flex;flex-wrap:wrap;gap:8px}
    .pill-list a{display:inline-block;padding:6px 12px;border-radius:999px;background:#f5efe4;color:var(--ink);text-decoration:none;font-size:13px}
    .muted,.hint{color:var(--muted);font-size:13px}
    footer{margin-top:28px;font-size:13px;color:var(--muted);display:flex;flex-wrap:wrap;gap:14px}
    footer a{color:var(--muted);text-decoration:none}
  </style>
</head>
<body>
  <div class="wrap">
    <nav class="crumb" aria-label="面包屑导航">
      <a href="/">BuddhaChat 官网</a> / <a href="/masters/">法师与名家典藏</a> / <span>${escapeHtml(person.name)}</span>
    </nav>
    <article class="hero">
      <h1>${escapeHtml(displayName)}</h1>
      <p class="sub">${escapeHtml(person.type || '法师')} · ${escapeHtml(person.label || '佛学典藏')} · ${escapeHtml(regionLabel)}${person.years ? ` · ${escapeHtml(person.years)}` : ''}</p>
      <div class="answer-box"><strong>人物简介：</strong>${escapeHtml(bio)}</div>
      <div class="cta-row">
        <a class="btn" href="/masters/">在 BuddhaChat 大师典藏中阅读完整内容</a>
        <a class="btn sec" href="/dharma/">浏览佛学与修心专题</a>
        <a class="btn sec" href="/videos/">观看法师开示视频</a>
      </div>
    </article>
    ${collectionsHtml}
    ${worksHtml}
    ${sourcesHtml}
    ${relatedHtml}
    <footer>
      <a href="/">BuddhaChat 官网</a>
      <a href="/masters/">全部 62 位大师目录</a>
      <a href="/dharma/">佛学专题聚合</a>
      <a href="/sutra/">在线佛典大全</a>
      <a href="/videos/">法师开示视频</a>
      <a href="/music/">佛乐数字禅房</a>
      <a href="/download">下载 App</a>
    </footer>
  </div>
</body>
</html>`;
}

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const source = path.join(root, 'modules/masters-source');
const manifest = JSON.parse(await readFile(path.join(source, 'source-manifest.json'), 'utf8'));
for (const [relative, expected] of Object.entries(manifest.files)) {
  if (path.isAbsolute(relative) || relative.split(/[\\/]/).includes('..')) throw new Error('Invalid source path');
  const actual = createHash('sha256').update(await readFile(path.join(source, relative))).digest('hex');
  if (actual !== expected) throw new Error(`Masters source hash mismatch: ${relative}`);
}
if (!Object.keys(manifest.files).length) throw new Error('Empty Masters source manifest');
console.log(`Verified ${Object.keys(manifest.files).length} Masters source files`);

if (!process.argv.includes('--verify-only')) {
  const cwd = path.join(source, 'prototypes/masters-h5');
  for (const args of [['ci'], ['run', 'build:public']]) {
    const staging = process.env.VERCEL_ENV === 'preview' && process.env.VERCEL_GIT_COMMIT_REF === 'staging';
    // 1.4.2: Production App links to the same content as Staging. Yin Shun is visible everywhere since 11-12 (imported into Production).
    const production = process.env.VERCEL_ENV === 'production';
    const result = spawnSync(process.platform === 'win32' ? 'npm.cmd' : 'npm', args, {
      cwd,
      stdio: 'inherit',
      env: {
        ...process.env,
        VITE_MASTERS_APP_CONTENT_ENABLED: staging || production ? 'true' : 'false',
        VITE_MASTERS_YINSHUN_STAGING_VISIBLE: staging ? 'true' : 'false',
      },
    });
    if (result.error) throw result.error;
    if (result.status !== 0) throw new Error(`Masters ${args.join(' ')} failed`);
  }
  const html = await readFile(path.join(cwd, 'dist-public/index.html'), 'utf8');
  if (!html.includes('/masters/assets/')) throw new Error('Masters resource base mismatch');
  await mkdir(path.join(root, 'dist'), { recursive: true });
  await cp(path.join(cwd, 'dist-public'), path.join(root, 'dist/_masters'), { recursive: true });

  const { people, profileCopy, collectionsByPerson, worksByPerson } = await loadMastersDataset(source);

  const mastersSsrLinks = people
    .map(
      (p) =>
        `<li><a href="/masters/p/${encodeURIComponent(p.id)}/">${escapeHtml(p.name)}${p.name_en ? ` (${escapeHtml(p.name_en)})` : ''}</a>：${escapeHtml(p.label || p.type || '佛学典藏')}</li>`,
    )
    .join('');

  const mastersSsrBody = [
    '<main id="masters-ssr-content" style="max-width:760px;margin:24px auto;padding:0 16px;line-height:1.8">',
    '<h1>法师与名家典藏 · BuddhaChat</h1>',
    `<p>汇集近现代及当代汉传、南传、藏传与国际正念领域 ${people.length} 位高僧大德与佛学名家人物档案、原始著作、讲记与开示影音。</p>`,
    `<section><h2>收录全部 ${people.length} 位法师与名家</h2><ul>${mastersSsrLinks}</ul></section>`,
    '<nav aria-label="BuddhaChat 相关入口"><a href="https://www.buddhachat.online/">BuddhaChat 官网</a> · <a href="https://www.buddhachat.online/dharma/">佛学专题聚合</a> · <a href="https://www.buddhachat.online/videos/">法师开示视频</a> · <a href="https://www.buddhachat.online/sutra/">在线佛典大全</a> · <a href="https://yuanhui.buddhachat.online/">释源慧法师</a> · <a href="https://wanxing.buddhachat.online/">释万行法师</a></nav>',
    '</main>',
  ].join('');

  const enrichedHtml = html
    .replace('</head>', `${MASTERS_SEO_HEAD}</head>`)
    .replace('<div id="root"></div>', `<div id="root"></div>${mastersSsrBody}`);
  await writeFile(path.join(root, 'dist/_masters/index.html'), enrichedHtml, 'utf8');

  // Generate 62 individual crawlable master profile pages under dist/_masters/p/<id>/index.html
  const entityGraph = await readJsonSafe(path.join(root, 'src/content/wikidata-entity-graph.json'), { masters: {} });
  const sitemapUrls = [`${ORIGIN}/masters/`];
  for (let i = 0; i < people.length; i++) {
    const person = people[i];
    const related = people
      .filter((other) => other.id !== person.id && other.region === person.region)
      .slice(0, 8);
    const pageHtml = renderMasterPageHtml(
      person,
      profileCopy[person.id],
      collectionsByPerson.get(person.id) || [],
      worksByPerson.get(person.id) || null,
      related.length ? related : people.filter((other) => other.id !== person.id).slice(0, 8),
      entityGraph.masters?.[person.id],
    );
    const outDir = path.join(root, 'dist/_masters/p', person.id);
    await mkdir(outDir, { recursive: true });
    await writeFile(path.join(outDir, 'index.html'), pageHtml, 'utf8');
    sitemapUrls.push(`${ORIGIN}/masters/p/${encodeURIComponent(person.id)}/`);
  }

  const sitemapXml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...sitemapUrls.map(
      (loc, idx) =>
        `  <url>\n    <loc>${escapeHtml(loc)}</loc>\n    <lastmod>${TODAY}</lastmod>\n    <changefreq>monthly</changefreq>\n    <priority>${idx === 0 ? '0.9' : '0.8'}</priority>\n  </url>`,
    ),
    '</urlset>',
  ].join('\n');
  await writeFile(path.join(root, 'dist/sitemap-masters.xml'), sitemapXml, 'utf8');
  console.log(`Built Masters H5 + ${people.length} individual master SSR pages + sitemap-masters.xml (${sitemapUrls.length} URLs)`);
}
