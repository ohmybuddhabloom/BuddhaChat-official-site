import type { MastersRegionId } from './regions';

export type MastersPerson = {
  id: string;
  hidden?: boolean;
  name: string;
  name_hant?: string;
  name_en?: string;
  portrait: string;
  aliases: string;
  type: string;
  label: string;
  route: string;
  url: string;
  region: MastersRegionId;
  locales: readonly ('en' | 'zh-Hans' | 'zh-Hant')[];
  years?: string;
};

export const people: MastersPerson[] = [
  {
    "id": "yuanhui",
    "hidden": true,
    "name": "源慧师父",
    "portrait": "https://yuanhui.buddhachat.online/assets/images/topics/yuanhui/hero-mobile-v3.avif",
    "aliases": "源慧法师源慧法師",
    "type": "法师",
    "label": "个人主页",
    "route": "yuanhui",
    "url": "https://yuanhui.buddhachat.online/",
    "region": "cn-mainland",
    "locales": [
      "zh-Hans",
      "zh-Hant"
    ]
  },
  {
    "id": "sheng-yen",
    "name": "圣严法师",
    "portrait": "https://www.shengyen.org/images/bio/bio-1.png",
    "aliases": "聖嚴法師",
    "type": "法师",
    "label": "中文著作典藏",
    "route": "shengyen",
    "url": "https://ddc.shengyen.org/",
    "region": "cn-taiwan",
    "locales": [
      "zh-Hans",
      "zh-Hant",
      "en"
    ]
  },
  {
    "id": "hsing-yun",
    "name": "星云大师",
    "portrait": "https://books.masterhsingyun.org/images/banner/HsingYun.png",
    "aliases": "星雲大師",
    "type": "法师",
    "label": "著作与影音典藏",
    "route": "person",
    "url": "",
    "region": "cn-taiwan",
    "locales": [
      "zh-Hans",
      "zh-Hant",
      "en"
    ]
  },
  {
    "id": "nan-huaijin",
    "name": "南怀瑾",
    "portrait": "https://www.chinanews.com.cn/cul/2012/10-23/U397P4T8D4269724F107DT20121023144005.jpg",
    "aliases": "南懷瑾",
    "type": "名家",
    "label": "名家典藏",
    "route": "nan",
    "url": "",
    "region": "cn-taiwan",
    "locales": [
      "zh-Hans",
      "zh-Hant"
    ]
  },
  {
    "id": "xu-yun",
    "name": "虚云老和尚",
    "portrait": "https://www.bfnn.org/hsuyun/images/photo01.jpg",
    "aliases": "虚云和尚虛雲老和尚德清",
    "type": "法师",
    "label": "禅修与法汇",
    "route": "xuyun",
    "url": "https://yjsfj.pusa123.com/pusa/ldzs/6249.shtml",
    "region": "cn-mainland",
    "locales": [
      "zh-Hans",
      "zh-Hant",
      "en"
    ]
  },
  {
    "id": "hong-yi",
    "name": "弘一法师",
    "portrait": "https://www.bfnn.org/hungyi/images/photo01.jpg",
    "aliases": "弘一大师弘一大師李叔同李息霜演音",
    "type": "法师",
    "label": "律学与著述",
    "route": "hongyi",
    "url": "https://www.bfnn.org/hungyi/article.htm",
    "region": "cn-mainland",
    "locales": [
      "zh-Hans",
      "zh-Hant"
    ]
  },
  {
    "id": "lou-yulie",
    "name": "楼宇烈",
    "portrait": "https://news.pku.edu.cn/virtual_attach_file.vsb?afc=_MzMF2UlCbU4VfU9z74LmWko7QkolMAkL4-sUlVVnm62oz-0gihFp2hmCIa0MkybU1ysMYh2nzGsLml4L7UDnRr2Mm-solVfLmfRLRUsLm6FMzW2nzN8MmnFM47sLkb/v2veo4OeCtnZ6sv0qIbtpYysoz-Pg4L4LRvPMR7Jqd1nx&oid=2137586656&tid=7921&nid=3307141&e=.jpg",
    "aliases": "樓宇烈 楼宇烈先生 樓宇烈先生 Lou Yulie",
    "type": "名家",
    "label": "中国哲学与佛教文化",
    "route": "louyulie",
    "url": "https://news.pku.edu.cn/info/7921/3307141.htm",
    "region": "cn-mainland",
    "locales": [
      "zh-Hans",
      "zh-Hant"
    ]
  },
  {
    "id": "yin-shun",
    "name": "印顺老和尚",
    "aliases": "印顺导师 印顺法师 印順導師 印順法師 印順老和尚 張鹿芹 张鹿芹 盛正",
    "type": "法师",
    "label": "佛学著作与生平",
    "route": "yinshun",
    "url": "https://www.yinshun.org.tw/",
    "portrait": "https://www.buddhachat.online/masters/figures/yinshun/portrait-daa9cb6721dba867e28f22e2663b981e4c006d2c10ae5dec4a77e7ce365ff8dd.jpg",
    "region": "cn-taiwan",
    "locales": [
      "zh-Hans",
      "zh-Hant"
    ]
  },
  {
    "id": "cheng-yen",
    "name": "证严法师",
    "name_hant": "證嚴法師",
    "name_en": "Master Cheng Yen",
    "portrait": "https://media.buddhachat.cc/masters/portraits/cheng-yen.jpg",
    "aliases": "證嚴法師 Master Cheng Yen",
    "type": "法师",
    "label": "人间佛教与慈善",
    "route": "cheng-yen",
    "url": "https://global.tzuchi.org/",
    "region": "cn-taiwan",
    "locales": [
      "zh-Hans",
      "zh-Hant",
      "en"
    ],
    "years": "1937年生"
  },
  {
    "id": "da-an",
    "name": "大安法师",
    "name_hant": "大安法師",
    "name_en": "Master Da An",
    "portrait": "https://media.buddhachat.cc/masters/portraits/da-an.jpg",
    "aliases": "大安法師 Master Da An",
    "type": "法师",
    "label": "净土宗讲学",
    "route": "da-an",
    "url": "https://www.donglin.org/open/",
    "region": "cn-mainland",
    "locales": [
      "zh-Hans",
      "zh-Hant"
    ],
    "years": ""
  },
  {
    "id": "meng-can",
    "name": "梦参老和尚",
    "name_hant": "夢參老和尚",
    "name_en": "Master Meng Can",
    "portrait": "https://media.buddhachat.cc/masters/portraits/meng-can.jpg",
    "aliases": "夢參老和尚 Master Meng Can 夢參法師",
    "type": "法师",
    "label": "华严与地藏经讲记",
    "route": "meng-can",
    "url": "https://bya.org.hk/quarterly/PDF/176.pdf",
    "region": "cn-mainland",
    "locales": [
      "zh-Hans",
      "zh-Hant"
    ],
    "years": "1915–2017"
  },
  {
    "id": "hsuan-hua",
    "name": "宣化上人",
    "name_hant": "宣化上人",
    "name_en": "Master Hsuan Hua",
    "portrait": "https://media.buddhachat.cc/masters/portraits/hsuan-hua.jpg",
    "aliases": "Master Hsuan Hua Hsuan Hua",
    "type": "法师",
    "label": "大乘经典浅释",
    "route": "hsuan-hua",
    "url": "https://www.drba.org/zh/about/founder",
    "region": "cn-mainland",
    "locales": [
      "zh-Hans",
      "zh-Hant",
      "en"
    ],
    "years": "1918–1995"
  },
  {
    "id": "jing-jie",
    "name": "净界法师",
    "name_hant": "淨界法師",
    "name_en": "Master Jing Jie",
    "portrait": "https://media.buddhachat.cc/masters/portraits/jing-jie.jpg",
    "aliases": "淨界法師 Master Jing Jie 淨界和尚",
    "type": "法师",
    "label": "净土教观与唯识",
    "route": "jing-jie",
    "url": "https://www.masterchingche.org/zh-tw/content/11",
    "region": "cn-taiwan",
    "locales": [
      "zh-Hans",
      "zh-Hant"
    ],
    "years": ""
  },
  {
    "id": "hui-lu",
    "name": "慧律法师",
    "name_hant": "慧律法師",
    "name_en": "Master Hui Lu",
    "portrait": "https://media.buddhachat.cc/masters/portraits/hui-lu.jpg",
    "aliases": "慧律法師 Master Hui Lu",
    "type": "法师",
    "label": "般若禅修与经典讲记",
    "route": "hui-lu",
    "url": "https://www.buda.idv.tw/db.asp?PageNo_form=7&SortBy_form=downloads&keyword=&node=286",
    "region": "cn-taiwan",
    "locales": [
      "zh-Hans",
      "zh-Hant"
    ],
    "years": ""
  },
  {
    "id": "huang-nianzu",
    "name": "黄念祖居士",
    "name_hant": "黃念祖居士",
    "name_en": "Huang Nianzu",
    "portrait": "https://media.buddhachat.cc/masters/portraits/huang-nianzu.jpg",
    "aliases": "黃念祖居士 Huang Nianzu 黃念祖",
    "type": "名家",
    "label": "净土经论注解",
    "route": "huang-nianzu",
    "url": "https://www.masterhnz.com/0402.php",
    "region": "cn-mainland",
    "locales": [
      "zh-Hans",
      "zh-Hant"
    ],
    "years": "1913–1992"
  },
  {
    "id": "yuan-yin",
    "name": "元音老人",
    "name_hant": "元音老人",
    "name_en": "Elder Yuan Yin",
    "portrait": "https://media.buddhachat.cc/masters/portraits/yuan-yin.jpg",
    "aliases": "Elder Yuan Yin 李钟鼎",
    "type": "名家",
    "label": "禅密修证开示",
    "route": "yuan-yin",
    "url": "https://www.xinmizj.com/upload/202403/172035e4d10983a94c7880899f63c8a7.pdf",
    "region": "cn-mainland",
    "locales": [
      "zh-Hans",
      "zh-Hant"
    ],
    "years": "1905–2000"
  },
  {
    "id": "ding-hong",
    "name": "定弘法师",
    "name_hant": "定弘法師",
    "name_en": "Master Ding Hong",
    "portrait": "https://media.buddhachat.cc/masters/portraits/ding-hong.jpg",
    "aliases": "定弘法師 Master Ding Hong 钟茂森",
    "type": "法师",
    "label": "戒律与净土讲学",
    "route": "ding-hong",
    "url": "https://www.amtb.org.sg/amtb/images/amtb_newsletter/14-04.pdf",
    "region": "cn-mainland",
    "locales": [
      "zh-Hans",
      "zh-Hant"
    ],
    "years": ""
  },
  {
    "id": "ti-fo",
    "name": "体佛法师",
    "name_hant": "體佛法師",
    "name_en": "Master Ti Fo",
    "portrait": "https://media.buddhachat.cc/masters/portraits/ti-fo.jpg",
    "aliases": "體佛法師 Master Ti Fo 陈国恩",
    "type": "法师",
    "label": "禅修与佛典讲记",
    "route": "ti-fo",
    "url": "https://cyba.org.tw/upload/file/6e485-no.11.pdf",
    "region": "cn-taiwan",
    "locales": [
      "zh-Hans",
      "zh-Hant"
    ],
    "years": ""
  },
  {
    "id": "hai-tao",
    "name": "海涛法师",
    "name_hant": "海濤法師",
    "name_en": "Master Hai Tao",
    "portrait": "https://media.buddhachat.cc/masters/portraits/hai-tao.jpg",
    "aliases": "海濤法師 Master Hai Tao",
    "type": "法师",
    "label": "慈悲生命教育",
    "route": "hai-tao",
    "url": "https://www.buddhistelibrary.org/zh/albums/central/Dhamma_books/Buddhapath.pdf",
    "region": "cn-taiwan",
    "locales": [
      "zh-Hans",
      "zh-Hant"
    ],
    "years": ""
  },
  {
    "id": "ren-shan",
    "name": "仁山法师",
    "name_hant": "仁山法師",
    "name_en": "Master Ren Shan",
    "portrait": "https://media.buddhachat.cc/masters/portraits/ren-shan.jpg",
    "aliases": "仁山法師 Master Ren Shan",
    "type": "法师",
    "label": "净土与日常开示",
    "route": "ren-shan",
    "url": "https://www.haihuishanspain.es/wp-content/uploads/2023/07/03.%E6%B5%B7%E6%9C%83%E5%B1%B1%E5%AE%A3%E5%82%B3%E5%86%8A20230706.pdf",
    "region": "cn-mainland",
    "locales": [
      "zh-Hans",
      "zh-Hant"
    ],
    "years": ""
  },
  {
    "id": "hai-yun",
    "name": "海云继梦法师",
    "name_hant": "海雲繼夢法師",
    "name_en": "Master Hai Yun",
    "portrait": "https://media.buddhachat.cc/masters/portraits/hai-yun.jpg",
    "aliases": "海雲繼夢法師 Master Hai Yun 海雲繼夢",
    "type": "法师",
    "label": "华严经论导读",
    "route": "hai-yun",
    "url": "https://exw3.huayenworld.org/HuayenNews.aspx?NewsID=1019",
    "region": "cn-taiwan",
    "locales": [
      "zh-Hans",
      "zh-Hant"
    ],
    "years": ""
  },
  {
    "id": "sheng-kong",
    "name": "圣空法师",
    "name_hant": "聖空法師",
    "name_en": "Master Sheng Kong",
    "portrait": "https://media.buddhachat.cc/masters/portraits/sheng-kong.jpg",
    "aliases": "聖空法師 Master Sheng Kong",
    "type": "法师",
    "label": "楞严法门导读",
    "route": "sheng-kong",
    "url": "https://www.youtube.com/watch?v=Oj2UQuy9PJ8",
    "region": "cn-mainland",
    "locales": [
      "zh-Hans",
      "zh-Hant"
    ],
    "years": ""
  },
  {
    "id": "thich-nhat-hanh",
    "name": "一行禅师",
    "name_hant": "一行禪師",
    "name_en": "Thich Nhat Hanh",
    "portrait": "https://media.buddhachat.cc/masters/portraits/thich-nhat-hanh.jpg",
    "aliases": "一行禪師 Thich Nhat Hanh Thích Nhất Hạnh",
    "type": "法师",
    "label": "正念生活与入世佛教",
    "route": "thich-nhat-hanh",
    "url": "https://plumvillage.org/wp-content/uploads/2022/01/TNH-Extended-Biography-with-footnotes.pdf",
    "region": "vn",
    "locales": [
      "zh-Hans",
      "zh-Hant",
      "en"
    ],
    "years": "1926–2022"
  },
  {
    "id": "ajahn-chah",
    "name": "阿姜查",
    "name_hant": "阿姜查",
    "name_en": "Ajahn Chah",
    "portrait": "https://media.buddhachat.cc/masters/portraits/ajahn-chah.jpg",
    "aliases": "Ajahn Chah Ajahn Chah · ชา สุภทฺโท",
    "type": "法师",
    "label": "泰国森林派禅修",
    "route": "ajahn-chah",
    "url": "https://www.ajahnchah.org/book/",
    "region": "th",
    "locales": [
      "zh-Hans",
      "zh-Hant",
      "en"
    ],
    "years": "1918–1992"
  },
  {
    "id": "buddhadasa",
    "name": "佛使比丘",
    "name_hant": "佛使比丘",
    "name_en": "Buddhadasa Bhikkhu",
    "portrait": "https://media.buddhachat.cc/masters/portraits/buddhadasa.jpg",
    "aliases": "Buddhadasa Bhikkhu",
    "type": "法师",
    "label": "上座部佛法诠释",
    "route": "buddhadasa",
    "url": "https://main.bia.or.th/category-en/bibliographies/jsf/jet-engine%3ABibliographies/pagenum/15/",
    "region": "th",
    "locales": [
      "zh-Hans",
      "zh-Hant",
      "en"
    ],
    "years": "1906–1993"
  },
  {
    "id": "luangpor-teean",
    "name": "隆波田",
    "name_hant": "隆波田",
    "name_en": "Luangpor Teean",
    "portrait": "https://media.buddhachat.cc/masters/portraits/luangpor-teean.jpg",
    "aliases": "Luangpor Teean Luangpor Teean Jittasubho",
    "type": "法师",
    "label": "动中禅修指导",
    "route": "luangpor-teean",
    "url": "https://en.watsanamnai.org/",
    "region": "th",
    "locales": [
      "zh-Hans",
      "zh-Hant",
      "en"
    ],
    "years": "1911–1988"
  },
  {
    "id": "mahasi-sayadaw",
    "name": "马哈希尊者",
    "name_hant": "馬哈希尊者",
    "name_en": "Mahasi Sayadaw",
    "portrait": "https://media.buddhachat.cc/masters/portraits/mahasi-sayadaw.jpg",
    "aliases": "馬哈希尊者 Mahasi Sayadaw Mahāsi Sayādaw",
    "type": "法师",
    "label": "四念处内观禅修",
    "route": "mahasi-sayadaw",
    "url": "https://www.mahasi.org.mm/mahasi-sayardaw",
    "region": "mm",
    "locales": [
      "en"
    ],
    "years": "1904–1982"
  },
  {
    "id": "pa-auk-sayadaw",
    "name": "帕奥禅师",
    "name_hant": "帕奧禪師",
    "name_en": "Pa-Auk Sayadaw",
    "portrait": "https://media.buddhachat.cc/masters/portraits/pa-auk-sayadaw.jpg",
    "aliases": "帕奧禪師 Pa-Auk Sayadaw ဘဒ္ဒန္တ အာစိဏ္ဏ · Pa-Auk Tawya Sayadaw",
    "type": "法师",
    "label": "止观禅修次第",
    "route": "pa-auk-sayadaw",
    "url": "https://www.paaukforestmonastery.org/about-us",
    "region": "mm",
    "locales": [
      "zh-Hans",
      "zh-Hant",
      "en"
    ],
    "years": "1934年生"
  },
  {
    "id": "u-tejaniya",
    "name": "德加尼亚禅师",
    "name_hant": "德加尼亞禪師",
    "name_en": "Sayadaw U Tejaniya",
    "portrait": "https://media.buddhachat.cc/masters/portraits/u-tejaniya.jpg",
    "aliases": "德加尼亞禪師 Sayadaw U Tejaniya",
    "type": "法师",
    "label": "日常觉知内观",
    "route": "u-tejaniya",
    "url": "https://www.sayadawutejaniya.com/",
    "region": "mm",
    "locales": [
      "en"
    ],
    "years": "1962年生"
  },
  {
    "id": "sn-goenka",
    "name": "葛印卡",
    "name_hant": "葛印卡",
    "name_en": "S. N. Goenka",
    "portrait": "https://media.buddhachat.cc/masters/portraits/sn-goenka.jpg",
    "aliases": "S. N. Goenka",
    "type": "名家",
    "label": "内观禅修推广",
    "route": "sn-goenka",
    "url": "https://www.vridhamma.org/About-VRI",
    "region": "in",
    "locales": [
      "zh-Hans",
      "zh-Hant",
      "en"
    ],
    "years": "1924–2013"
  },
  {
    "id": "bhikkhu-bodhi",
    "name": "菩提比丘",
    "name_hant": "菩提比丘",
    "name_en": "Bhikkhu Bodhi",
    "portrait": "https://media.buddhachat.cc/masters/portraits/bhikkhu-bodhi.jpg",
    "aliases": "Bhikkhu Bodhi",
    "type": "法师",
    "label": "巴利圣典译注",
    "route": "bhikkhu-bodhi",
    "url": "https://wisdomexperience.org/author/bhikkhu-bodhi/",
    "region": "us",
    "locales": [
      "zh-Hans",
      "zh-Hant",
      "en"
    ],
    "years": "1944年生"
  },
  {
    "id": "ajahn-brahm",
    "name": "阿姜布拉姆",
    "name_hant": "阿姜布拉姆",
    "name_en": "Ajahn Brahm",
    "portrait": "https://media.buddhachat.cc/masters/portraits/ajahn-brahm.jpg",
    "aliases": "Ajahn Brahm Ajahn Brahmavaṃso Mahāthera",
    "type": "法师",
    "label": "森林禅修与现代开示",
    "route": "ajahn-brahm",
    "url": "https://bswa.org/teachers/ajahn-brahm/ajahn-brahm-bio/",
    "region": "au",
    "locales": [
      "en"
    ],
    "years": "1951年生"
  },
  {
    "id": "ajahn-sumedho",
    "name": "阿姜苏美多",
    "name_hant": "阿姜蘇美多",
    "name_en": "Ajahn Sumedho",
    "portrait": "https://media.buddhachat.cc/masters/portraits/ajahn-sumedho.jpg",
    "aliases": "阿姜蘇美多 Ajahn Sumedho",
    "type": "法师",
    "label": "西方森林僧团传承",
    "route": "ajahn-sumedho",
    "url": "https://amaravati.org/dhamma-books/",
    "region": "gb",
    "locales": [
      "en"
    ],
    "years": "1934年生"
  },
  {
    "id": "k-sri-dhammananda",
    "name": "达摩难陀长老",
    "name_hant": "達摩難陀長老",
    "name_en": "K. Sri Dhammananda",
    "portrait": "https://media.buddhachat.cc/masters/portraits/k-sri-dhammananda.jpg",
    "aliases": "達摩難陀長老 K. Sri Dhammananda",
    "type": "法师",
    "label": "佛学通识与护法",
    "route": "k-sri-dhammananda",
    "url": "https://bmsm.org.my/about-old/the-torchbearer-of-the-dhamma/",
    "region": "my",
    "locales": [
      "en"
    ],
    "years": "1919–2006"
  },
  {
    "id": "walpola-rahula",
    "name": "化普乐罗睺罗",
    "name_hant": "化普樂羅睺羅",
    "name_en": "Walpola Rahula",
    "portrait": "https://media.buddhachat.cc/masters/portraits/walpola-rahula.jpg",
    "aliases": "化普樂羅睺羅 Walpola Rahula වල්පොල රාහුල · Walpola Rahula",
    "type": "法师",
    "label": "佛陀的启示与佛学",
    "route": "walpola-rahula",
    "url": "https://www.walpolarahula.institute/rahula-thero/",
    "region": "lk",
    "locales": [
      "en"
    ],
    "years": "1907–1997"
  },
  {
    "id": "shunryu-suzuki",
    "name": "铃木俊隆",
    "name_hant": "鈴木俊隆",
    "name_en": "Shunryu Suzuki",
    "portrait": "https://media.buddhachat.cc/masters/portraits/shunryu-suzuki.jpg",
    "aliases": "鈴木俊隆 Shunryu Suzuki",
    "type": "法师",
    "label": "禅者的初心",
    "route": "shunryu-suzuki",
    "url": "https://www.sfzc.org/offerings/establishing-practice/books-shunryu-suzuki-roshi/",
    "region": "jp",
    "locales": [
      "en"
    ],
    "years": "1904–1971"
  },
  {
    "id": "shunmyo-masuno",
    "name": "枡野俊明",
    "name_hant": "枡野俊明",
    "name_en": "Shunmyo Masuno",
    "portrait": "https://media.buddhachat.cc/masters/portraits/shunmyo-masuno.jpg",
    "aliases": "Shunmyo Masuno 枡野俊明 · Shunmyō Masuno",
    "type": "法师",
    "label": "禅意生活与庭园美学",
    "route": "shunmyo-masuno",
    "url": "https://www.penguinrandomhouse.com/authors/2191564/shunmyo-masuno/",
    "region": "jp",
    "locales": [
      "en"
    ],
    "years": "1953年生"
  },
  {
    "id": "seung-sahn",
    "name": "崇山行愿",
    "name_hant": "崇山行願",
    "name_en": "Master Seung Sahn",
    "portrait": "https://media.buddhachat.cc/masters/portraits/seung-sahn.jpg",
    "aliases": "崇山行願 Master Seung Sahn Zen Master Seung Sahn",
    "type": "法师",
    "label": "韩国禅宗与国际弘法",
    "route": "seung-sahn",
    "url": "https://kwanumzen.org/publications/",
    "region": "kr",
    "locales": [
      "en"
    ],
    "years": "1927–2004"
  },
  {
    "id": "beopjeong",
    "name": "法顶禅师",
    "name_hant": "法頂禪師",
    "name_en": "Venerable Beopjeong",
    "portrait": "https://media.buddhachat.cc/masters/portraits/beopjeong.jpg",
    "aliases": "法頂禪師 Venerable Beopjeong 법정 · Beopjeong",
    "type": "法师",
    "label": "无所有禅意散文",
    "route": "beopjeong",
    "url": "https://clean94.or.kr/",
    "region": "kr",
    "locales": [
      "en"
    ],
    "years": "1932–2010"
  },
  {
    "id": "daisaku-ikeda",
    "name": "池田大作",
    "name_hant": "池田大作",
    "name_en": "Daisaku Ikeda",
    "portrait": "https://media.buddhachat.cc/masters/portraits/daisaku-ikeda.jpg",
    "aliases": "Daisaku Ikeda",
    "type": "名家",
    "label": "和平倡议与文明对话",
    "route": "daisaku-ikeda",
    "url": "https://www.daisakuikeda.org/sub/books/books-by-category/",
    "region": "jp",
    "locales": [
      "en"
    ],
    "years": "1928–2023"
  },
  {
    "id": "ajahn-jayasaro",
    "name": "阿姜袈亚裟柔",
    "name_hant": "阿姜袈亞裟柔",
    "name_en": "Ajahn Jayasaro",
    "portrait": "https://media.buddhachat.cc/masters/portraits/ajahn-jayasaro.jpg",
    "aliases": "阿姜袈亞裟柔 Ajahn Jayasaro Ajahn Jayasāro",
    "type": "法师",
    "label": "森林禅修与佛法教育",
    "route": "ajahn-jayasaro",
    "url": "https://jayasaro.panyaprateep.org/public/en/about-us",
    "region": "th",
    "locales": [
      "en"
    ],
    "years": "1958年生"
  },
  {
    "id": "thanissaro-bhikkhu",
    "name": "坦尼沙罗尊者",
    "name_hant": "坦尼沙羅尊者",
    "name_en": "Thanissaro Bhikkhu",
    "portrait": "https://media.buddhachat.cc/masters/portraits/thanissaro-bhikkhu.jpg",
    "aliases": "坦尼沙羅尊者 Thanissaro Bhikkhu Ṭhānissaro Bhikkhu",
    "type": "法师",
    "label": "巴利经典译述与禅修",
    "route": "thanissaro-bhikkhu",
    "url": "https://www.dhammatalks.org/books/",
    "region": "us",
    "locales": [
      "en"
    ],
    "years": "1949年生"
  },
  {
    "id": "bhikkhu-sujato",
    "name": "苏迦多尊者",
    "name_hant": "蘇迦多尊者",
    "name_en": "Bhikkhu Sujato",
    "portrait": "https://media.buddhachat.cc/masters/portraits/bhikkhu-sujato.jpg",
    "aliases": "蘇迦多尊者 Bhikkhu Sujato",
    "type": "法师",
    "label": "早期佛教经典译注",
    "route": "bhikkhu-sujato",
    "url": "https://www.audiodharma.org/speakers/359",
    "region": "au",
    "locales": [
      "en"
    ],
    "years": "1966年生"
  },
  {
    "id": "webu-sayadaw",
    "name": "韦布尊者",
    "name_hant": "韋布尊者",
    "name_en": "Webu Sayadaw",
    "portrait": "https://media.buddhachat.cc/masters/portraits/webu-sayadaw.jpg",
    "aliases": "韋布尊者 Webu Sayadaw",
    "type": "法师",
    "label": "入出息念禅修",
    "route": "webu-sayadaw",
    "url": "https://www.bps.lk/olib/bp/bp514s_Webu_Way-To-Ultimate-Calm.pdf",
    "region": "mm",
    "locales": [
      "en"
    ],
    "years": "1896–1977"
  },
  {
    "id": "u-pandita",
    "name": "班迪达尊者",
    "name_hant": "班迪達尊者",
    "name_en": "Sayadaw U Pandita",
    "portrait": "https://media.buddhachat.cc/masters/portraits/u-pandita.jpg",
    "aliases": "班迪達尊者 Sayadaw U Pandita Sayadaw U Paṇḍitābhivaṃsa",
    "type": "法师",
    "label": "此生解脱与内观",
    "route": "u-pandita",
    "url": "https://www.nalanda.org.my/passing-of-sayadaw-u-pandita/",
    "region": "mm",
    "locales": [
      "en"
    ],
    "years": "1921–2016"
  },
  {
    "id": "u-ba-khin",
    "name": "乌巴庆",
    "name_hant": "烏巴慶",
    "name_en": "Sayagyi U Ba Khin",
    "portrait": "https://media.buddhachat.cc/masters/portraits/u-ba-khin.jpg",
    "aliases": "烏巴慶 Sayagyi U Ba Khin",
    "type": "名家",
    "label": "缅甸内观禅修传承",
    "route": "u-ba-khin",
    "url": "https://www.imcnsw.com/buddhist-meditation-publications",
    "region": "mm",
    "locales": [
      "zh-Hans",
      "zh-Hant",
      "en"
    ],
    "years": "1899–1971"
  },
  {
    "id": "ajaan-lee",
    "name": "阿姜李",
    "name_hant": "阿姜李",
    "name_en": "Ajaan Lee",
    "portrait": "https://media.buddhachat.cc/masters/portraits/ajaan-lee.jpg",
    "aliases": "Ajaan Lee Ajaan Lee Dhammadharo",
    "type": "法师",
    "label": "念住呼吸禅修",
    "route": "ajaan-lee",
    "url": "https://www.dhammatalks.org/books/",
    "region": "th",
    "locales": [
      "en"
    ],
    "years": "1907–1961"
  },
  {
    "id": "ananda-maitreya",
    "name": "阿难陀·弥勒长老",
    "name_hant": "阿難陀·彌勒長老",
    "name_en": "Balangoda Ananda Maitreya",
    "portrait": "https://media.buddhachat.cc/masters/portraits/ananda-maitreya.jpg",
    "aliases": "阿難陀·彌勒長老 Balangoda Ananda Maitreya Balangoda Ānanda Maitreya",
    "type": "法师",
    "label": "上座部佛学教育",
    "route": "ananda-maitreya",
    "url": "https://quangduc.com/a71517/125th-anniversary-of-birth-of-venerable-dr-balangoda-ananda-maitreya-mahanayaka-thera-aggamaha-pandita-abhidhaja-maharatthaguru-",
    "region": "lk",
    "locales": [
      "en"
    ],
    "years": "1896–1998"
  },
  {
    "id": "ayya-khema",
    "name": "阿姜·凯玛",
    "name_hant": "阿姜·凱瑪",
    "name_en": "Ayya Khema",
    "portrait": "https://media.buddhachat.cc/masters/portraits/ayya-khema.jpg",
    "aliases": "阿姜·凱瑪 Ayya Khema",
    "type": "法师",
    "label": "止观禅修与佛法讲记",
    "route": "ayya-khema",
    "url": "https://wisdomexperience.org/product/being-nobody-going-nowhere/",
    "region": "de",
    "locales": [
      "en"
    ],
    "years": "1923–1997"
  },
  {
    "id": "bhante-gunaratana",
    "name": "葛纳那难陀",
    "name_hant": "葛納那難陀",
    "name_en": "Bhante Gunaratana",
    "portrait": "https://media.buddhachat.cc/masters/portraits/bhante-gunaratana.jpg",
    "aliases": "葛納那難陀 Bhante Gunaratana Henepola Gunaratana",
    "type": "法师",
    "label": "观呼吸正念指导",
    "route": "bhante-gunaratana",
    "url": "https://bhavanasociety.org/resources/our-books/",
    "region": "lk",
    "locales": [
      "en"
    ],
    "years": "1927年生"
  },
  {
    "id": "bhikkhu-analayo",
    "name": "无著比丘",
    "name_hant": "無著比丘",
    "name_en": "Bhikkhu Analayo",
    "portrait": "https://media.buddhachat.cc/masters/portraits/bhikkhu-analayo.jpg",
    "aliases": "無著比丘 Bhikkhu Analayo Bhikkhu Anālayo",
    "type": "法师",
    "label": "四念处与早期佛教研究",
    "route": "bhikkhu-analayo",
    "url": "https://www.buddhismuskunde.uni-hamburg.de/en/personen/analayo.html",
    "region": "de",
    "locales": [
      "zh-Hans",
      "zh-Hant",
      "en"
    ],
    "years": "1962年生"
  },
  {
    "id": "taizan-maezumi",
    "name": "前角博雄",
    "name_hant": "前角博雄",
    "name_en": "Taizan Maezumi",
    "portrait": "https://media.buddhachat.cc/masters/portraits/taizan-maezumi.jpg",
    "aliases": "Taizan Maezumi Hakuyu Taizan Maezumi",
    "type": "法师",
    "label": "曹洞宗北美弘法",
    "route": "taizan-maezumi",
    "url": "https://whiteplum.org/founder/",
    "region": "jp",
    "locales": [
      "en"
    ],
    "years": "1931–1995"
  },
  {
    "id": "jack-kornfield",
    "name": "杰克·康菲尔德",
    "name_hant": "傑克·康菲爾德",
    "name_en": "Jack Kornfield",
    "portrait": "https://media.buddhachat.cc/masters/portraits/jack-kornfield.jpg",
    "aliases": "傑克·康菲爾德 Jack Kornfield",
    "type": "名家",
    "label": "内观禅修与现代心理学",
    "route": "jack-kornfield",
    "url": "https://www.penguinrandomhouse.com/authors/16160/jack-kornfield/",
    "region": "us",
    "locales": [
      "en"
    ],
    "years": "1945年生"
  },
  {
    "id": "joseph-goldstein",
    "name": "约瑟夫·戈德斯坦",
    "name_hant": "約瑟夫·戈德斯坦",
    "name_en": "Joseph Goldstein",
    "portrait": "https://media.buddhachat.cc/masters/portraits/joseph-goldstein.jpg",
    "aliases": "約瑟夫·戈德斯坦 Joseph Goldstein",
    "type": "名家",
    "label": "正念内观禅修教学",
    "route": "joseph-goldstein",
    "url": "https://www.dharma.org/teacher/joseph-goldstein/",
    "region": "us",
    "locales": [
      "en"
    ],
    "years": "1944年生"
  },
  {
    "id": "sharon-salzberg",
    "name": "莎伦·萨尔茨堡",
    "name_hant": "莎倫·薩爾茨堡",
    "name_en": "Sharon Salzberg",
    "portrait": "https://media.buddhachat.cc/masters/portraits/sharon-salzberg.jpg",
    "aliases": "莎倫·薩爾茨堡 Sharon Salzberg",
    "type": "名家",
    "label": "慈心禅修与正念",
    "route": "sharon-salzberg",
    "url": "https://www.sharonsalzberg.com/books",
    "region": "us",
    "locales": [
      "en"
    ],
    "years": "1952年生"
  },
  {
    "id": "hajime-nakamura",
    "name": "中村元",
    "name_hant": "中村元",
    "name_en": "Hajime Nakamura",
    "portrait": "https://media.buddhachat.cc/masters/portraits/hajime-nakamura.jpg",
    "aliases": "Hajime Nakamura 中村元 · Hajime Nakamura",
    "type": "名家",
    "label": "印度哲学与佛教思想史",
    "route": "hajime-nakamura",
    "url": "https://www.npf.or.jp/pdf/grant/1998/biography_e.pdf",
    "region": "jp",
    "locales": [
      "en"
    ],
    "years": "1912–1999"
  },
  {
    "id": "seongcheol",
    "name": "性彻禅师",
    "name_hant": "性徹禪師",
    "name_en": "Master Seongcheol",
    "portrait": "https://media.buddhachat.cc/masters/portraits/seongcheol.jpg",
    "aliases": "性徹禪師 Master Seongcheol 성철 · Seongcheol",
    "type": "法师",
    "label": "曹溪宗顿悟禅风",
    "route": "seongcheol",
    "url": "https://www.kci.go.kr/kciportal/ci/sereArticleSearch/ciSereArtiView.kci?sereArticleSearchBean.artiId=ART002303111",
    "region": "kr",
    "locales": [
      "en"
    ],
    "years": "1912–1993"
  },
  {
    "id": "br-ambedkar",
    "name": "安贝德卡",
    "name_hant": "安貝德卡",
    "name_en": "B. R. Ambedkar",
    "portrait": "https://media.buddhachat.cc/masters/portraits/br-ambedkar.jpg",
    "aliases": "安貝德卡 B. R. Ambedkar Bhimrao Ramji Ambedkar",
    "type": "名家",
    "label": "佛陀及其教法",
    "route": "br-ambedkar",
    "url": "https://www.mea.gov.in/Images/CPV/Volume11.pdf",
    "region": "in",
    "locales": [
      "en"
    ],
    "years": "1891–1956"
  },
  {
    "id": "maha-ghosananda",
    "name": "玛哈·戈沙难陀",
    "name_hant": "瑪哈·戈沙難陀",
    "name_en": "Maha Ghosananda",
    "portrait": "https://media.buddhachat.cc/masters/portraits/maha-ghosananda.jpg",
    "aliases": "瑪哈·戈沙難陀 Maha Ghosananda Preah Maha Ghosananda",
    "type": "法师",
    "label": "和平步禅与慈悲",
    "route": "maha-ghosananda",
    "url": "https://www.buddhanet.net/masters/maha-gosanada/",
    "region": "kh",
    "locales": [
      "en"
    ],
    "years": "1929–2007"
  },
  {
    "id": "dzongsar-khyentse",
    "name": "宗萨蒋扬钦哲仁波切",
    "name_hant": "宗薩蔣揚欽哲仁波切",
    "name_en": "Dzongsar Khyentse Rinpoche",
    "portrait": "https://media.buddhachat.cc/masters/portraits/dzongsar-khyentse.jpg",
    "aliases": "宗薩蔣揚欽哲仁波切 Dzongsar Khyentse Rinpoche Dzongsar Jamyang Khyentse Rinpoche",
    "type": "法师",
    "label": "佛教四法印与现代阐释",
    "route": "dzongsar-khyentse",
    "url": "https://khyentsefoundation.org/who-we-are/dzongsar-jamyang-khyentse-rinpoche/books-movies/",
    "region": "bt",
    "locales": [
      "zh-Hans",
      "zh-Hant",
      "en"
    ],
    "years": "1961年生"
  },
  {
    "id": "ajahn-amaro",
    "name": "阿姜阿玛罗",
    "name_hant": "阿姜阿瑪羅",
    "name_en": "Ajahn Amaro",
    "portrait": "https://media.buddhachat.cc/masters/portraits/ajahn-amaro.jpg",
    "aliases": "阿姜阿瑪羅 Ajahn Amaro",
    "type": "法师",
    "label": "森林派禅修与慈悲观",
    "route": "ajahn-amaro",
    "url": "https://amaravati.org/biographies/ajahn-amaro/",
    "region": "gb",
    "locales": [
      "zh-Hans",
      "zh-Hant",
      "en"
    ],
    "years": "1956年生"
  },
  {
    "id": "ajahn-pasanno",
    "name": "阿姜帕萨诺",
    "name_hant": "阿姜帕薩諾",
    "name_en": "Ajahn Pasanno",
    "portrait": "https://media.buddhachat.cc/masters/portraits/ajahn-pasanno.jpg",
    "aliases": "阿姜帕薩諾 Ajahn Pasanno",
    "type": "法师",
    "label": "无畏山寺禅修开示",
    "route": "ajahn-pasanno",
    "url": "https://www.abhayagiri.org/community",
    "region": "us",
    "locales": [
      "en"
    ],
    "years": "1949年生"
  },
  {
    "id": "ajahn-sucitto",
    "name": "阿姜苏吉多",
    "name_hant": "阿姜蘇吉多",
    "name_en": "Ajahn Sucitto",
    "portrait": "https://media.buddhachat.cc/masters/portraits/ajahn-sucitto.jpg",
    "aliases": "阿姜蘇吉多 Ajahn Sucitto",
    "type": "法师",
    "label": "禅修实践与佛法文集",
    "route": "ajahn-sucitto",
    "url": "https://ajahnsucitto.org/books/booklets/",
    "region": "gb",
    "locales": [
      "en"
    ],
    "years": "1949年生"
  }
];

// Temporary public discovery visibility; canonical content and personal records remain intact.
export const visiblePeople = people.filter(person => !person.hidden);
