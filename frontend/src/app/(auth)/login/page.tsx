'use client'
import { useCallback, useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useAuthStore } from '@/store/auth.store'
import { kakaoLogin, safeReturnPath } from '@/lib/kakao'
import { LoginSheetPanel } from '@/components/auth/LoginSheet'

/**
 * 로그인 페이지 — 화면 이동 중 로그인이 필요할 때 쓰는 시트와 같은 모양.
 * 닫으면(X · 다음에 할게요 · 바깥 누르기 · 내리기):
 *  - 로그인이 꼭 필요한 화면에서 튕겨 온 경우(?redirect) → 홈 (뒤로 가면 다시 튕기므로)
 *  - 앱 안에서 넘어온 경우 → 직전 화면
 *  - 주소로 바로 들어온 경우 → 홈
 */
export default function LoginPage() {
  const router = useRouter()
  const { isLoggedIn, logout } = useAuthStore()
  const [open, setOpen] = useState(false)

  useEffect(() => {
    const id = requestAnimationFrame(() => setOpen(true))
    return () => cancelAnimationFrame(id)
  }, [])

  useEffect(() => {
    if (!isLoggedIn) return

    // Zustand persist에 isLoggedIn:true가 남아있어도
    // 실제 토큰(쿠키 or localStorage)이 없으면 stale 상태 → 초기화
    const hasToken =
      localStorage.getItem('accessToken') ||
      document.cookie.split(';').some((c) => c.trim().startsWith('accessToken='))

    if (hasToken) {
      const params = new URLSearchParams(window.location.search)
      router.replace(safeReturnPath(params.get('redirect')) || '/')
    } else {
      logout()
    }
  }, [isLoggedIn, logout, router])

  const close = useCallback(() => {
    setOpen(false)
    const hasRedirect = new URLSearchParams(window.location.search).has('redirect')
    // 앱 안 이동(Link)은 document.referrer가 바뀌지 않으므로,
    // 이 문서를 처음 연 주소로 판단: /login 이 아니면 앱 안에서 넘어온 것
    let fromApp = false
    try {
      const nav = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined
      const firstPath = nav ? new URL(nav.name).pathname : '/login'
      if (firstPath !== '/login') fromApp = true
      else {
        const ref = document.referrer ? new URL(document.referrer) : null
        fromApp = !!ref && ref.origin === window.location.origin && ref.pathname !== '/login' && window.history.length > 1
      }
    } catch {}
    setTimeout(() => {
      if (!hasRedirect && fromApp) router.back()
      else router.replace('/')
    }, 180)
  }, [router])

  const login = () => {
    const redirect = new URLSearchParams(window.location.search).get('redirect')
    kakaoLogin(safeReturnPath(redirect) ?? undefined)
  }

  return (
    <div style={{ minHeight: '100dvh', background: '#F7F7F8' }}>
      <LoginSheetPanel open={open} onClose={close} onLogin={login} standalone onDevLoggedIn={() => {}} />
    </div>
  )
}
