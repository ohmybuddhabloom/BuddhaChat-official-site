import './SharePage.css'

const COPY = {
  zh: { title: '找不到页面', body: '这个网址不存在，或者页面已经移走了。', home: '回到首页', download: '下载 BuddhaChat' },
  zhHant: { title: '找不到頁面', body: '這個網址不存在，或者頁面已經移走了。', home: '回到首頁', download: '下載 BuddhaChat' },
  en: { title: 'Page not found', body: 'This address does not exist, or the page has moved.', home: 'Back to home', download: 'Download BuddhaChat' },
}

function pickLocale(language) {
  const value = (language || '').toLowerCase()
  if (/^zh-(tw|hk|mo|hant)/.test(value)) return 'zhHant'
  return value.startsWith('zh') ? 'zh' : 'en'
}

export default function NotFoundPage({ language = globalThis.navigator?.language }) {
  const locale = pickLocale(language)
  const copy = COPY[locale]
  const inApp = typeof globalThis.ReactNativeWebView?.postMessage === 'function'

  return (
    <main className="share-page" data-testid="not-found-page">
      {/* The "Open in App" pill would hand this missing address to the App. */}
      <style>{'[data-open-in-app]{display:none!important}'}</style>
      <section className="share-sheet share-sheet--plain">
        <h1>{copy.title}</h1>
        <p className="share-summary">{copy.body}</p>
        <div className="share-actions" style={{ padding: 0 }}>
          <a className="share-cta" href="/">{copy.home}</a>
          {inApp ? null : <a className="share-open" href={locale === 'en' ? '/download/en' : '/download'}>{copy.download}</a>}
        </div>
      </section>
    </main>
  )
}
