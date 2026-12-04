import React from 'react'
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react'

// alert mock (window.alert이 JSDOM에서 에러 방지)
beforeAll(() => { window.alert = jest.fn() })

// ─── 공통 mocks ────────────────────────────────────────────────────────────────
const mockReplace = jest.fn()

jest.mock('next/navigation', () => ({
  useRouter: () => ({ replace: mockReplace }),
  usePathname: () => '/',
}))

jest.mock('@/lib/axios', () => ({
  __esModule: true,
  default: {
    patch: jest.fn().mockResolvedValue({ data: { nickname: '저장완료', profileImage: '' } }),
    get: jest.fn().mockResolvedValue({ data: {} }),
    post: jest.fn().mockResolvedValue({ data: {} }),
  },
}))

jest.mock('@/lib/upload', () => ({
  uploadImage: jest.fn().mockResolvedValue('https://image.example.jpg'),
}))

jest.mock('@/store/auth.store', () => {
  const useAuthStore = jest.fn(() => ({
    user: { nickname: null, profileImage: null },
    accessToken: 'mock-token',
    setAuth: jest.fn(),
    isLoggedIn: true,
  }))
  useAuthStore.getState = jest.fn(() => ({ isLoggedIn: true }))
  return { useAuthStore }
})

import WelcomePage from '@/app/welcome/page'

// 스텝2 진입 헬퍼: 닉네임 입력 + 전체 약관 동의 + 다음 클릭
function goToStep2(nickname = '테스터') {
  act(() => {
    // 닉네임 입력
    fireEvent.change(
      screen.getByPlaceholderText('사용할 닉네임을 입력해주세요'),
      { target: { value: nickname } }
    )
    // 개별 체크박스 각각 클릭 (onChange 트리거)
    const termsCheckbox = document.getElementById('agree-terms') as HTMLInputElement
    fireEvent.click(termsCheckbox)
    const privacyCheckbox = document.getElementById('agree-privacy') as HTMLInputElement
    fireEvent.click(privacyCheckbox)
    // 다음 버튼 클릭
    fireEvent.click(screen.getByText('다음 →'))
  })
}

describe('신규 가입 프로필 설정 (모바일)', () => {
  beforeEach(() => {
    mockReplace.mockClear()
    jest.clearAllMocks()
  })

  it('환영 메시지가 표시된다', () => {
    render(<WelcomePage />)
    expect(screen.getByText('반모에 오신걸 환영해요!')).toBeInTheDocument()
  })

  it('반모 로고 이미지가 표시된다', () => {
    render(<WelcomePage />)
    expect(screen.getByAltText('반모')).toBeInTheDocument()
  })

  it('스텝 1: 닉네임 입력 폼이 표시된다', () => {
    render(<WelcomePage />)
    expect(screen.getByPlaceholderText('사용할 닉네임을 입력해주세요')).toBeInTheDocument()
  })

  it('스텝 인디케이터 2개가 표시된다', () => {
    render(<WelcomePage />)
    const bars = document.querySelectorAll('div[style*="height: 4px"]')
    expect(bars.length).toBe(2)
  })

  it('자기소개 textarea가 표시된다', () => {
    render(<WelcomePage />)
    expect(screen.getByPlaceholderText('간단한 자기소개를 입력해주세요')).toBeInTheDocument()
  })

  it('닉네임 미입력시 다음 버튼을 눌러도 스텝2로 이동 안함', () => {
    render(<WelcomePage />)
    fireEvent.click(screen.getByText('다음 →'))
    expect(screen.queryByText(/악기 선택/)).not.toBeInTheDocument()
  })

  it('다음 버튼이 렌더링된다 (스텝1)', () => {
    render(<WelcomePage />)
    expect(screen.getByText('다음 →')).toBeInTheDocument()
  })

  it('자기소개 입력이 가능하다', () => {
    render(<WelcomePage />)
    const textarea = screen.getByPlaceholderText('간단한 자기소개를 입력해주세요')
    fireEvent.change(textarea, { target: { value: '안녕하세요' } })
    expect(textarea).toHaveValue('안녕하세요')
  })

  // 프로필 사진 대신 음표 등급 배지를 보여줌
  it('사진 대신 음표 등급 배지가 보인다', () => {
    render(<WelcomePage />)
    expect(screen.getByText('활동할수록 음표가 올라가요')).toBeInTheDocument()
    expect(screen.getAllByLabelText(/음표/).length).toBeGreaterThan(0)
  })

  it('프로필 사진 업로드 입력이 없다', () => {
    render(<WelcomePage />)
    expect(document.querySelector('input[type="file"]')).toBeNull()
  })
})

// ─── 스텝2 진입 테스트 ────────────────────────────────────────────────────────
describe('신규 가입 - 스텝2 (유효한 닉네임)', () => {
  beforeEach(() => {
    mockReplace.mockClear()
  })

  it('스텝2: 이전 버튼으로 스텝1로 돌아간다', () => {
    render(<WelcomePage />)
    goToStep2()
    fireEvent.click(screen.getByText('← 이전'))
    expect(screen.getByPlaceholderText('사용할 닉네임을 입력해주세요')).toBeInTheDocument()
  })

  it('스텝2: 나중에 설정 버튼이 있다', () => {
    render(<WelcomePage />)
    goToStep2()
    expect(screen.getByText('나중에 설정할게요')).toBeInTheDocument()
  })

  it('약관 동의 후 다음으로 넘어가면 동의 기록을 서버에 남긴다', () => {
    const { default: api } = require('@/lib/axios')
    api.post.mockClear()
    render(<WelcomePage />)
    goToStep2()
    expect(api.post).toHaveBeenCalledWith('/users/me/agree-terms')
  })

  it('스텝2: 시작하기 버튼이 있다', () => {
    render(<WelcomePage />)
    goToStep2()
    expect(screen.getByRole('button', { name: '시작하기' })).toBeInTheDocument()
  })

  it('저장 버튼 클릭시 /users/me PATCH 호출', async () => {
    const { default: api } = require('@/lib/axios')
    const { useAuthStore } = require('@/store/auth.store')
    api.patch.mockClear()
    api.patch.mockResolvedValue({ data: { nickname: '테스터', profileImage: '' } })

    // nickname이 미리 설정된 user mock (useEffect가 이 값으로 초기화)
    useAuthStore.mockImplementation(() => ({
      user: { nickname: '반모테스터', profileImage: null },
      accessToken: 'mock-token',
      setAuth: jest.fn(),
      isLoggedIn: true,
    }))
    useAuthStore.getState = jest.fn(() => ({ isLoggedIn: true }))

    render(<WelcomePage />)
    goToStep2()  // 이미 '반모테스터' 닉네임으로 초기화됨

    const saveBtn = screen.getByRole('button', { name: '시작하기' })

    await act(async () => {
      fireEvent.click(saveBtn)
      await Promise.resolve()
      await Promise.resolve()
    })

    await waitFor(() => {
      expect(api.patch).toHaveBeenCalledWith(
        '/users/me',
        expect.objectContaining({ nickname: expect.any(String) })
      )
    })
  })
})
