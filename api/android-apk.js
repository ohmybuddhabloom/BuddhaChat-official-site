const mainlandBase = 'https://dl.buddhachat.online/r2'
const overseasBase = 'https://media.buddhachat.cc'
// The download page measures these from the visitor's phone (src/lib/apkLine.js) and asks for one.
const lineBases = {
  direct: overseasBase,
  hk: 'https://dlhk.buddhachat.online/r2',
  tokyo: mainlandBase,
}
const releasePath = /^\/(?:cos\/(?:tokyo|staging)\/|r2\/)?((?:staging\/)?apk\/releases\/BuddhaChat-[A-Za-z0-9._-]+\.apk)$/

export default function handler(req, res) {
  const apkUrl = process.env.ANDROID_APK_URL?.trim()
  if (!apkUrl) return res.status(503).json({ error: 'Android APK is not configured.' })
  let key
  try {
    const parsed = new URL(apkUrl)
    if (parsed.protocol === 'https:') {
      key = releasePath.exec(parsed.pathname)?.[1]
      const legacyStaging = parsed.hostname === 'apk-staging.buddhachat.online' || parsed.pathname.startsWith('/cos/staging/')
      if (legacyStaging && key?.startsWith('apk/')) key = `staging/${key}`
    }
  } catch {
    // Invalid deployment configuration.
  }
  if (!key) return res.status(503).json({ error: 'Android APK URL is invalid.' })

  const header = req.headers?.['x-vercel-ip-country']
  const country = typeof header === 'string' ? header.trim().toUpperCase() : ''
  const line = req.query?.line
  const base = (typeof line === 'string' && Object.hasOwn(lineBases, line) && lineBases[line])
    || (!country || country === 'CN' ? mainlandBase : overseasBase)
  res.setHeader('Cache-Control', 'no-store, max-age=0')
  // The Tokyo node forwards packages to Hong Kong while Guangzhou measures it slow. A phone that just
  // measured Tokyo itself says so, and the node may then serve it directly.
  return res.redirect(302, `${base}/${key}${line === 'tokyo' ? '?line=tokyo' : ''}`)
}
