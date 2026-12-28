import { readFileSync } from 'node:fs'

const config = JSON.parse(readFileSync('vercel.json', 'utf8'))

function compile(source) {
  const pattern = source.replace(/\/:path\*|:\w+(\([^)]*\))?|\./g, (match, own) => {
    if (match === '/:path*') return '(?:/.*)?'
    return match === '.' ? '\\.' : own ?? '[^/]+'
  })
  return new RegExp(`^${pattern}$`)
}

/** Rules the public site uses for this address: the first redirect, else the first rewrite. */
export function vercelRuleFor(pathname) {
  const matches = (rule) => !rule.has && compile(rule.source).test(pathname)
  const redirect = config.redirects.find(matches)
  return redirect ? { redirect: redirect.destination } : { rewrite: config.rewrites.find(matches)?.destination }
}
