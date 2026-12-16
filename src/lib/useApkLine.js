import { useRef, useState } from 'react'

import { trackCtaClick } from './analytics.js'
import { APK_LINES, apkLineUrl, rankApkLines } from './apkLine.js'

function begin(apkUrl, line) {
  trackCtaClick(`app_download_apk_line_${line ?? 'default'}`, 'app')
  window.location.assign(apkLineUrl(apkUrl, line))
}

/**
 * Picks the line for one visit. `start` is called when a download dialog opens, so people who only
 * read the page download nothing extra. Tapping download while the test is still running waits for
 * it (a few seconds at most) instead of starting on a line that may take an hour.
 */
export function useApkLine(apkUrl) {
  const [status, setStatus] = useState('idle')
  const [order, setOrder] = useState([])
  const [index, setIndex] = useState(0)
  const [waiting, setWaiting] = useState(false)
  const waitingRef = useRef(false)

  const line = order[index] ?? null

  return {
    url: apkLineUrl(apkUrl, line),
    waiting,
    canSwitch: status === 'ready' && order.length > 1,
    start() {
      if (status !== 'idle') return
      setStatus('testing')
      void rankApkLines(apkUrl).catch(() => []).then((ranked) => {
        // With nothing measured the stable link decides; the other lines stay one tap away.
        const next = ranked.length ? ranked : [null, ...APK_LINES]
        setOrder(next)
        setStatus('ready')
        setWaiting(false)
        if (waitingRef.current) begin(apkUrl, next[0])
        waitingRef.current = false
      })
    },
    onDownload(event) {
      event.preventDefault()
      if (waitingRef.current) return
      trackCtaClick('app_download_apk_confirmed', 'app')
      if (status === 'testing') {
        waitingRef.current = true
        setWaiting(true)
      } else {
        begin(apkUrl, line)
      }
    },
    switchLine() {
      const next = (index + 1) % order.length
      setIndex(next)
      begin(apkUrl, order[next])
    },
  }
}
