// Exhaustive check of sql/reports/search-download-clicks.sql on a real Postgres, without touching a table.
// Prints one read-only query that swaps the events table for generated visits:
//   node scripts/search-download-clicks.check.mjs | psql "$DATABASE_URL"
// "wrong" must be 0. With --break the search-engine test is removed, and "wrong" must not be 0.
import { readFileSync } from 'node:fs'

const SEARCH = 'https://www.google.com/'
const events = []
const expected = []
let cases = 0

for (const site of ['official', 'sutra', 'zentube'])
  for (const referrer of [SEARCH, 'https://chatgpt.com/', null])
    for (const sameVisit of [true, false])
      for (const landedMinutesBefore of [5, -5])
        for (const clickedDaysAgo of [1, 27, 30])
          for (const app of ['app', 'mind-at-rest'])
            for (const button of ['app_download_ios', 'app_download_google', 'app_download_apk', 'app_download_apk_confirmed'])
              for (const presses of [1, 2]) {
                const id = `c${cases++}`
                const at = clickedDaysAgo * 1440
                const landed = { official: id, sutra: `s${id}`, zentube: `v${id}` }[site]
                events.push([site, 'page_view', sameVisit ? landed : `other${id}`, referrer, {}, at + landedMinutesBefore])
                for (let press = 0; press < presses; press++) {
                  events.push(['official', 'cta_click', id, null,
                    { placement: button, targetProduct: app, sutraSession: `s${id}`, videoSession: `v${id}` }, at - press])
                }
                const counted = app === 'app' && button !== 'app_download_apk_confirmed' && clickedDaysAgo <= 28
                if (counted) expected.push([id, button, referrer === SEARCH && sameVisit && landedMinutesBefore > 0])
              }

const text = (value) => (value === null ? 'null' : `'${String(value).replaceAll("'", "''")}'`)
const rows = (list) => list.map((row) => `(${row.join(',')})`).join(',\n')
let sql = readFileSync(new URL('../sql/reports/search-download-clicks.sql', import.meta.url), 'utf8')
if (process.argv.includes('--break')) sql = sql.replace(/and referrer ~ '[^']+'/, '')
const body = sql.slice(sql.indexOf('with visits as'), sql.lastIndexOf('select\n'))
  .replace('with visits', ', visits').replaceAll('public.buddhabloom_analytics_events', 'events')

console.log(`with raw (product, event_name, session_id, referrer, metadata, minutes) as (values
${rows(events.map(([product, name, session, referrer, metadata, minutes]) =>
  [text(product), text(name), text(session), `${text(referrer)}::text`, `${text(JSON.stringify(metadata))}::jsonb`, minutes]))}
), events as (
  select *, now() - make_interval(mins => minutes) as created_at from raw
), expected (session_id, button, from_search) as (values
${rows(expected.map(([id, button, search]) => [text(id), text(button), search]))}
)
${body}
select ${cases} as cases, ${expected.length} as expected_clicks, ${expected.filter((row) => row[2]).length} as expected_from_search,
  count(*) filter (where m.from_search) as from_search,
  count(*) filter (where m.session_id is null or e.session_id is null or m.from_search <> e.from_search) as wrong
from expected e full join marked m using (session_id, button);`)
