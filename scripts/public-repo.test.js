import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

// This repository is public. Private network addresses and the names of internal tools stay out of it.
// The names are kept as digests, because writing them here would publish them.
const PRIVATE = /(?<![\d.])(?:10\\?\.\d{1,3}|192\\?\.168|172\\?\.(?:1[6-9]|2\d|3[01])|100\\?\.(?:6[4-9]|[7-9]\d|1[01]\d|12[0-7]))\\?\.(?:\d{1,3}|\\d[^.\s]{0,6})\\?\.(?:\d{1,3}|\\d)/
const INTERNAL_NAMES = new Set(['d43b7a7eb687e77d', '9f6c2482f358f781', 'c3d18a2fef908d96', '128b289f57b5e407', '12b98f951dcabf98', 'f4197650f8f85554', '1235a939ae8b6c42'])
const digest = (word) => createHash('sha256').update(word).digest('hex').slice(0, 16)

function leaks(text) {
  const found = []
  text.split('\n').forEach((line, index) => {
    if (PRIVATE.test(line)) found.push(`${index + 1}: private address`)
    for (const [word] of line.toLowerCase().matchAll(/[a-z][a-z0-9]*(?:-[a-z0-9]+)*/g)) {
      if (INTERNAL_NAMES.has(digest(word))) found.push(`${index + 1}: internal tool`)
    }
  })
  return found
}

describe('nothing internal in this public repository', () => {
  it('in any tracked text file', () => {
    const files = execFileSync('git', ['ls-files', '-z'], { encoding: 'utf8' }).split('\0')
      .filter((name) => /\.(?:[cm]?[jt]sx?|json|md|txt|xml|html|css|py|sh|ya?ml|sql|toml)$/.test(name) && !name.endsWith('package-lock.json'))
    expect(files.length).toBeGreaterThan(100)
    expect(files.flatMap((name) => leaks(readFileSync(name, 'utf8')).map((what) => `${name}:${what}`))).toEqual([])
  })

  it('and the check itself works, also on addresses written inside a pattern', () => {
    const dot = '.'
    for (const parts of [['10', '1', '2', '3'], ['192', '168', '0', '9'], ['172', '20', '0', '9'], ['100', '64', '0', '9'], ['100', '127', '0', '9']]) {
      expect(leaks(parts.join(dot)), parts.join(' ')).toHaveLength(1)
      expect(leaks(parts.join(`\\${dot}`)), parts.join(' ')).toHaveLength(1)
    }
    expect(leaks(['10', '1', '\\d+', '\\d+'].join(`\\${dot}`))).toHaveLength(1)
    for (const text of ['8.8.8.8', '100.63.0.1', '100.128.0.1', '172.32.0.1', '1.10.2.3', 'version 10.2.3']) expect(leaks(text), text).toEqual([])
  })
})
