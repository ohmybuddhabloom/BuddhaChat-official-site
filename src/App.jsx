import { lazy, Suspense, useEffect } from 'react'
import LanguageToggle from './components/LanguageToggle.jsx'
import { trackNavClick, trackPageView } from './lib/analytics.js'
import { detectDownloadPlatform } from './lib/downloadPlatform.js'

const HomePage = lazy(() => import('./home/HomePage.jsx'))
const FusionRoutePage = lazy(() => import('./pages/FusionRoutePage.jsx'))
const StoryRoutePage = lazy(() => import('./pages/StoryRoutePage.jsx'))
const JoinInvitePage = lazy(() => import('./pages/JoinInvitePage.jsx'))
const LampInvitePage = lazy(() => import('./pages/LampInvitePage.jsx'))
const SharePage = lazy(() => import('./pages/SharePage.jsx'))
const AppDownloadPage = lazy(() => import('./pages/AppDownloadPage.jsx'))
const YuanhuiUserGuidePage = lazy(() => import('./pages/YuanhuiUserGuidePage.jsx'))
const AppFaqGuidePage = lazy(() => import('./pages/AppFaqGuidePage.jsx'))
const AppOnboardingWelcomePage = lazy(() => import('./pages/AppOnboardingWelcomePage.jsx'))
const AccountLoginPage = lazy(() => import('./pages/AccountLoginPage.jsx'))
const NotFoundPage = lazy(() => import('./pages/NotFoundPage.jsx'))

const STORY_NAV = {
  logo: 'Buddha Chat',
  links: [
    { label: 'The Path', href: '#path' },
    { label: 'The App', href: '#sanctuary' },
    { label: 'Proverb', href: '#vessels' },
    { label: 'Story', href: '#silence' },
    { label: 'Videos', href: '/videos' },
    { label: 'Sutra', href: '/sutra' },
    { label: 'Music', href: '/music' },
    { label: 'Sign in', href: '/login' },
  ],
}

const FUSION_ROUTES = new Set([
  '/videos',
  '/zentube',
  '/sutra',
  '/me',
  '/auth/login',
  '/login',
])

function normalizePathname(pathname) {
  if (!pathname || pathname === '/') {
    return '/'
  }

  return pathname.replace(/\/+$/, '') || '/'
}

function App() {
  const pathname = normalizePathname(window.location.pathname)
  const isChineseDownloadPage =
    pathname === '/download' || pathname === '/download/yuanhui'
  const isEnglishDownloadPage = pathname === '/download/en'
  const isDownloadPage = isChineseDownloadPage || isEnglishDownloadPage
  const isYuanhuiGuidePage = pathname === '/guide/yuanhui'
  const isAppFaqGuidePage = pathname === '/guide/app-faq'
  const isAppOnboardingWelcomePage = pathname === '/app/onboarding/v1'

  useEffect(() => {
    const scene = isDownloadPage
      ? { scene: `app_download_${detectDownloadPlatform()}` }
      : isYuanhuiGuidePage
        ? { scene: 'yuanhui_user_guide' }
        : isAppFaqGuidePage
          ? { scene: 'app_faq_guide' }
          : isAppOnboardingWelcomePage
            ? { scene: 'app_onboarding_v1' }
            : undefined
    const idleCallback = window.requestIdleCallback?.(
      () => trackPageView(scene),
      { timeout: 2500 },
    )
    const fallbackTimer = idleCallback === undefined
      ? window.setTimeout(() => trackPageView(scene), 1500)
      : null

    const handleNavClick = (event) => {
      const link = event.target.closest?.('nav a[href]')

      if (link) {
        trackNavClick(link.getAttribute('href'))
      }
    }

    document.addEventListener('click', handleNavClick, true)
    return () => {
      document.removeEventListener('click', handleNavClick, true)
      if (idleCallback !== undefined) {
        window.cancelIdleCallback?.(idleCallback)
      }
      if (fallbackTimer !== null) {
        window.clearTimeout(fallbackTimer)
      }
    }
  }, [isAppFaqGuidePage, isAppOnboardingWelcomePage, isDownloadPage, isYuanhuiGuidePage, pathname])

  // 1.4.5 share pages: the server already put the content into window.__BC_SHARE__.
  if (pathname.startsWith('/s/')) {
    return <Suspense fallback={null}><SharePage /></Suspense>
  }

  if (pathname === '/lamp' || pathname.startsWith('/lamp/')) {
    return <Suspense fallback={null}><LampInvitePage pathname={pathname} /></Suspense>
  }

  if (pathname === '/join' || pathname.startsWith('/join/')) {
    return <Suspense fallback={null}><JoinInvitePage pathname={pathname} /></Suspense>
  }

  if (pathname === '/login' || pathname === '/auth/login') {
    return <Suspense fallback={null}><AccountLoginPage /></Suspense>
  }

  if (FUSION_ROUTES.has(pathname)) {
    return (
      <Suspense fallback={null}>
        <FusionRoutePage routePath={pathname} />
      </Suspense>
    )
  }

  if (isDownloadPage) {
    return (
      <Suspense fallback={null}>
        {isChineseDownloadPage ? <LanguageToggle /> : null}
        <AppDownloadPage locale={isEnglishDownloadPage ? 'en' : 'zh'} />
      </Suspense>
    )
  }

  if (isYuanhuiGuidePage) {
    return (
      <Suspense fallback={null}>
        <LanguageToggle />
        <YuanhuiUserGuidePage />
      </Suspense>
    )
  }

  if (isAppFaqGuidePage) {
    return (
      <Suspense fallback={null}>
        <LanguageToggle />
        <AppFaqGuidePage />
      </Suspense>
    )
  }

  if (isAppOnboardingWelcomePage) {
    return (
      <Suspense fallback={null}>
        <AppOnboardingWelcomePage />
      </Suspense>
    )
  }

  // The server answers these with 404 (src/lib/siteRoutes.js lists the real pages).
  if (pathname !== '/' && pathname !== '/index.html') {
    return <Suspense fallback={null}><NotFoundPage /></Suspense>
  }

  const params = new URLSearchParams(window.location.search)
  const storySlug = params.get('story')

  return (
    <Suspense fallback={null}>
      {storySlug
        ? <StoryRoutePage nav={STORY_NAV} storySlug={storySlug} />
        : <HomePage />}
    </Suspense>
  )
}

export default App
