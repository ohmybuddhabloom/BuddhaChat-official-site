import bios from './zentube-channel-bios.json';

/**
 * A video-site teacher's own profile text (users.bio on the video site), regenerated with
 * `node scripts/build-masters-zentube-bios.mjs`. Owner 2026-11-23: the generic teacher page shows this
 * existing text as it is. The reviewed, translated copy in sourceChannelProfiles still wins where it
 * exists; this covers the teachers that have none (妙华法师, 万行法师, 法藏法师…).
 */
const BIOS: Readonly<Record<string, string>> = bios;
const VIDEO_CHANNEL_PREFIX = 'source-author:zentube_video:';

export function zentubeChannelBio(sourceAuthorKey: string | null | undefined): string | null {
  if (typeof sourceAuthorKey !== 'string' || !sourceAuthorKey.startsWith(VIDEO_CHANNEL_PREFIX)) return null;
  return BIOS[decodeURIComponent(sourceAuthorKey.slice(VIDEO_CHANNEL_PREFIX.length))] ?? null;
}
