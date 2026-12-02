import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { afterEach, beforeEach, expect, it } from 'vitest'

let directory
let apk
let release
let stable
let mirror
const releaseName = 'BuddhaChat-1.4.5-109.apk'

function executable(file, program) {
  writeFileSync(file, '#!/usr/bin/env node\n' + program, { mode: 0o700 })
}

beforeEach(() => {
  directory = mkdtempSync(join(tmpdir(), 'buddha-apk-retry-'))
  apk = join(directory, 'verified.apk')
  release = join(directory, 'release')
  stable = join(directory, 'stable')
  mirror = join(directory, 'ruichi')
  writeFileSync(apk, 'verified APK contents')
  writeFileSync(join(directory, 'fixture.pem'), '')
  const tools = join(directory, 'build-tools', '36.0.0')
  mkdirSync(tools, { recursive: true })
  executable(join(tools, 'aapt'), `console.log("package: name='com.chriskevin.buddhachat' versionCode='109' versionName='1.4.5'")`)
  executable(join(tools, 'apksigner'), `console.log('Signer #1 certificate SHA-1 digest: ccb2d8b5ac9961499ade9b4f3013cb718cd7dd0e')`)
  executable(join(directory, 'aws'), `
const { copyFileSync, existsSync, unlinkSync } = require('node:fs')
const { join } = require('node:path')
const [, , , command, ...args] = process.argv
const key = args[args.indexOf('--key') + 1]
const release = join(process.env.TEST_DIRECTORY, 'release')
const stable = join(process.env.TEST_DIRECTORY, 'stable')
const failOnce = join(process.env.TEST_DIRECTORY, 'fail-once')
if (command === 'get-object') {
  if (existsSync(join(process.env.TEST_DIRECTORY, 'unreadable'))) process.exit(4)
  copyFileSync(release, args.at(-1))
} else if (command === 'put-object' && key.startsWith('apk/releases/')) {
  if (args[args.indexOf('--if-none-match') + 1] !== '*') process.exit(5)
  if (existsSync(release)) {
    console.error('An error occurred (PreconditionFailed) when calling the PutObject operation: object already present')
    process.exit(254)
  }
  copyFileSync(args[args.indexOf('--body') + 1], release)
} else if (command === 'put-object' && key === 'apk/BuddhaChat-latest.apk') {
  if (existsSync(failOnce)) {
    unlinkSync(failOnce)
    process.exit(10)
  }
  copyFileSync(args[args.indexOf('--body') + 1], stable)
} else {
  process.exit(6)
}
`)
  executable(join(directory, 'ssh'), `
const { spawnSync } = require('node:child_process')
const { readFileSync } = require('node:fs')
const { join } = require('node:path')
const args = process.argv.slice(2)
const target = args.indexOf('--') + 1
if (args[target] !== 'ubuntu@43.165.134.126' ||
    args[args.indexOf('-i') + 1] !== join(process.env.TEST_DIRECTORY, 'fixture.pem') ||
    args.slice(target + 1, -2).join(' ') !== 'sudo -n python3 - /var/www/dl-apk') process.exit(9)
const result = spawnSync('python3', ['-', join(process.env.TEST_DIRECTORY, 'ruichi'), ...args.slice(-2)], {
  input: readFileSync(0),
  stdio: ['pipe', 'inherit', 'inherit'],
})
process.exit(result.status ?? 1)
`)
  executable(join(directory, 'curl'), `
const { copyFileSync, existsSync } = require('node:fs')
const { join } = require('node:path')
const args = process.argv.slice(2)
if (!args.includes('https://media.buddhachat.cc/apk/BuddhaChat-latest.apk')) process.exit(8)
const corrupted = join(process.env.TEST_DIRECTORY, 'corrupted')
const stable = join(process.env.TEST_DIRECTORY, 'stable')
copyFileSync(existsSync(corrupted) ? corrupted : stable, args[args.indexOf('-o') + 1])
`)
})

afterEach(() => rmSync(directory, { recursive: true, force: true }))

function publish(env = {}) {
  return spawnSync(process.execPath, [resolve('scripts/publish-android-apk.mjs'), apk], {
    encoding: 'utf8',
    env: {
      ...process.env,
      PATH: directory + ':' + process.env.PATH,
      ANDROID_HOME: directory,
      TEST_DIRECTORY: directory,
      R2_S3_ENDPOINT: `https://${'1'.repeat(32)}.r2.cloudflarestorage.com`,
      R2_ACCESS_KEY_ID: 'fixture',
      R2_SECRET_ACCESS_KEY: 'fixture',
      RUICHI_APK_SYNC_HOST: 'ubuntu@43.165.134.126',
      RUICHI_APK_SYNC_KEY: join(directory, 'fixture.pem'),
      RUICHI_APK_SYNC_SKIP: '0',
      ...env,
    },
  })
}

it('retries a stable upload interrupted after the immutable write', () => {
  writeFileSync(join(directory, 'fail-once'), '')
  expect(publish().status).not.toBe(0)
  expect(readFileSync(release)).toEqual(readFileSync(apk))
  expect(existsSync(stable)).toBe(false)

  const retry = publish()
  expect(retry.stderr).toBe('')
  expect(retry.status).toBe(0)
  expect(readFileSync(release)).toEqual(readFileSync(apk))
  expect(readFileSync(stable)).toEqual(readFileSync(apk))
  const mirroredRelease = join(mirror, 'releases', releaseName)
  const mirroredLatest = join(mirror, 'BuddhaChat-latest.apk')
  expect(readFileSync(mirroredRelease)).toEqual(readFileSync(apk))
  expect(readFileSync(mirroredLatest)).toEqual(readFileSync(apk))
  expect(statSync(mirroredLatest).ino).toBe(statSync(mirroredRelease).ino)
})

it('preserves the stable object if the immutable object differs', () => {
  writeFileSync(release, 'different APK contents')
  writeFileSync(stable, 'previous stable APK')
  const result = publish()
  expect(result.status).not.toBe(0)
  expect(result.stderr).toContain('Existing R2 release object differs')
  expect(readFileSync(stable, 'utf8')).toBe('previous stable APK')
})

it('preserves the stable object if full readback fails', () => {
  writeFileSync(release, readFileSync(apk))
  writeFileSync(stable, 'previous stable APK')
  writeFileSync(join(directory, 'unreadable'), '')
  expect(publish().status).not.toBe(0)
  expect(readFileSync(stable, 'utf8')).toBe('previous stable APK')
})

it('blocks completion on a Ruichi digest mismatch and preserves the previous local latest', () => {
  mkdirSync(join(mirror, 'releases'), { recursive: true })
  writeFileSync(join(mirror, 'BuddhaChat-latest.apk'), 'previous Ruichi APK')
  writeFileSync(join(directory, 'corrupted'), 'unexpected R2 response')
  const result = publish()
  expect(result.status).not.toBe(0)
  expect(result.stderr).toContain('Ruichi SHA-256 mismatch')
  expect(readFileSync(stable)).toEqual(readFileSync(apk))
  expect(readFileSync(join(mirror, 'BuddhaChat-latest.apk'), 'utf8')).toBe('previous Ruichi APK')
  expect(readdirSync(join(mirror, 'releases'))).toEqual([])
})

it('keeps the mirrored active build and the two highest other build codes', () => {
  const releases = join(mirror, 'releases')
  mkdirSync(releases, { recursive: true })
  for (const name of [
    'BuddhaChat-2.0.0-9.apk', 'BuddhaChat-1.4.2-99.apk',
    'BuddhaChat-1.4.3-100.apk', 'BuddhaChat-1.4.4-108.apk', 'unrelated.apk',
  ]) writeFileSync(join(releases, name), 'fixture')
  const result = publish()
  expect(result.stderr).toBe('')
  expect(result.status).toBe(0)
  expect(readdirSync(releases).sort()).toEqual([
    'BuddhaChat-1.4.3-100.apk', 'BuddhaChat-1.4.4-108.apk', releaseName, 'unrelated.apk',
  ])
})

it('requires a key by default and allows a deliberate CI skip', () => {
  const missingKey = join(directory, 'missing.pem')
  const result = publish({ RUICHI_APK_SYNC_KEY: missingKey })
  expect(result.status).not.toBe(0)
  expect(existsSync(release)).toBe(false)
  const skipped = publish({ RUICHI_APK_SYNC_KEY: missingKey, RUICHI_APK_SYNC_SKIP: '1' })
  expect(skipped.status).toBe(0)
  expect(skipped.stderr).toContain('explicitly skipped')
  expect(existsSync(mirror)).toBe(false)
})
