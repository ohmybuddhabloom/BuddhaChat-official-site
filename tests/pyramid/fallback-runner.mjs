// 没装考试工具的机器（例如云端检查）用它代替：题目照样真跑，只是不留考试记录。
import * as fc from 'fast-check'

export const assertProperty = (_meta, build, options) => fc.assert(build(fc), options)
export const assertPropertyAsync = async (_meta, build, options) => { await fc.assert(build(fc), options) }
export const checkAll = (_meta, cases, check) => { for (const item of cases) check(item) }
export const checkAllAsync = async (_meta, cases, check) => { for (const item of cases) await check(item) }
