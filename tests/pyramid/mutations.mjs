// 用独立 Node 进程在模块加载时替换一处源码。进程结束即还原，磁盘文件始终不变。
import { spawnSync } from 'node:child_process'
import { registerHooks } from 'node:module'
import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'

const changes = {
  R01: ['src/lib/siteRoutes.js', ' || OTHER_SITE.test(target)', ''],
  R02: ['src/lib/siteRoutes.js', 'paths.some(isPage)', 'paths.every(isPage)'],
  R03: ['api/android-apk.js', 'direct: overseasBase', 'direct: mainlandBase'],
  R04: ['src/lib/apkLine.js', 'received[b] - received[a]', 'received[a] - received[b]'],
}

const rule = process.env.SITE_MUTATION
if (rule) {
  const [file, before, after] = changes[rule]
  const target = new URL('../../' + file, import.meta.url).href
  registerHooks({
    load(url, context, nextLoad) {
      const result = nextLoad(url, context)
      if (url !== target) return result
      const source = result.source.toString()
      assert.equal(source.split(before).length, 2, '改坏位置必须唯一')
      return { ...result, source: source.replace(before, after) }
    },
  })
} else {
  const run = (env, args) => spawnSync(process.execPath, [
    ...args, '--test', '--test-reporter=tap', 'tests/pyramid/site.test.mjs',
  ], { encoding: 'utf8', env })
  for (const id of Object.keys(changes)) {
    const result = run({ ...process.env, SITE_MUTATION: id }, ['--import', fileURLToPath(import.meta.url)])
    const failures = [...result.stdout.matchAll(/^not ok \d+ - 规则 (R\d+)/gm)].map(m => m[1])
    assert.equal(result.status, 1, result.stdout + result.stderr)
    assert.deepEqual(failures, [id], result.stdout + result.stderr)
    assert.match(result.stdout, /Property failed after|AssertionError|ERR_ASSERTION|Expected values/, result.stdout)
    console.log(id, changes[id][0], result.stdout.match(/FC_SEED=\d+/)?.[0], '仅目标规则报错')
  }
  const clean = run(process.env, [])
  assert.equal(clean.status, 0, clean.stdout + clean.stderr)
  console.log(clean.stdout)
}
