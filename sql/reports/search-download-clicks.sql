-- Store-button clicks for BuddhaChat that came from a search engine, last 28 days. Read only.
-- One visit pressing the same button twice counts once. "Came from search" means that, earlier in the
-- same visit, some page was opened from a search engine: on this site, or on the scripture or video
-- site under the same domain. yuanhui. and wanxing. are other domains and cannot be followed.
with visits as (
  select product, session_id, min(created_at) as at
  from public.buddhabloom_analytics_events
  where created_at > now() - interval '29 days'
    and product in ('official', 'sutra', 'zentube')
    and session_id is not null
    and referrer ~ '^(https?://((www\.)?google\.(com|[a-z]{2}|com?\.[a-z]{2})|([a-z0-9-]+\.)*(bing\.com|baidu\.com|sogou\.com|so\.com|sm\.cn|duckduckgo\.com|search\.yahoo\.com|search\.yahoo\.co\.jp|yandex\.(com|ru)|ecosia\.org|search\.brave\.com|search\.naver\.com|startpage\.com|qwant\.com))(/|$)|android-app://com\.google\.android\.googlequicksearchbox$)'
  group by 1, 2
), clicks as (
  select session_id, metadata->>'sutraSession' as sutra, metadata->>'videoSession' as video,
    metadata->>'placement' as button, min(created_at) as at
  from public.buddhabloom_analytics_events
  where created_at > now() - interval '28 days'
    and product = 'official'
    and event_name = 'cta_click'
    and session_id is not null
    and metadata->>'targetProduct' = 'app'
    and metadata->>'placement' in ('app_download_ios', 'app_download_google', 'app_download_apk')
  group by 1, 2, 3, 4
), marked as (
  select c.session_id, c.button, bool_or(v.session_id is not null) as from_search
  from clicks c
  left join visits v on v.at <= c.at
    and (v.product, v.session_id) in (('official', c.session_id), ('sutra', c.sutra), ('zentube', c.video))
  group by 1, 2
)
select
  count(*) filter (where from_search) as search_clicks,
  count(*) as all_clicks,
  count(*) filter (where from_search and button = 'app_download_ios') as search_ios,
  count(*) filter (where from_search and button = 'app_download_google') as search_google,
  count(*) filter (where from_search and button = 'app_download_apk') as search_apk
from marked;
