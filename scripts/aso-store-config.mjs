export const ORIGIN = 'https://www.buddhachat.online';

export const STORE_LINKS = {
  buddhachat: {
    appStore: 'https://apps.apple.com/app/id6762049050',
    googlePlay: 'https://play.google.com/store/apps/details?id=com.chriskevin.buddhachat',
    cpp: {
      sutras: 'https://apps.apple.com/app/id6762049050?ppid=584a6f66-06e7-4dbc-b47e-74e692099127',
      dailyPractice: 'https://apps.apple.com/app/id6762049050?ppid=f51a74b5-305f-413f-bbb0-699be79f745c',
      masterTalks: 'https://apps.apple.com/app/id6762049050?ppid=8af9c7ef-a5d4-44db-b4b1-6df0b0985ab7',
      askAi: 'https://apps.apple.com/app/id6762049050?ppid=4a85d419-9c50-4dd3-aac4-96dd85b501f8',
    },
  },
  mindAtRest: {
    appStore: 'https://apps.apple.com/app/id6843915535',
    googlePlay: 'https://play.google.com/store/apps/details?id=online.buddhachat.xixin',
    bundleId: 'online.buddhachat.xixin',
    legalBase: 'https://legal.buddhachat.online/xixin',
  },
  pocketSutras: {
    appStore: 'https://apps.apple.com/app/id6843914861',
    googlePlay: 'https://play.google.com/store/apps/details?id=online.buddhachat.classics',
    bundleId: 'online.buddhachat.classics',
    legalBase: 'https://legal.buddhachat.online/classics',
  },
};

export const SCRIPTURE_HUB_SLUGS = new Set([
  'xinjing',
  'jingangjing',
  'liuzutanjing',
  'lengyanjing',
  'fahua',
  'huayan',
  'dizangjing',
  'amituojing',
  'ahan',
  'weishi',
  'zhongguan',
  'daodejing-chan',
  'dujing-chaojing',
]);

export const PRACTICE_HUB_SLUGS = new Set([
  'chanxiu-rumen',
  'dazuo-shenti',
  'juezhao',
  'huxi-guanxi',
  'wuhou-qixiu',
  'wangnian-sanluan',
  'donghuachan',
  'nianfo',
  'chizhou',
  'biguan',
  'jingxing-shuimian',
  'gongke-richang',
  'jiaolv-yali',
  'shimian-neihao',
  'shijian-gaoxiao',
]);

export const MASTER_HUB_SLUGS = new Set([
  'chanzong',
  'shitu-xinyang',
  'jielv-guiyi',
  'baifo-shaoxiang',
  'zaijia-xiuxing',
]);

export const GUIDE_BY_HUB_SLUG = {
  xinjing: 'heart-sutra-plain-guide',
  jingangjing: 'diamond-sutra-plain-guide',
  dizangjing: 'ksitigarbha-sutra-reading-guide',
  'dujing-chaojing': 'buddhist-scripture-reading-apps',
  'xuefo-rumen': 'beginner-buddhism-and-ai-dharma-apps',
  nianfo: 'beginner-buddhism-and-ai-dharma-apps',
  'gongke-richang': 'beginner-buddhism-and-ai-dharma-apps',
  'buddhism-science': 'beginner-buddhism-and-ai-dharma-apps',
  'chanxiu-rumen': 'meditation-and-sleep-music-apps',
  'dazuo-shenti': 'meditation-and-sleep-music-apps',
  'huxi-guanxi': 'meditation-and-sleep-music-apps',
  'jingxing-shuimian': 'meditation-and-sleep-music-apps',
  'jiaolv-yali': 'buddhist-calm-for-anxiety-sleep',
  'shimian-neihao': 'buddhist-calm-for-anxiety-sleep',
};

export function localizedAppPath(langKey, slug = '') {
  const prefix = langKey === 'en' ? '/apps/en' : langKey === 'zhTw' ? '/apps/zh-hant' : '/apps';
  return slug ? `${prefix}/${slug}/` : `${prefix}/`;
}

export function localizedGuidePath(langKey, slug) {
  const prefix = langKey === 'en' ? '/guides/en' : langKey === 'zhTw' ? '/guides/zh-hant' : '/guides';
  return `${prefix}/${slug}/`;
}

export function localizedDharmaPath(langKey, slug = '') {
  const prefix = langKey === 'en' ? '/dharma/en' : langKey === 'zhTw' ? '/dharma/zh-hant' : '/dharma';
  return slug ? `${prefix}/${slug}/` : `${prefix}/`;
}

export function resolveDharmaHubAsoProfile(slug) {
  const guideSlug = Object.hasOwn(GUIDE_BY_HUB_SLUG, slug) ? GUIDE_BY_HUB_SLUG[slug] : null;
  if (SCRIPTURE_HUB_SLUGS.has(slug)) {
    return {
      category: 'sutras',
      cppUrl: STORE_LINKS.buddhachat.cpp.sutras,
      googlePlayUrl: STORE_LINKS.buddhachat.googlePlay,
      companionApp: 'pocket-sutras',
      guideSlug,
    };
  }
  if (PRACTICE_HUB_SLUGS.has(slug)) {
    return {
      category: 'dailyPractice',
      cppUrl: STORE_LINKS.buddhachat.cpp.dailyPractice,
      googlePlayUrl: STORE_LINKS.buddhachat.googlePlay,
      companionApp: 'mind-at-rest',
      guideSlug,
    };
  }
  if (MASTER_HUB_SLUGS.has(slug)) {
    return {
      category: 'masterTalks',
      cppUrl: STORE_LINKS.buddhachat.cpp.masterTalks,
      googlePlayUrl: STORE_LINKS.buddhachat.googlePlay,
      companionApp: null,
      guideSlug,
    };
  }
  return {
    category: 'askAi',
    cppUrl: STORE_LINKS.buddhachat.cpp.askAi,
    googlePlayUrl: STORE_LINKS.buddhachat.googlePlay,
    companionApp: null,
    guideSlug,
  };
}
