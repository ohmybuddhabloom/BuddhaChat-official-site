const mainlandBase = 'https://dl.buddhachat.online/r2'
const overseasBase = 'https://media.buddhachat.cc'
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
  const base = !country || country === 'CN' ? mainlandBase : overseasBase
  res.setHeader('Cache-Control', 'no-store, max-age=0')
  return res.redirect(302, `${base}/${key}`)
}
