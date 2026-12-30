// Adds the visit and store-button counter to every prerendered search landing page in dist/.
import { copyFile, mkdir, readFile, readdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

export const LANDING_SECTIONS = ['dharma', 'apps', 'guides']
export const LANDING_TAG =
  '<script type="module">import { startLandingAnalytics } from "/landing/landingAnalytics.js"; startLandingAnalytics()</script>'

export function addLandingAnalytics(html) {
  if (html.includes(LANDING_TAG)) return html
  const end = html.lastIndexOf('</body>')
  if (end < 0) throw new Error('landing page has no </body>')
  return `${html.slice(0, end)}${LANDING_TAG}\n${html.slice(end)}`
}

export async function buildLandingAnalytics(root = process.cwd()) {
  const dist = path.join(root, 'dist')
  await mkdir(path.join(dist, 'landing'), { recursive: true })
  for (const file of ['analytics.js', 'landingAnalytics.js']) {
    await copyFile(path.join(root, 'src/lib', file), path.join(dist, 'landing', file))
  }

  let count = 0
  for (const section of LANDING_SECTIONS) {
    const files = (await readdir(path.join(dist, section), { recursive: true })).filter((name) => name.endsWith('.html'))
    if (!files.length) throw new Error(`no landing pages in ${section}`)
    for (const name of files) {
      const file = path.join(dist, section, name)
      await writeFile(file, addLandingAnalytics(await readFile(file, 'utf8')))
      count++
    }
  }
  return count
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  console.log(`Added the store-button counter to ${await buildLandingAnalytics()} landing pages`)
}
