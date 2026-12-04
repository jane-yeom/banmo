'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { DEFAULT_WRITE_HREF } from '@/components/write/WriteKindBar';

/**
 * 예전 "어떤 글을 쓰시겠어요?" 고르는 화면.
 * 이제 글쓰기 화면 맨 위에서 글 종류를 고르므로 바로 글쓰기로 보냄 (예전 링크 대비).
 */
export default function WritePickerPage() {
  const router = useRouter();
  useEffect(() => { router.replace(DEFAULT_WRITE_HREF); }, [router]);
  return null;
}
