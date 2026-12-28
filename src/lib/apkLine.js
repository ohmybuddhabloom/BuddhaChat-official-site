// Which server the visitor's own phone gets the APK from fastest.
//
// No server-side rule gets this right: on the same evening a Chengdu home line took the package
// from R2 at megabytes a second and from the Hong Kong node at a few dozen KB, while a Guangzhou
// data centre measured the exact opposite. So the phone tries every line at once and the first one
// to deliver PROBE_BYTES wins.
export const APK_LINES = ['direct', 'hk', 'tokyo']

const PROBE_BYTES = 512 * 1024
const PROBE_DEADLINE_MS = 5000

// Not the stable latest.apk link: the Tokyo entry that serves mainland visitors rewrites that link's
// redirect from R2 to the Tokyo node, so "direct" and "tokyo" became the same line and, while Tokyo
// forwards to Hong Kong, only Hong Kong was left to choose.
export function apkLineUrl(apkUrl, line) {
  return line ? `/api/android-apk?line=${line}` : apkUrl
}

/**
 * What the visitor can pick from, best first; null is the stable link. There are always at least two:
 * a line that won the test can still stall, and a line the browser may not measure can still download.
 */
export function apkChoices(ranked) {
  return ranked.length ? [...ranked, null] : [null, ...APK_LINES]
}

/**
 * Lines ordered fastest first, or [] when no line delivered anything. Lines that failed outright are
 * left out (Tokyo does while it forwards to Hong Kong: that redirect has no CORS headers); lines
 * that were merely slower stay, so the visitor can still switch to them.
 * No Range header: it would need a preflight, which the nodes refuse. The download is cut short.
 */
export async function rankApkLines({
  fetchImpl = globalThis.fetch,
  deadlineMs = PROBE_DEADLINE_MS,
} = {}) {
  const controller = new AbortController()
  const received = Object.fromEntries(APK_LINES.map((line) => [line, 0]))
  const failed = new Set()

  const probe = async (line) => {
    const response = await fetchImpl(apkLineUrl(null, line), {
      cache: 'no-store',
      credentials: 'omit',
      signal: controller.signal,
    })
    if (!response.ok || !response.body) throw new Error('APK line is unavailable.')
    const reader = response.body.getReader()
    while (received[line] < PROBE_BYTES) {
      const { done, value } = await reader.read()
      if (done) break
      received[line] += value.byteLength
    }
    // An empty or cut-off answer is no download: it must not end the race for the lines still going.
    if (received[line] < PROBE_BYTES) throw new Error('APK line stopped early.')
  }

  let timer
  const deadline = new Promise((resolve) => { timer = setTimeout(resolve, deadlineMs) })
  await Promise.race([deadline, Promise.any(APK_LINES.map((line) => (
    probe(line).catch((error) => {
      failed.add(line)
      throw error
    })
  ))).catch(() => {})])
  clearTimeout(timer)
  // Sort before aborting, so late chunks cannot change the order.
  const order = APK_LINES.filter((line) => !failed.has(line))
    .sort((a, b) => received[b] - received[a])
  controller.abort()
  return received[order[0]] > 0 ? order : []
}
