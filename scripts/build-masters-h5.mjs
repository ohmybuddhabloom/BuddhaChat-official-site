import { createHash } from 'node:crypto';
import { cp, mkdir, readFile, writeFile } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const MASTERS_SEO_HEAD = [
  '<meta name="description" content="BuddhaChat 法师与名家典藏：收录印顺导师、圣严法师、星云大师、弘一大师、南怀瑾、楼宇烈等现当代高僧大德与佛学名家的生平、著作与精选开示。"/>',
  '<link rel="canonical" href="https://www.buddhachat.online/masters/"/>',
  '<meta property="og:title" content="法师与名家 · BuddhaChat"/>',
  '<meta property="og:description" content="收录印顺导师、圣严法师、星云大师、弘一大师、南怀瑾、楼宇烈等佛学大师与名家的著作与开示。"/>',
  '<meta property="og:type" content="website"/>',
  '<meta property="og:url" content="https://www.buddhachat.online/masters/"/>',
  '<meta property="og:site_name" content="BuddhaChat"/>',
  '<meta property="og:image" content="https://www.buddhachat.online/share/official-card-v1.jpg"/>',
  '<meta name="twitter:card" content="summary_large_image"/>',
  '<script type="application/ld+json">{"@context":"https://schema.org","@type":"CollectionPage","name":"法师与名家 · BuddhaChat","url":"https://www.buddhachat.online/masters/","inLanguage":"zh-CN","description":"BuddhaChat 法师与名家典藏，收录印顺导师、圣严法师、星云大师、弘一大师、南怀瑾、楼宇烈等高僧大德与学者的著作与开示。","publisher":{"@type":"Organization","name":"BuddhaChat","url":"https://www.buddhachat.online"}}</script>',
  '<style>#root:not(:empty)+#masters-ssr-content{display:none}</style>',
].join('');

const MASTERS_SSR_BODY = [
  '<main id="masters-ssr-content" style="max-width:760px;margin:24px auto;padding:0 16px;line-height:1.8">',
  '<h1>法师与名家典藏 · BuddhaChat</h1>',
  '<p>汇集近现代及当代汉传、南传与佛学研究领域的高僧大德与名家人物档案、原始著作、讲记与开示影音。</p>',
  '<section><h2>收录代表人物</h2><ul>',
  '<li>印顺导师：妙云集、佛法概论、印度佛教思想史等佛学典藏</li>',
  '<li>圣严法师：法鼓山禅修指导、佛学入门与现代生活开示</li>',
  '<li>星云大师：人间佛教、金刚经讲话与日常修心文集</li>',
  '<li>弘一大师：南山律宗、四分律含注戒本与晚晴集</li>',
  '<li>楼宇烈教授：中国佛教哲学与传统文化讲演录</li>',
  '<li>南怀瑾先生：禅宗、唯识与儒释道典籍导读</li>',
  '<li><a href="https://yuanhui.buddhachat.online/">释源慧法师</a>：松园古寺住持，3,600+ 篇日常觉察与东华禅开示文章</li>',
  '<li><a href="https://wanxing.buddhachat.online/">释万行法师</a>：东华禅寺方丈，东华禅体系开示与著作</li>',
  '</ul></section>',
  '<nav aria-label="BuddhaChat 相关入口"><a href="https://www.buddhachat.online/">BuddhaChat 官网</a> · <a href="https://www.buddhachat.online/videos/">法师开示视频</a> · <a href="https://www.buddhachat.online/sutra/">在线佛典大全</a></nav>',
  '</main>',
].join('');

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
    const result = spawnSync(process.platform === 'win32' ? 'npm.cmd' : 'npm', args, { cwd, stdio: 'inherit', env: { ...process.env, VITE_MASTERS_APP_CONTENT_ENABLED: staging || production ? 'true' : 'false', VITE_MASTERS_YINSHUN_STAGING_VISIBLE: staging ? 'true' : 'false' } });
    if (result.error) throw result.error;
    if (result.status !== 0) throw new Error(`Masters ${args.join(' ')} failed`);
  }
  const html = await readFile(path.join(cwd, 'dist-public/index.html'), 'utf8');
  if (!html.includes('/masters/assets/')) throw new Error('Masters resource base mismatch');
  await mkdir(path.join(root, 'dist'), { recursive: true });
  await cp(path.join(cwd, 'dist-public'), path.join(root, 'dist/_masters'), { recursive: true });
  const enrichedHtml = html
    .replace('</head>', `${MASTERS_SEO_HEAD}</head>`)
    .replace('<div id="root"></div>', `<div id="root"></div>${MASTERS_SSR_BODY}`);
  await writeFile(path.join(root, 'dist/_masters/index.html'), enrichedHtml, 'utf8');
  console.log('Built Masters source into dist/_masters with SEO/GEO metadata');
}
