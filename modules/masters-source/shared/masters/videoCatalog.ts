import louYulieVideos from './lou-yulie-videos.json';
import nanVideos from './nan-videos.json';
import shengyenVideos from './shengyen-videos.json';
import hsingyunJingangVideos from './hsingyun-jingang-videos.json';
import chinaMastersClips from './china-masters-clips-r2.json';
import chinaMastersOriginals from './china-masters-originals-r2.json';
import dzongsarVideos from './dzongsar-videos-r2.json';

export type MastersMediaKind = 'teaching' | 'interview' | 'memorial' | 'reading' | 'recitation' | 'demonstration';
export type MastersVideo = {
  id: string; person_id: string; title: string; youtube?: string; duration: number;
  language?: string;
  media_kind?: MastersMediaKind; series_id?: string; series_title?: string;
  attribution?: string; source_institution?: string; source_url?: string;
  requires_native_acceptance?: boolean;
  storage_provider?: 'youtube' | 'r2';
  r2_hls_path?: string;
  r2_poster_path?: string;
  r2_subtitles?: Record<string, string>;
  subtitles_hidden?: boolean;
  is_clip?: boolean;
  linked_full_video_id?: string;
  linked_clip_video_id?: string;
  sort_rank?: number;
  hidden?: boolean;
};

const reviewedVideos: MastersVideo[] = [
  { id: 'xy-video-W4438geBhss', person_id: 'hsing-yun', title: '金刚经大义（一）· 第 1 段', youtube: 'W4438geBhss', duration: 506 },
  { id: 'xy-video-6J17zQh5tbU', person_id: 'hsing-yun', title: '金刚经大义（一）· 第 2 段', youtube: '6J17zQh5tbU', duration: 459 },
  ...hsingyunJingangVideos as MastersVideo[],
  ...nanVideos as MastersVideo[],
  ...shengyenVideos as MastersVideo[],
  ...louYulieVideos as MastersVideo[],
  ...chinaMastersClips as MastersVideo[],
  ...chinaMastersOriginals as MastersVideo[],
  ...dzongsarVideos as MastersVideo[],
];

const hiddenVideoIds = new Set(reviewedVideos.filter(video => video.hidden === true).map(video => video.id));
export const videos = reviewedVideos.filter(video => !hiddenVideoIds.has(video.id))
  .sort((first, second) => (first.sort_rank ?? 0) - (second.sort_rank ?? 0));
// 下架名单供生成和登记使用。运行时由活动目录识别不可用的 R2 影音。
export const isHiddenMastersVideo = (id: string) => hiddenVideoIds.has(id)
  || (/^(?:cm-(?:clip|full)|dz-r2)-/.test(id) && !videos.some(video => video.id === id));

export function getLinkedMastersFullVideo(clip: MastersVideo): MastersVideo | undefined {
  if (clip.is_clip !== true || clip.hidden === true || !clip.linked_full_video_id) return undefined;
  return videos.find(video => video.id === clip.linked_full_video_id && video.is_clip === false
    && video.person_id === clip.person_id && video.linked_clip_video_id === clip.id);
}

export function getMastersR2PosterUrl(video: Pick<MastersVideo, 'storage_provider' | 'hidden' | 'r2_hls_path' | 'r2_poster_path'>): string | undefined {
  if (video.storage_provider !== 'r2' || video.hidden === true) return undefined;
  const prefix = /^((?:clips\/china-masters|videos-china-masters)\/[a-z]+\/[0-9]{3}|videos-dzongsar-self\/(?:yt_[A-Za-z0-9_-]{11}|vimeo_[0-9]+)|videos-dzongsar\/singles\/00[12])\/index\.m3u8$/.exec(video.r2_hls_path ?? '')?.[1];
  if (prefix && video.r2_poster_path === `${prefix}/poster.jpg`) return `https://media.buddhachat.cc/${video.r2_poster_path}`;
  return undefined;
}

export const mediaKindLabels: Record<MastersMediaKind, string> = {
  teaching: '本人讲课', interview: '他人访谈与回忆', memorial: '纪念资料', reading: '他人朗读',
  recitation: '本人诵读', demonstration: '本人示范教程',
};

export function getMastersVideoMetadata(video: MastersVideo) {
  const isR2 = video.storage_provider === 'r2';
  return {
    mediaKind: video.media_kind ?? 'teaching',
    attribution: video.attribution ?? (isR2 ? '' : '星云大师本人讲座录像'),
    sourceInstitution: video.source_institution ?? (isR2 ? '' : 'ibpsradio 佛香数位网路电台'),
    sourceUrl: video.source_url ?? (!isR2 && video.youtube
      ? `https://www.youtube.com/watch?v=${video.youtube}` : undefined),
    seriesId: video.series_id ?? 'hsing-yun-jingang-1993',
    seriesTitle: video.series_title ?? '金刚经大义（一）',
  };
}

export function getMastersVideoSeries(video: MastersVideo) {
  const seriesId = getMastersVideoMetadata(video).seriesId;
  return videos.filter(item => item.person_id === video.person_id && getMastersVideoMetadata(item).seriesId === seriesId);
}

export function getMastersVideoGroups(personId: string) {
  const groups: Array<{ id: string; title: string; kind: MastersMediaKind; videos: MastersVideo[] }> = [];
  for (const video of videos.filter(item => item.person_id === personId)) {
    const metadata = getMastersVideoMetadata(video);
    const group = groups.find(item => item.id === metadata.seriesId && item.kind === metadata.mediaKind);
    if (group) group.videos.push(video);
    else groups.push({ id: metadata.seriesId, title: metadata.seriesTitle, kind: metadata.mediaKind, videos: [video] });
  }
  return groups;
}
