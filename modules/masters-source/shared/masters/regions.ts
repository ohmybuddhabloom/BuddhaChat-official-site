export type MastersLocale = 'en' | 'zh-Hans' | 'zh-Hant';

export type MastersRegionId =
  | 'cn-mainland'
  | 'cn-taiwan'
  | 'th'
  | 'mm'
  | 'us'
  | 'jp'
  | 'kr'
  | 'gb'
  | 'lk'
  | 'au'
  | 'de'
  | 'in'
  | 'vn'
  | 'my'
  | 'kh'
  | 'bt';

export type MastersRegionMeta = {
  id: MastersRegionId;
  labels: Record<MastersLocale, string>;
};

export const MASTERS_REGIONS: readonly MastersRegionMeta[] = [
  { id: 'cn-mainland', labels: { 'zh-Hans': '中国大陆', 'zh-Hant': '中國大陸', en: 'Mainland China' } },
  { id: 'cn-taiwan', labels: { 'zh-Hans': '中国台湾', 'zh-Hant': '中國台灣', en: 'Taiwan, China' } },
  { id: 'th', labels: { 'zh-Hans': '泰国', 'zh-Hant': '泰國', en: 'Thailand' } },
  { id: 'mm', labels: { 'zh-Hans': '缅甸', 'zh-Hant': '緬甸', en: 'Myanmar' } },
  { id: 'vn', labels: { 'zh-Hans': '越南', 'zh-Hant': '越南', en: 'Vietnam' } },
  { id: 'lk', labels: { 'zh-Hans': '斯里兰卡', 'zh-Hant': '斯里蘭卡', en: 'Sri Lanka' } },
  { id: 'my', labels: { 'zh-Hans': '马来西亚', 'zh-Hant': '馬來西亞', en: 'Malaysia' } },
  { id: 'jp', labels: { 'zh-Hans': '日本', 'zh-Hant': '日本', en: 'Japan' } },
  { id: 'kr', labels: { 'zh-Hans': '韩国', 'zh-Hant': '韓國', en: 'South Korea' } },
  { id: 'us', labels: { 'zh-Hans': '美国', 'zh-Hant': '美國', en: 'United States' } },
  { id: 'gb', labels: { 'zh-Hans': '英国', 'zh-Hant': '英國', en: 'United Kingdom' } },
  { id: 'au', labels: { 'zh-Hans': '澳大利亚', 'zh-Hant': '澳大利亞', en: 'Australia' } },
  { id: 'de', labels: { 'zh-Hans': '德国', 'zh-Hant': '德國', en: 'Germany' } },
  { id: 'in', labels: { 'zh-Hans': '印度', 'zh-Hant': '印度', en: 'India' } },
  { id: 'kh', labels: { 'zh-Hans': '柬埔寨', 'zh-Hant': '柬埔寨', en: 'Cambodia' } },
  { id: 'bt', labels: { 'zh-Hans': '不丹', 'zh-Hant': '不丹', en: 'Bhutan' } },
];

const regionById = new Map<string, MastersRegionMeta>(MASTERS_REGIONS.map(r => [r.id, r]));

export type RegionTaggedMaster = {
  id: string;
  region?: MastersRegionId | string;
  locales?: readonly string[];
  hidden?: boolean;
};

export type MasterRegionContext = {
  /** Resolved market code from 我的地区 or time zone (e.g. 'TH', 'MY', 'VN', 'JP', 'TW', 'LK', 'US', 'AU'). */
  market?: string | null;
  /** True when the user manually selected a specific market in 我的地区. */
  marketIsManual?: boolean;
  /** True when the user explicitly selected "other" in 我的地区 (do not infer country from time zone). */
  ignoreTimeZone?: boolean;
  /** Resolved App content locale (e.g. 'th', 'vi', 'ja', 'ko', 'ms', 'km', 'hi', 'my', 'si', 'de', 'dz', 'zh-Hans', 'zh-Hant', 'en'). */
  contentLocale?: string | null;
  /** True when the user manually chose a content language. */
  contentLocaleIsManual?: boolean;
  /** App UI locale ('zh-Hans' | 'zh-Hant' | 'en'). */
  appLocale?: MastersLocale | null;
  /** Raw device locale identifier (e.g. 'th-TH', 'en-TH', 'my-MM', 'en-GB'). */
  deviceLocaleIdentifier?: string | null;
  /** Device IANA time zone (e.g. 'Asia/Bangkok', 'Asia/Yangon', 'Asia/Seoul'). */
  timeZone?: string | null;
};

const LANGUAGE_TO_REGION: Readonly<Record<string, MastersRegionId>> = {
  th: 'th',
  my: 'mm',
  vi: 'vn',
  si: 'lk',
  ms: 'my',
  ja: 'jp',
  ko: 'kr',
  de: 'de',
  hi: 'in',
  km: 'kh',
  dz: 'bt',
};

const COUNTRY_TO_REGION: Readonly<Record<string, MastersRegionId>> = {
  CN: 'cn-mainland',
  TW: 'cn-taiwan',
  HK: 'cn-taiwan',
  MO: 'cn-taiwan',
  TH: 'th',
  MM: 'mm',
  VN: 'vn',
  LK: 'lk',
  MY: 'my',
  JP: 'jp',
  KR: 'kr',
  US: 'us',
  GB: 'gb',
  UK: 'gb',
  AU: 'au',
  DE: 'de',
  IN: 'in',
  KH: 'kh',
  BT: 'bt',
};

const SINGLE_TIMEZONE_TO_REGION: Readonly<Record<string, MastersRegionId>> = {
  'Asia/Bangkok': 'th',
  'Asia/Yangon': 'mm',
  'Asia/Rangoon': 'mm',
  'Asia/Ho_Chi_Minh': 'vn',
  'Asia/Saigon': 'vn',
  'Asia/Colombo': 'lk',
  'Asia/Kuala_Lumpur': 'my',
  'Asia/Kuching': 'my',
  'Asia/Tokyo': 'jp',
  Japan: 'jp',
  'Asia/Seoul': 'kr',
  ROK: 'kr',
  'Europe/London': 'gb',
  GB: 'gb',
  'GB-Eire': 'gb',
  'Europe/Berlin': 'de',
  'Europe/Busingen': 'de',
  'Asia/Kolkata': 'in',
  'Asia/Calcutta': 'in',
  'Asia/Phnom_Penh': 'kh',
  'Asia/Thimphu': 'bt',
  'Asia/Thimbu': 'bt',
  'Asia/Taipei': 'cn-taiwan',
  'Asia/Hong_Kong': 'cn-taiwan',
  Hongkong: 'cn-taiwan',
  'Asia/Macau': 'cn-taiwan',
  'Asia/Macao': 'cn-taiwan',
  'Asia/Shanghai': 'cn-mainland',
  'Asia/Chongqing': 'cn-mainland',
  'Asia/Chungking': 'cn-mainland',
  'Asia/Harbin': 'cn-mainland',
  'Asia/Urumqi': 'cn-mainland',
  PRC: 'cn-mainland',
  'Pacific/Honolulu': 'us',
};

const US_TIMEZONE = /^(America\/(New_York|Detroit|Chicago|Denver|Phoenix|Boise|Los_Angeles|Anchorage|Juneau|Sitka|Metlakatla|Yakutat|Nome|Adak|Menominee|Indiana\/[A-Za-z_]+|Kentucky\/[A-Za-z_]+|North_Dakota\/[A-Za-z_]+)|US\/[A-Za-z_-]+)$/;
const AU_TIMEZONE = /^(Australia\/[A-Za-z_]+|Antarctica\/Macquarie)$/;
const ASIAN_REGIONS = new Set<MastersRegionId>(['th', 'mm', 'vn', 'lk', 'my', 'jp', 'kr', 'kh', 'bt', 'in', 'cn-taiwan', 'cn-mainland']);

function masterRegionFromCountry(country?: string | null): MastersRegionId | null {
  const code = String(country ?? '').trim().toUpperCase();
  return code ? (COUNTRY_TO_REGION[code] ?? null) : null;
}

function masterRegionFromTimeZone(timeZone?: string | null): MastersRegionId | null {
  const zone = String(timeZone ?? '').trim();
  if (!zone) return null;
  if (SINGLE_TIMEZONE_TO_REGION[zone]) return SINGLE_TIMEZONE_TO_REGION[zone];
  if (US_TIMEZONE.test(zone)) return 'us';
  if (AU_TIMEZONE.test(zone)) return 'au';
  return null;
}

function countryFromLocaleIdentifier(identifier?: string | null): string | null {
  const raw = String(identifier ?? '').trim().replaceAll('_', '-');
  if (!raw) return null;
  const parts = raw.split('-').slice(1);
  const found = parts.find(part => /^[A-Za-z]{2}$/.test(part));
  return found ? found.toUpperCase() : null;
}

function normalizePrimaryLanguage(tag?: string | null): string {
  const raw = String(tag ?? '').trim().replaceAll('_', '-').toLowerCase();
  if (!raw) return '';
  const parts = raw.split('-');
  if (parts[0] === 'zh') {
    if (parts.includes('hant') || parts.some(p => p === 'tw' || p === 'hk' || p === 'mo')) return 'zh-hant';
    return 'zh-hans';
  }
  return parts[0];
}

/**
 * Determine which country/region of masters should be prioritized for the current user.
 * Examples:
 * - Thai user (contentLocale='th', market='TH', timeZone='Asia/Bangkok', or deviceLocale='en-TH') -> 'th'
 * - Myanmar / Vietnam / Japan / Korea / Sri Lanka / Malaysia / US / UK / AU / DE -> matching country
 * - Traditional Chinese ('zh-Hant') -> 'cn-taiwan'; Simplified Chinese ('zh-Hans') -> 'cn-mainland'
 */
export function resolvePreferredMasterRegion(context: MasterRegionContext): MastersRegionId | null {
  const marketRegion = masterRegionFromCountry(context.market);
  if (context.marketIsManual && marketRegion) return marketRegion;

  const contentLang = normalizePrimaryLanguage(context.contentLocale);
  if (contentLang && LANGUAGE_TO_REGION[contentLang]) {
    return LANGUAGE_TO_REGION[contentLang];
  }

  const timeZoneRegion = context.ignoreTimeZone ? null : masterRegionFromTimeZone(context.timeZone);
  const deviceCountryRegion = masterRegionFromCountry(countryFromLocaleIdentifier(context.deviceLocaleIdentifier));
  const geoRegion = marketRegion ?? timeZoneRegion ?? deviceCountryRegion;

  if (context.contentLocaleIsManual) {
    if (contentLang === 'zh-hant') return 'cn-taiwan';
    if (contentLang === 'zh-hans') return 'cn-mainland';
    return geoRegion;
  }

  const effectiveLang = contentLang || normalizePrimaryLanguage(context.appLocale);
  if (effectiveLang === 'zh-hant') {
    if (geoRegion && ASIAN_REGIONS.has(geoRegion) && geoRegion !== 'cn-mainland') return geoRegion;
    return 'cn-taiwan';
  }
  if (effectiveLang === 'zh-hans') {
    if (geoRegion && ASIAN_REGIONS.has(geoRegion)) return geoRegion;
    return 'cn-mainland';
  }

  return geoRegion;
}

/**
 * Which region filter chip should be selected by default when opening the Masters directory.
 * - For specific countries (e.g. Japan when community language is Japanese, Thailand for Thai,
 *   Taiwan for Traditional Chinese), select that country chip by default so the top label
 *   matches the local masters shown.
 * - For Simplified Chinese users in Mainland/default zh-Hans, keep "All regions" selected so
 *   curated Mainland and Taiwan Chinese masters stay visible together.
 */
export function defaultSelectedMasterRegion(
  preferredRegion: MastersRegionId | null | undefined,
  locale: MastersLocale,
): MastersRegionId | null {
  if (!preferredRegion) return null;
  if (preferredRegion === 'cn-mainland' && locale === 'zh-Hans') return null;
  return preferredRegion;
}

export function mastersRegionLabel(locale: MastersLocale, region?: string): string {
  if (!region) return '';
  const meta = regionById.get(region);
  if (!meta) return '';
  return meta.labels[locale] ?? meta.labels['zh-Hans'];
}

export function mastersRegionMatches(region: string | undefined, query: string): boolean {
  const q = query.trim().toLocaleLowerCase();
  if (!q || !region) return false;
  const meta = regionById.get(region);
  if (!meta) return false;
  return Object.values(meta.labels).some(label => label.toLocaleLowerCase().includes(q));
}

export function isMasterRecommendedForLocale(person: RegionTaggedMaster, locale: MastersLocale): boolean {
  if (!person.locales || person.locales.length === 0) return true;
  return person.locales.includes(locale);
}

// Featured home-strip ordering for English users so globally recognized masters lead while
// keeping core cross-cultural Chinese masters immediately reachable.
const ENGLISH_HOME_PRIORITY: readonly string[] = [
  'thich-nhat-hanh',
  'ajahn-chah',
  'sheng-yen',
  'hsing-yun',
  'buddhadasa',
  'bhikkhu-bodhi',
  'ajahn-brahm',
  'walpola-rahula',
  'shunryu-suzuki',
  'hsuan-hua',
];

const ZH_REGIONS = new Set<string>(['cn-mainland', 'cn-taiwan']);
const THERAVADA_REGIONS = new Set<string>(['th', 'mm', 'lk', 'kh', 'my', 'in']);
const THERAVADA_LINEAGE_IDS = new Set<string>([
  'ajahn-brahm',
  'ajahn-sumedho',
  'ajahn-amaro',
  'ajahn-pasanno',
  'ajahn-sucitto',
  'thanissaro-bhikkhu',
  'bhikkhu-bodhi',
  'bhikkhu-sujato',
  'ayya-khema',
  'bhikkhu-analayo',
  'thich-nhat-hanh',
]);
const EAST_ASIA_REGIONS = new Set<string>(['jp', 'kr', 'vn', 'cn-taiwan', 'cn-mainland']);

function regionAffinityTier(person: RegionTaggedMaster, preferredRegion: MastersRegionId, locale: MastersLocale): number {
  const region = person.region ?? '';
  // For Simplified Chinese users in Mainland China (or overseas Chinese defaulting to zh-Hans),
  // keep the curated Chinese circle (Mainland + Taiwan) together as Tier 0 so core featured masters stay intact.
  if (preferredRegion === 'cn-mainland' && locale === 'zh-Hans') {
    return ZH_REGIONS.has(region) ? 0 : 1;
  }
  if (region === preferredRegion) return 0;
  if (preferredRegion === 'cn-taiwan') {
    return region === 'cn-mainland' ? 1 : 2;
  }
  if (preferredRegion === 'cn-mainland') {
    return region === 'cn-taiwan' ? 1 : 2;
  }
  if (THERAVADA_REGIONS.has(preferredRegion)) {
    if (THERAVADA_REGIONS.has(region) || THERAVADA_LINEAGE_IDS.has(person.id)) return 1;
    return 2;
  }
  if (preferredRegion === 'jp' || preferredRegion === 'kr' || preferredRegion === 'vn') {
    return EAST_ASIA_REGIONS.has(region) ? 1 : 2;
  }
  if (preferredRegion === 'bt') {
    return region === 'in' || ZH_REGIONS.has(region) ? 1 : 2;
  }
  return 1;
}

export function sortMastersForLocale<T extends RegionTaggedMaster>(
  list: readonly T[],
  locale: MastersLocale,
  preferredRegion?: MastersRegionId | null,
): T[] {
  const priority = new Map<string, number>(ENGLISH_HOME_PRIORITY.map((id, idx) => [id, idx]));
  const baseCompare = (a: T, b: T): number => {
    if (locale !== 'en') return 0;
    const pa = priority.get(a.id);
    const pb = priority.get(b.id);
    if (pa !== undefined || pb !== undefined) {
      return (pa ?? 999) - (pb ?? 999);
    }
    const aIntl = a.region && !ZH_REGIONS.has(a.region) ? 0 : 1;
    const bIntl = b.region && !ZH_REGIONS.has(b.region) ? 0 : 1;
    return aIntl - bIntl;
  };
  if (!preferredRegion) {
    return locale === 'en' ? list.slice().sort(baseCompare) : list.slice();
  }
  return list.slice().sort((a, b) => {
    const ta = regionAffinityTier(a, preferredRegion, locale);
    const tb = regionAffinityTier(b, preferredRegion, locale);
    if (ta !== tb) return ta - tb;
    return baseCompare(a, b);
  });
}

export function featuredMastersForHome<T extends RegionTaggedMaster>(
  list: readonly T[],
  locale: MastersLocale,
  limit = 10,
  preferredRegion?: MastersRegionId | null,
): T[] {
  const visible = list.filter(p => !p.hidden);
  const matching = visible.filter(p =>
    (preferredRegion && p.region === preferredRegion) || isMasterRecommendedForLocale(p, locale),
  );
  const ordered = sortMastersForLocale(matching.length ? matching : visible, locale, preferredRegion);
  return ordered.slice(0, Math.max(1, limit));
}

export function availableMasterRegions<T extends RegionTaggedMaster>(
  list: readonly T[],
  preferredRegion?: MastersRegionId | null,
): MastersRegionId[] {
  const present = new Set(list.map(p => p.region).filter(Boolean) as string[]);
  const regions = MASTERS_REGIONS.map(r => r.id).filter(id => present.has(id));
  if (preferredRegion && present.has(preferredRegion)) {
    return [preferredRegion, ...regions.filter(id => id !== preferredRegion)];
  }
  return regions;
}

export function filterMastersForDisplay<T extends RegionTaggedMaster>(
  list: readonly T[],
  options: {
    locale: MastersLocale;
    showAll: boolean;
    region?: string | null;
    preferredRegion?: MastersRegionId | null;
    query?: string;
    matchAuthor?: (person: T, query: string) => boolean;
  },
): T[] {
  const visible = list.filter(p => !p.hidden);
  const q = (options.query ?? '').trim();
  const preferred = options.preferredRegion ?? null;
  const pool = q
    ? visible.filter(p => (options.matchAuthor ? options.matchAuthor(p, q) : false) || mastersRegionMatches(p.region, q))
    : options.showAll
      ? visible
      : visible.filter(p => (preferred && p.region === preferred) || isMasterRecommendedForLocale(p, options.locale));
  const byRegion = options.region ? pool.filter(p => p.region === options.region) : pool;
  return sortMastersForLocale(byRegion, options.locale, preferred);
}
