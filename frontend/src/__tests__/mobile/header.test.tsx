import React from 'react'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'

// ─── mocks ────────────────────────────────────────────────────────────────────
jest.mock('next/navigation', () => ({
  useRouter: () => ({ push: jest.fn(), replace: jest.fn() }),
  usePathname: () => '/',
}))

jest.mock('@tanstack/react-query', () => ({
  useQueryClient: () => ({ invalidateQueries: jest.fn() }),
  useQuery: () => ({ data: undefined }),
}))

jest.mock('@/lib/axios', () => ({
  __esModule: true,
  default: {
    get: jest.fn().mockRejectedValue(new Error('no token')),
    post: jest.fn().mockResolvedValue({ data: {} }),
  },
}))

const mockKakaoLogin = jest.fn()
jest.mock('@/lib/kakao', () => ({
  initKakao: jest.fn(),
  kakaoLogin: () => mockKakaoLogin(),
}))

jest.mock('@/lib/socket', () => ({
  getSocket: jest.fn(() => ({
    on: jest.fn(),
    off: jest.fn(),
  })),
}))

jest.mock('@/hooks/useNotifications', () => ({
  useNotifications: jest.fn(),
}))

jest.mock('@/lib/firebase', () => ({
  requestFcmToken: jest.fn().mockResolvedValue(null),
}))

const mockLogout = jest.fn()
let mockAuthState = {
  user: null as any,
  isLoggedIn: false,
  setAuth: jest.fn(),
  logout: mockLogout,
  accessToken: null as string | null,
}

jest.mock('@/store/auth.store', () => ({
  useAuthStore: () => mockAuthState,
}))

jest.mock('@/store/chat.store', () => ({
  useChatStore: () => ({
    unreadCount: 0,
    setUnreadCount: jest.fn(),
  }),
}))

import Header from '@/components/layout/Header'

// ─── 테스트 ───────────────────────────────────────────────────────────────────
const loggedIn = (user: Record<string, unknown>) => ({
  user: { profileImage: null, email: null, role: 'USER', ...user },
  isLoggedIn: true,
  setAuth: jest.fn(),
  logout: mockLogout,
  accessToken: 'token',
})

const sheet = () => screen.getByRole('dialog', { hidden: true })

describe('모바일 헤더', () => {
  beforeEach(() => {
    window.innerWidth = 390
    mockAuthState = {
      user: null,
      isLoggedIn: false,
      setAuth: jest.fn(),
      logout: mockLogout,
      accessToken: null,
    }
    mockLogout.mockClear()
    mockKakaoLogin.mockClear()
  })

  it('로고가 렌더링되고 홈으로 연결된다', () => {
    render(<Header />)
    expect(screen.getByAltText('반모')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: '홈' })).toHaveAttribute('href', '/')
  })

  it('PC 메뉴는 하단바와 같은 이름 (공고 · 커뮤니티 · 공연·연습실)', () => {
    const { container } = render(<Header />)
    const nav = container.querySelector('nav[aria-label="주 메뉴"]')!
    expect([...nav.querySelectorAll('a')].map((a) => a.textContent)).toEqual(['공고', '커뮤니티', '공연·연습실'])
  })

  it('비로그인: 햄버거 대신 로그인 버튼, 누르면 카카오 시작 시트', async () => {
    render(<Header />)
    expect(screen.queryByRole('button', { name: /메뉴 열기/ })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: '로그인' }))
    await waitFor(() => expect(sheet()).toHaveClass('open'))
    fireEvent.click(screen.getByText('카카오로 시작하기'))
    expect(mockKakaoLogin).toHaveBeenCalled()
  })

  it('로그인: 배지를 누르면 내 정보 시트에 닉네임과 등급', async () => {
    mockAuthState = loggedIn({ nickname: '박바이올린', noteGrade: 'QUARTER', id: 'u2' })
    render(<Header />)
    fireEvent.click(screen.getByRole('button', { name: '내 정보 열기' }))
    await waitFor(() => expect(sheet()).toHaveClass('open'))
    expect(screen.getByText('박바이올린')).toBeInTheDocument()
    expect(screen.getAllByLabelText(/4분음표/).length).toBeGreaterThan(0)
  })

  it('내 정보 시트: 내 것만 있고 하단바 메뉴는 없음', () => {
    mockAuthState = loggedIn({ nickname: '테스터', noteGrade: 'EIGHTH', id: 'u4' })
    render(<Header />)
    fireEvent.click(screen.getByRole('button', { name: '내 정보 열기' }))
    const inSheet = sheet()
    for (const label of ['프로필 편집', '내가 쓴 공고', '지원·매칭 현황', '즐겨찾기', '알림 설정', '앱 설치', '고객센터', '로그아웃']) {
      expect(inSheet).toHaveTextContent(label)
    }
    for (const label of ['커뮤니티', '채팅', '마이페이지', '구인구직']) {
      expect(inSheet).not.toHaveTextContent(label)
    }
  })

  it('로그아웃 버튼 클릭시 logout이 호출된다', () => {
    mockAuthState = loggedIn({ nickname: '유저', noteGrade: 'HALF', id: 'u3' })
    render(<Header />)
    fireEvent.click(screen.getByRole('button', { name: '내 정보 열기' }))
    fireEvent.click(screen.getByText('로그아웃'))
    expect(mockLogout).toHaveBeenCalled()
  })

  it('ESC 키로 시트가 닫힌다', async () => {
    render(<Header />)
    fireEvent.click(screen.getByRole('button', { name: '로그인' }))
    await waitFor(() => expect(sheet()).toHaveClass('open'))
    fireEvent.keyDown(window, { key: 'Escape' })
    await waitFor(() => expect(sheet()).not.toHaveClass('open'))
  })

  it('HALF 등급 배지가 헤더에 표시된다', () => {
    mockAuthState = loggedIn({ nickname: '유저2', noteGrade: 'HALF', id: 'u5' })
    render(<Header />)
    expect(screen.getAllByLabelText(/2분음표/).length).toBeGreaterThan(0)
  })
})
