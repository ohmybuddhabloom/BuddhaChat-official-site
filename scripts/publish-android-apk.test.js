import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { afterEach, beforeEach, expect, it } from 'vitest'

let directory
let apk
let release
let stable

function executable(file, program) {
  writeFileSync(file, '#!/usr/bin/env node\n' + program, { mode: 0o700 })
}

beforeEach(() => {
  directory = mkdtempSync(join(tmpdir(), 'buddha-apk-retry-'))
  apk = join(directory, 'verified.apk')
  release = join(directory, 'release')
  stable = join(directory, 'stable')
  writeFileSync(apk, 'verified APK contents')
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
})

afterEach(() => rmSync(directory, { recursive: true, force: true }))

function publish() {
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
