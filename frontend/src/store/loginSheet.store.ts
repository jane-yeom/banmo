import { create } from 'zustand';

/**
 * 어디서든 로그인 시트를 띄우는 전역 상태.
 * 보던 화면 위에 시트로 떠서, 닫으면 그 화면에 그대로 머묾.
 */
interface LoginSheetState {
  open: boolean;
  /** 왜 로그인이 필요한지 (예: "댓글을 남기려면 로그인이 필요해요") */
  reason: string | null;
  /** 로그인 후 돌아올 주소 (없으면 지금 보던 주소) */
  returnTo: string | null;
  show: (reason?: string, returnTo?: string) => void;
  hide: () => void;
}

export const useLoginSheet = create<LoginSheetState>((set) => ({
  open: false,
  reason: null,
  returnTo: null,
  show: (reason, returnTo) => set({ open: true, reason: reason ?? null, returnTo: returnTo ?? null }),
  hide: () => set({ open: false }),
}));
