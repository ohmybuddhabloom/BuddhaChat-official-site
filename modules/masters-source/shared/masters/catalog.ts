import louYulieOriginals from './lou-yulie-originals.json';
import louYulieReading from './lou-yulie-reading.json';
import { bibliographicCollections } from './bibliographicGuides';
import historical from './historical-masters.json';
import historicalExpansion from './historical-expansion-20261008.json';
import yinshunLibrary from './yinshun-library.json';
import nextTextLibrary from './next-text-library-20261008.json';
import nextTextLibraryRound2 from './next-text-library-20261009.json';
import continuousLibrary from './continuous-library-20261009.json';
import zenOriginalsLibrary from './zen-originals-library-20261009.json';
import hongyiHuayanPreface from './hongyi-huayan-preface-1945.json';
import xuyunYunmenRefuge from './xuyun-yunmen-refuge-20261009.json';
import xuyunCausality from './xuyun-causality-20261009.json';
import xuyunNanhua from './xuyun-nanhua-20261009.json';
import xuyunShanghaiThree from './xuyun-shanghai-three-20261009.json';
import xuyunHangzhou from './xuyun-hangzhou-20261009.json';
import hongyiSifenPreface from './hongyi-sifen-preface-20261009.json';
import xuyunLettersNext from './xuyun-letters-next-20261009.json';
import xuyunLettersFinal from './xuyun-letters-final-20261010.json';
import xuyunEssaysShort from './xuyun-essays-short-20261010.json';
import xuyunEssaysNext from './xuyun-essays-next-20261010.json';
import supplementLibrary from './supplement-library-20261130.json';
import dzongsarBooks from './dzongsar-books-20261201.json';
import additionalArticles from './article-index.json';
import additionalCollections from './collection-index.json';
import readingContent from './reading-content.json';
import { people } from './people';
import { videos } from './videoCatalog';
export { videos, mediaKindLabels, getMastersVideoMetadata, getMastersVideoGroups, getMastersVideoSeries, getMastersR2PosterUrl, getLinkedMastersFullVideo, isHiddenMastersVideo } from './videoCatalog';
export type { MastersVideo, MastersMediaKind } from './videoCatalog';

export const authors = people;
export const articles = readingContent.chapters;
export type MastersArticleSummary = {
  id: string; book_id: string; person_id: string; title: string; author: string;
  source_sha256: string; text_version?: string; source_order: number; paragraph_count: number;
  language?: string;
};
export const articleSummaries: MastersArticleSummary[] = [
  ...articles.map(({ id, book_id, person_id, title, author, source_sha256, source_order, paragraphs }) =>
    ({ id, book_id, person_id, title, author, source_sha256, source_order, paragraph_count: paragraphs.length })),
  ...additionalArticles,
  ...louYulieOriginals.articles,
  ...yinshunLibrary.articles,
  ...supplementLibrary.articles,
  ...dzongsarBooks.articles,
  ...louYulieReading.chapters.map(({ id, book_id, person_id, title, author, source_sha256, text_version, source_order, paragraphs }) =>
    ({ id, book_id, person_id, title, author, source_sha256, text_version, source_order, paragraph_count: paragraphs.length })),
];
export function mastersTextVersion(article: { source_sha256: string; text_version?: string }) { return article.text_version ?? article.source_sha256; }
const summariesById = new Map<string, MastersArticleSummary>();
const summariesByCollection = new Map<string, MastersArticleSummary[]>();
for (const article of articleSummaries) {
  if (!summariesById.has(article.id)) summariesById.set(article.id, article);
  const rows = summariesByCollection.get(article.book_id) ?? [];
  rows.push(article);
  summariesByCollection.set(article.book_id, rows);
}
for (const rows of summariesByCollection.values()) rows.sort((a, b) => a.source_order - b.source_order);
export function getArticleSummary(id: string) { return summariesById.get(id); }
export function getCollectionArticleSummaries(id: string) {
  return summariesByCollection.get(id)?.slice() ?? [];
}
const publishableZenOriginalsCollections = zenOriginalsLibrary.collections.filter(collection => summariesByCollection.has(collection.id));
export const collections = [
  { id: 'yh-dayi-001', title: '答疑解惑 · 第一期', person_id: 'yuanhui' },
  { id: 'sy-05-02', title: '正信的佛教', person_id: 'sheng-yen' },
  { id: 'sy-05-03', title: '學佛群疑', person_id: 'sheng-yen' },
  { id: 'xy-miwuzhijian', title: '迷悟之间', person_id: 'hsing-yun' },
  { id: 'xy-pinseng', title: '贫僧有话要说', person_id: 'hsing-yun' },
  { id: 'xy-renjianfojiao', title: '人间佛教佛陀本怀', person_id: 'hsing-yun' },
  { id: 'nhj-lunyu-biecai', title: '论语别裁', person_id: 'nan-huaijin' },
  { id: 'nhj-laozi-tashuo', title: '老子他说', person_id: 'nan-huaijin' },
  { id: 'nhj-jingangjing-shuoshenme', title: '金刚经说什么', person_id: 'nan-huaijin' },
  ...additionalCollections,
  ...historical.collections.map(collection => ({
    ...collection,
    ...hongyiSifenPreface.collection_updates.find(update => update.id === collection.id),
  })),
  ...historicalExpansion.collections.map(collection => ({
    ...collection,
    ...xuyunLettersNext.collection_updates.find(update => update.id === collection.id),
    ...xuyunLettersFinal.collection_updates.find(update => update.id === collection.id),
  })),
  ...yinshunLibrary.collections,
  ...nextTextLibrary.collections,
  ...nextTextLibraryRound2.collections,
  ...continuousLibrary.collections,
  ...publishableZenOriginalsCollections,
  ...hongyiHuayanPreface.collections,
  ...xuyunYunmenRefuge.collections.map(collection => ({
    ...collection,
    ...xuyunCausality.collection_updates.find(update => update.id === collection.id),
    ...xuyunNanhua.collection_updates.find(update => update.id === collection.id),
    ...xuyunShanghaiThree.collection_updates.find(update => update.id === collection.id),
    ...xuyunHangzhou.collection_updates.find(update => update.id === collection.id),
  })),
  ...xuyunEssaysShort.collections.map(collection => ({
    ...collection,
    ...xuyunEssaysNext.collection_updates.find(update => update.id === collection.id),
  })),
  ...louYulieReading.collections,
  ...louYulieOriginals.collections,
  ...supplementLibrary.collections,
  ...dzongsarBooks.collections,
  ...bibliographicCollections,
];

export type MastersArticle = typeof articles[number] & { language?: string };
export type MastersAuthor = typeof authors[number];
export type MastersCollection = typeof collections[number];
export type MastersRoute =
  | { kind: 'home' }
  | { kind: 'person'; id: string }
  | { kind: 'collection'; id: string }
  | { kind: 'article'; id: string }
  | { kind: 'video'; id: string };

export function getArticle(id: string): MastersArticle | undefined {
  return articles.find(article => article.id === id) ?? louYulieReading.chapters.find(article => article.id === id);
}
export function getCollection(id: string) { return collections.find(collection => collection.id === id); }
export function getAuthor(id: string) { return authors.find(author => author.id === id); }
export function getCollectionArticles(id: string) {
  return [...articles, ...louYulieReading.chapters].filter(article => article.book_id === id).sort((a, b) => a.source_order - b.source_order);
}
export function itemOwner(id: string): string | undefined {
  return getAuthor(id)?.id ?? getArticleSummary(id)?.person_id ?? getCollection(id)?.person_id ?? videos.find(video => video.id === id)?.person_id;
}

/** Resolve only known content. Route aliases never manufacture author or article identities. */
export function resolveMastersRoute(route: string): MastersRoute | null {
  if (route === 'home') return { kind: 'home' };
  const alias = authors.find(author => author.route === route);
  if (alias) return { kind: 'person', id: alias.id };
  if (route === 'yuanhui-book') return { kind: 'collection', id: 'yh-dayi-001' };
  const separator = route.indexOf(':');
  if (separator < 1) return null;
  const prefix = route.slice(0, separator);
  const id = route.slice(separator + 1);
  if (prefix === 'person' && getAuthor(id)) return { kind: 'person', id };
  if (prefix === 'shengyen-book') {
    const collectionId = `sy-${id}`;
    return getCollection(collectionId) ? { kind: 'collection', id: collectionId } : null;
  }
  if (['collection', 'book', 'external'].includes(prefix) && getCollection(id)) return { kind: 'collection', id };
  if (['article', 'chapter', 'reader'].includes(prefix) && getArticleSummary(id)) return { kind: 'article', id };
  if (prefix === 'video' && videos.some(video => video.id === id)) return { kind: 'video', id };
  return null;
}
