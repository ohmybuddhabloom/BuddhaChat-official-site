/**
 * One teacher, several source identities.
 *
 * The content feed keys an author by `source-author:<kind>:<id>`, and the content
 * kind is part of that key, so the same teacher owns one identity per kind: a
 * zentube video author and a yuanhui article author can never share a key. This
 * registry is the single place that maps those identities back onto one person, so
 * the feed card, the video page and the author profile agree on one name, one
 * follow state and one set of content tabs.
 *
 * Stored keys are never rewritten: following a teacher writes every identity they
 * publish under, and the teacher counts as followed while any identity is followed.
 */

export type SourceAuthorKind = 'zentube_video' | 'yuanhui_article';

export type SourceAuthorEntry = { kind: SourceAuthorKind; id: string };

export type SourceAuthorPersonAvatarKey = 'yuanhui';

export type SourceAuthorIdentity = {
  sourceAuthorId?: string | null;
  userId?: string | null;
  name?: string | null;
  avatarUrl?: string | null;
};

export type SourceAuthorPerson = {
  id: string;
  /** An existing bundled portrait is authoritative across every source entry. */
  avatarKey?: SourceAuthorPersonAvatarKey;
  /** Display name per content locale; the first entry is the fallback. */
  names: Record<string, string>;
  /** Every spelling that must resolve to this person. */
  aliases: readonly string[];
  /** Every source identity this person publishes under. */
  authors: readonly SourceAuthorEntry[];
  /** Historical aliases resolve the person, but are never additional content tabs. */
  legacyKeys?: readonly string[];
};

/** Content kind -> the small tab label on the author profile. */
export const SOURCE_AUTHOR_KIND_TAB_KEY: Record<SourceAuthorKind, string> = {
  zentube_video: 'home.master.authorTabVideo',
  yuanhui_article: 'home.master.authorTabArticle',
};

const SOURCE_AUTHOR_KEY_PREFIX = 'source-author:';

// Identities read back from the live feed: a video identity is the zentube channel
// id, and an article identity is the source author slug, not the displayed name.
export const SOURCE_AUTHOR_PEOPLE: readonly SourceAuthorPerson[] = [
  {
    id: 'yuanhui',
    avatarKey: 'yuanhui',
    names: { 'zh-Hant': '源慧法師', 'zh-Hans': '源慧法师' },
    aliases: ['釋源慧', '释源慧', '釋源慧法師', '釋源慧法师', '释源慧法師', '释源慧法师', '源慧法师', '源慧法師', '源慧师父', '源慧師父'],
    legacyKeys: ['source-author:yuanhui_article:%E9%87%8B%E6%BA%90%E6%85%A7', 'source-author:yuanhui_article:%E9%87%8A%E6%BA%90%E6%85%A7', 'source-author:yuanhui_article:%E9%87%8B%E6%BA%90%E6%85%A7%E6%B3%95%E5%B8%AB', 'source-author:yuanhui_article:%E9%87%8B%E6%BA%90%E6%85%A7%E6%B3%95%E5%B8%88', 'source-author:yuanhui_article:%E9%87%8A%E6%BA%90%E6%85%A7%E6%B3%95%E5%B8%AB', 'source-author:yuanhui_article:%E9%87%8A%E6%BA%90%E6%85%A7%E6%B3%95%E5%B8%88', 'source-author:yuanhui_article:%E6%BA%90%E6%85%A7%E6%B3%95%E5%B8%88', 'source-author:yuanhui_article:%E6%BA%90%E6%85%A7%E6%B3%95%E5%B8%AB', 'source-author:yuanhui_article:%E6%BA%90%E6%85%A7%E5%B8%88%E7%88%B6', 'source-author:yuanhui_article:%E6%BA%90%E6%85%A7%E5%B8%AB%E7%88%B6'],
    authors: [
      { kind: 'zentube_video', id: '15' },
      { kind: 'yuanhui_article', id: 'shi-yuanhui' },
    ],
  },
];

function normalize(value: string | null | undefined): string {
  return typeof value === 'string' ? value.replace(/\s+/g, ' ').trim() : '';
}

export function sourceAuthorKey(kind: SourceAuthorKind, id: string): string {
  return `${SOURCE_AUTHOR_KEY_PREFIX}${kind}:${encodeURIComponent(id)}`;
}

export function sourceAuthorKindOf(key: string | null | undefined): SourceAuthorKind | null {
  if (typeof key !== 'string' || !key.startsWith(SOURCE_AUTHOR_KEY_PREFIX)) return null;
  const rest = key.slice(SOURCE_AUTHOR_KEY_PREFIX.length);
  const separator = rest.indexOf(':');
  if (separator <= 0) return null;
  const kind = rest.slice(0, separator);
  return kind === 'zentube_video' || kind === 'yuanhui_article' ? kind : null;
}

export function sourceAuthorTab(
  key: string | null | undefined,
): { kind: SourceAuthorKind; labelKey: string } | null {
  const kind = sourceAuthorKindOf(key);
  return kind ? { kind, labelKey: SOURCE_AUTHOR_KIND_TAB_KEY[kind] } : null;
}

export function personSourceAuthorKeys(person: SourceAuthorPerson | null | undefined): string[] {
  return person ? person.authors.map((author) => sourceAuthorKey(author.kind, author.id)) : [];
}

export function personForSourceAuthorKey(key: string | null | undefined): SourceAuthorPerson | null {
  if (!sourceAuthorKindOf(key) || typeof key !== 'string') return null;
  return SOURCE_AUTHOR_PEOPLE.find((person) => personSourceAuthorKeys(person).includes(key) || person.legacyKeys?.includes(key)) ?? null;
}

export function personForName(value: string | null | undefined): SourceAuthorPerson | null {
  const name = normalize(value);
  if (!name) return null;
  return SOURCE_AUTHOR_PEOPLE.find((person) => (
    Object.values(person.names).some((candidate) => normalize(candidate) === name)
    || person.aliases.some((alias) => normalize(alias) === name)
  )) ?? null;
}

export function personDisplayName(person: SourceAuthorPerson, locale?: string | null): string {
  const wanted = normalize(locale);
  return (wanted ? person.names[wanted] : undefined)
    ?? Object.values(person.names)[0]
    ?? person.id;
}

export function canonicalAuthorName(value: string | null | undefined, locale?: string | null): string {
  const name = normalize(value);
  const person = personForName(name);
  return person ? personDisplayName(person, locale) : name;
}

/** Preserve the entry kind, but never fetch a historical label as a content scope. */
export function currentSourceAuthorKey(key: string | null | undefined): string | null {
  if (!key) return null;
  const person = personForSourceAuthorKey(key);
  const kind = sourceAuthorKindOf(key);
  const author = person?.authors.find(author => author.kind === kind);
  return author ? sourceAuthorKey(author.kind, author.id) : key;
}

/** Explicit source identities win; a real account never merges merely by name. */
export function personForAuthor(identity: SourceAuthorIdentity): SourceAuthorPerson | null {
  if (identity.sourceAuthorId) return personForSourceAuthorKey(identity.sourceAuthorId);
  if (identity.userId) return null;
  return personForName(identity.name);
}

/** Stable person-level representative; the stored entry identity remains unchanged. */
export function representativeSourceAuthorKey(key: string | null | undefined): string | null {
  return personSourceAuthorKeys(personForSourceAuthorKey(key))[0] ?? currentSourceAuthorKey(key);
}

/** Shared header and tabs for every source entry, without an extra "all" category. */
export function sourceAuthorProfileModel(identity: SourceAuthorIdentity, locale?: string | null) {
  const person = personForAuthor(identity);
  const entrySourceAuthorId = currentSourceAuthorKey(identity.sourceAuthorId);
  // Registry order is stable. Entry kind only chooses the initially selected tab.
  const sourceAuthorKeys = entrySourceAuthorId
    ? person ? personSourceAuthorKeys(person) : [entrySourceAuthorId]
    : [];
  const tabs = sourceAuthorKeys.flatMap((key) => {
    const tab = sourceAuthorTab(key);
    return tab ? [{ key, ...tab }] : [];
  });
  return {
    personId: person?.id ?? null,
    name: person ? personDisplayName(person, locale) : normalize(identity.name),
    avatarKey: person?.avatarKey ?? null,
    avatarUrl: person?.avatarKey ? null : identity.avatarUrl ?? null,
    representativeSourceAuthorId: representativeSourceAuthorKey(identity.sourceAuthorId),
    entrySourceAuthorId,
    sourceAuthorKeys,
    tabs,
  };
}
