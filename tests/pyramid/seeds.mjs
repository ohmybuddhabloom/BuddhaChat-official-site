// 单进程依次注册 200 组同一文件的测试。可用 FC_SEED 重放起点或单独重放失败组。
import { randomInt } from 'node:crypto'

const start = process.env.FC_SEED ? Number(process.env.FC_SEED) : randomInt(2 ** 31 - 200)
for (let i = 0; i < 200; i++) {
  process.env.FC_SEED = String((start + i) | 0)
  await import('./site.test.mjs?seed=' + process.env.FC_SEED)
}
