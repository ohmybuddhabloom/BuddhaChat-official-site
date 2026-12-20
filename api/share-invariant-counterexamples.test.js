import { describe, expect, it } from 'vitest'

import { readOgTitle } from './_lib/shareContent.js'
import { appShareMessage } from '../src/lib/sharePage.js'

// 1.4.5 任务8 隐含不变量的反例（2026-12-21）。it.fails 表示“这条性质目前不成立”：现在通过，
// 修好之后会变红，届时把 it.fails 改回 it。证明部分见 App 仓库 scripts/formal/share145_invariants.py。
const loneSurrogate = /[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/

describe('分享页隐含不变量：已知反例', () => {
  it.fails('交给 App 的分享文字由完整字符组成（标题第 200 个单元落在表情中间时会被切成半个）', () => {
    const title = `${'问'.repeat(199)}🙏`
    const url = 'https://www.buddhachat.online/s/qa/23'
    const { payload } = JSON.parse(appShareMessage(title, url))
    expect(loneSurrogate.test(payload.text)).toBe(false)
  })

  it.fails('og:title 读出的是浏览器显示的文字（转义的尖括号文字在解码后又被当成标签删掉）', () => {
    const html = '<head><meta property="og:title" content="念佛 &lt;第一讲&gt; 开示"></head>'
    expect(readOgTitle(html)).toBe('念佛 <第一讲> 开示')
  })
})
