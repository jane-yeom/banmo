'use client';

import { ReactNode, useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Lock } from 'lucide-react';
import { useAuthStore } from '@/store/auth.store';

/**
 * 비로그인 사용자에게는 내용을 흐리게(블러) 보여주고 로그인/회원가입을 안내
 * - 로그인 사용자: 그대로 보여줌
 * - 로그인 상태 복원 중: 흐리게만 (깜빡임으로 내용이 잠깐 보이지 않게)
 *
 * 주의: 화면에서만 가리는 것이라, 데이터 자체는 브라우저에 내려와 있음
 */
export default function LoginGate({
  children,
  title = '회원만 볼 수 있어요',
  description = '로그인하면 상세 내용을 모두 확인할 수 있어요.',
}: {
  children: ReactNode;
  title?: string;
  description?: string;
}) {
  const { user, isRestoring } = useAuthStore() as { user: unknown; isRestoring?: boolean };
  const pathname = usePathname();
  const [mounted, setMounted] = useState(false);
  useEffect(() => { setMounted(true); }, []);

  if (mounted && !isRestoring && user) return <>{children}</>;

  const ready = mounted && !isRestoring;
  const redirect = encodeURIComponent(pathname || '/');

  return (
    <div style={{ position: 'relative', minHeight: 340 }}>
      <div
        aria-hidden="true"
        style={{
          filter: 'blur(7px)',
          pointerEvents: 'none',
          userSelect: 'none',
          opacity: 0.85,
        }}
      >
        {children}
      </div>

      {ready && (
        <div style={{
          position: 'absolute', top: 24, left: 0, right: 0,
          display: 'flex', justifyContent: 'center', padding: '0 16px',
        }}>
          <div style={{
            width: '100%', maxWidth: 360,
            background: '#FFFFFF', borderRadius: 18,
            border: '1px solid #E1E2E4',
            boxShadow: '0 8px 28px rgba(0,0,0,0.08)',
            padding: '24px 20px 20px', textAlign: 'center',
          }}>
            <div style={{
              width: 48, height: 48, borderRadius: '50%', margin: '0 auto 12px',
              background: '#F1F2F4', display: 'flex', alignItems: 'center', justifyContent: 'center',
            }}>
              <Lock size={22} color="#37383C" strokeWidth={1.8} />
            </div>
            <p style={{ fontSize: 17, fontWeight: 700, color: '#171719', margin: '0 0 6px' }}>{title}</p>
            <p style={{ fontSize: 14, color: '#70737C', lineHeight: 1.5, margin: '0 0 18px', wordBreak: 'keep-all' }}>{description}</p>
            <div style={{ display: 'flex', gap: 8 }}>
              <Link href={`/signup?redirect=${redirect}`} style={{
                flex: 1, height: 48, borderRadius: 12,
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                background: '#F1F2F4', color: '#37383C',
                fontSize: 15, fontWeight: 700, textDecoration: 'none',
              }}>
                회원가입
              </Link>
              <Link href={`/login?redirect=${redirect}`} style={{
                flex: 1, height: 48, borderRadius: 12,
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                background: '#37383C', color: '#FFFFFF',
                fontSize: 15, fontWeight: 700, textDecoration: 'none',
              }}>
                로그인
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
