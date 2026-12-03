'use client';

import { useEffect, useRef } from 'react';

export const LEAVE_MESSAGE = '작성 중인 글이 있어요. 나가시겠어요?\n(임시저장된 내용은 다음에 이어서 쓸 수 있어요)';

/**
 * 글을 쓰는 중에 나가려 하면 한 번 묻기
 * - 새로고침·탭 닫기: 브라우저 기본 확인창
 * - 뒤로 가기(휴대폰 뒤로 버튼·스와이프 포함): 확인창, 취소하면 그대로 머묾
 * @returns 화면 안의 '뒤로' 버튼에서 쓸 함수 (확인 후 나가기)
 */
export function useLeaveConfirm(dirty: boolean): () => void {
  const dirtyRef = useRef(dirty);
  dirtyRef.current = dirty;
  const leavingRef = useRef(false);

  // 새로고침·탭 닫기
  useEffect(() => {
    if (!dirty) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [dirty]);

  // 뒤로 가기: 글을 쓰기 시작하면 같은 주소를 한 칸 더 쌓아 두고, 그 칸을 벗어날 때 묻기
  const guarded = useRef(false);
  useEffect(() => {
    if (!dirty || guarded.current) return;
    guarded.current = true;
    window.history.pushState({ ...(window.history.state || {}), __banmoLeaveGuard: true }, '', window.location.href);
  }, [dirty]);

  useEffect(() => {
    const onPopState = () => {
      if (!guarded.current || leavingRef.current) return;
      // 방금 쌓아 둔 칸에서 빠져나온 상황
      if (!dirtyRef.current || window.confirm(LEAVE_MESSAGE)) {
        leavingRef.current = true;
        window.history.back();
      } else {
        window.history.pushState({ ...(window.history.state || {}), __banmoLeaveGuard: true }, '', window.location.href);
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  return () => {
    if (dirtyRef.current && !window.confirm(LEAVE_MESSAGE)) return;
    leavingRef.current = true;
    // 쌓아 둔 칸이 있으면 두 칸, 아니면 한 칸
    window.history.go(guarded.current ? -2 : -1);
  };
}
