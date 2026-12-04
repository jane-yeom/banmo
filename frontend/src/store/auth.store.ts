import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';

export interface AuthUser {
  id: string;
  nickname: string | null;
  email: string | null;
  profileImage: string | null;
  noteGrade: string;
  role: string;
  trustScore?: number;
  kakaoId?: string | null;
  /** 약관 동의 시각 — null이면 동의 기록 없음 (undefined는 아직 모름) */
  termsAgreedAt?: string | null;
}

interface AuthState {
  user: AuthUser | null;
  accessToken: string | null;
  isLoggedIn: boolean;
  isRestoring: boolean;  // 앱 시작 시 auth 복원 중 여부
  setAuth: (user: AuthUser, accessToken: string) => void;
  logout: () => void;
  setRestoring: (v: boolean) => void;
}

function setCookie(token: string) {
  const maxAge = 7 * 24 * 60 * 60;
  const secure = typeof window !== 'undefined' && window.location.protocol === 'https:' ? ';Secure' : '';
  document.cookie = `accessToken=${token};max-age=${maxAge};path=/${secure};SameSite=Lax`;
}

function removeCookie() {
  document.cookie = 'accessToken=;max-age=0;path=/';
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      user: null,
      accessToken: null,
      isLoggedIn: false,
      isRestoring: true,  // 앱 시작 시 true, AuthRestorer 완료 후 false
      setRestoring: (v) => set({ isRestoring: v }),
      setAuth: (user, accessToken) => {
        if (typeof window !== 'undefined') {
          localStorage.setItem('accessToken', accessToken);
          setCookie(accessToken);
        }
        set({ user, accessToken, isLoggedIn: true });
      },
      logout: () => {
        if (typeof window !== 'undefined') {
          localStorage.removeItem('accessToken');
          removeCookie();
          // 글쓰기 임시저장은 기기에 남으므로, 같은 기기의 다음 계정에 보이지 않게 지움
          Object.keys(localStorage)
            .filter((k) => k.startsWith('draft_'))
            .forEach((k) => localStorage.removeItem(k));
        }
        set({ user: null, accessToken: null, isLoggedIn: false });
      },
    }),
    {
      name: 'banmo-auth-storage',
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        user: state.user,
        accessToken: state.accessToken,
        isLoggedIn: state.isLoggedIn,
      }),
    },
  ),
);
