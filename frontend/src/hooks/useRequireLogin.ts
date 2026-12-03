'use client';

import { useEffect, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { useAuthStore } from '@/store/auth.store';

/**
 * 로그인이 필요한 화면용
 * - 로그인 상태를 다 불러온 뒤(isRestoring=false)에만 판단해서, 새로고침해도 튕기지 않음
 * - 로그인 안 되어 있으면 지금 주소를 redirect로 넘겨 로그인 후 돌아오게 함
 * @returns 로그인 확인이 끝나 화면을 그려도 되면 true
 */
export function useRequireLogin(): boolean {
  const router = useRouter();
  const pathname = usePathname();
  const { isLoggedIn, isRestoring } = useAuthStore();
  const [mounted, setMounted] = useState(false);
  useEffect(() => { setMounted(true); }, []);

  const checked = mounted && !isRestoring;

  useEffect(() => {
    if (!checked || isLoggedIn) return;
    const here = `${pathname || '/'}${window.location.search}`;
    router.replace(`/login?redirect=${encodeURIComponent(here)}`);
  }, [checked, isLoggedIn, pathname, router]);

  return checked && isLoggedIn;
}
