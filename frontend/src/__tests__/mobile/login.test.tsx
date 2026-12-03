import React from 'react'
import { render, screen, fireEvent } from '@testing-library/react'

const mockReplace = jest.fn()
const mockBack = jest.fn()
jest.mock('next/navigation', () => ({
  useRouter: () => ({ push: jest.fn(), replace: mockReplace, back: mockBack }),
  usePathname: () => '/',
}))

jest.mock('@/lib/kakao', () => ({
  kakaoLogin: jest.fn(),
  safeReturnPath: (p: string | null) => (p && p.startsWith('/') && !p.startsWith('//') ? p : null),
}))

jest.mock('@/store/auth.store', () => ({
  useAuthStore: () => ({ isLoggedIn: false }),
}))

import LoginPage from '@/app/(auth)/login/page'

describe('로그인 페이지 (모바일)', () => {
  it('반모 로고 이미지가 표시된다', () => {
    render(<LoginPage />)
    const logo = screen.getByAltText('반모')
    expect(logo).toBeInTheDocument()
    expect(logo.tagName).toBe('IMG')
  })

  it('카카오 로그인 버튼이 표시된다', () => {
    render(<LoginPage />)
    expect(screen.getByText('카카오로 1초 로그인')).toBeInTheDocument()
  })

  it('이메일 입력 폼이 없다', () => {
    render(<LoginPage />)
    expect(screen.queryByPlaceholderText(/이메일/)).not.toBeInTheDocument()
  })

  it('비밀번호 입력 폼이 없다', () => {
    render(<LoginPage />)
    expect(screen.queryByPlaceholderText(/비밀번호/)).not.toBeInTheDocument()
  })

  it('카카오 버튼 클릭시 kakaoLogin 함수가 호출된다', () => {
    const { kakaoLogin } = require('@/lib/kakao')
    render(<LoginPage />)
    fireEvent.click(screen.getByText('카카오로 1초 로그인'))
    expect(kakaoLogin).toHaveBeenCalledTimes(1)
  })

  it('모바일 뷰포트(390px)에서 버튼이 전체 너비를 차지한다', () => {
    render(<LoginPage />)
    const btn = screen.getByText('카카오로 1초 로그인').closest('button')
    expect(btn).toHaveStyle({ width: '100%' })
  })

  it('안내 문구가 표시된다', () => {
    render(<LoginPage />)
    expect(screen.getByText(/카카오로 1초면 시작할 수 있어요/)).toBeInTheDocument()
  })

  it('닫기(X)와 "다음에 할게요"로 로그인 없이 나갈 수 있다', () => {
    jest.useFakeTimers()
    render(<LoginPage />)
    fireEvent.click(screen.getByLabelText('닫기'))
    jest.advanceTimersByTime(300)
    // 주소로 바로 들어온 경우 → 홈
    expect(mockReplace).toHaveBeenCalledWith('/')
    mockReplace.mockClear()
    fireEvent.click(screen.getByText('다음에 할게요'))
    jest.advanceTimersByTime(300)
    expect(mockReplace).toHaveBeenCalledWith('/')
    jest.useRealTimers()
  })

  it('redirect가 있으면 로그인 후 그 주소로 돌아오도록 넘긴다', () => {
    const { kakaoLogin } = require('@/lib/kakao')
    kakaoLogin.mockClear()
    window.history.pushState({}, '', '/login?redirect=%2Fwrite%2Fboard')
    render(<LoginPage />)
    fireEvent.click(screen.getByText('카카오로 1초 로그인'))
    expect(kakaoLogin).toHaveBeenCalledWith('/write/board')
    window.history.pushState({}, '', '/')
  })
})
