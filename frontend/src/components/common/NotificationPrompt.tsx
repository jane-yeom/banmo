'use client';

import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { Bell } from 'lucide-react';
import { useAuthStore } from '@/store/auth.store';
import { needsTermsAgreement } from '@/components/auth/TermsGate';

/** 한 번 물어본 뒤엔 다시 띄우지 않음 */
export const PUSH_ASKED_KEY = 'banmo_push_asked';
/** 허용되면 useFCM이 토큰을 등록하도록 알리는 이벤트 */
export const PUSH_GRANTED_EVENT = 'banmo:push-granted';

/** 이 화면들 위에는 띄우지 않음 (가입·약관·운영진) */
const SKIP = ['/welcome', '/login', '/terms', '/privacy', '/admin', '/auth'];

/**
 * 앱을 처음 열면 알림 허용을 묻는 시트.
 * 브라우저(특히 iOS)는 사용자가 버튼을 눌러야 시스템 허용 창을 띄워 주므로,
 * 먼저 이 시트로 안내하고 "알림 받기"를 누르면 시스템 창이 뜬다.
 */
export default function NotificationPrompt() {
  const pathname = usePathname() ?? '';
  const [open, setOpen] = useState(false);
  const { user, isRestoring } = useAuthStore();
  const waitTerms = isRestoring || needsTermsAgreement(user); // 약관 동의 시트가 먼저

  useEffect(() => {
    if (waitTerms) return;
    if (typeof window === 'undefined' || !('Notification' in window)) return; // iOS 사파리 탭(설치 전)은 알림 미지원
    if (Notification.permission !== 'default') return;
    if (localStorage.getItem(PUSH_ASKED_KEY)) return;
    if (SKIP.some((p) => pathname.startsWith(p))) return;
    const t = setTimeout(() => setOpen(true), 1200); // 첫 화면이 그려진 뒤
    return () => clearTimeout(t);
  }, [pathname, waitTerms]);

  if (!open) return null;

  const close = () => {
    localStorage.setItem(PUSH_ASKED_KEY, String(Date.now()));
    setOpen(false);
  };

  const allow = async () => {
    close();
    try {
      const result = await Notification.requestPermission();
      if (result === 'granted') window.dispatchEvent(new Event(PUSH_GRANTED_EVENT));
    } catch {
      /* 지원하지 않는 브라우저 */
    }
  };

  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 300 }}>
      <div onClick={close} style={{ position: 'absolute', inset: 0, background: 'rgba(23,23,25,0.42)' }} />
      <div
        role="dialog"
        aria-label="알림 허용"
        style={{
          position: 'absolute', left: 0, right: 0, bottom: 0, maxWidth: 560, margin: '0 auto',
          background: '#fff', borderRadius: '24px 24px 0 0',
          padding: '12px 20px calc(env(safe-area-inset-bottom) + 20px)', textAlign: 'center',
        }}
      >
        <div style={{ width: 40, height: 5, borderRadius: 3, background: '#E1E2E4', margin: '0 auto 20px' }} />
        <div style={{
          width: 56, height: 56, borderRadius: 18, background: '#F4F4F5', margin: '0 auto 14px',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
        }}>
          <Bell size={26} color="#171719" />
        </div>
        <h2 style={{ fontSize: 19, fontWeight: 800, color: '#171719', margin: 0 }}>알림을 켜 둘까요?</h2>
        <p style={{ fontSize: 14, color: '#70737C', lineHeight: 1.6, margin: '8px 0 22px' }}>
          새 채팅, 지원·채택 소식, 반주 약속 확정을<br />바로 알려 드려요.
        </p>
        <button
          type="button"
          onClick={allow}
          style={{
            width: '100%', height: 54, borderRadius: 14, border: 'none', background: '#171719',
            color: '#fff', fontSize: 17, fontWeight: 700, cursor: 'pointer',
          }}
        >
          알림 받기
        </button>
        <button
          type="button"
          onClick={close}
          style={{
            width: '100%', height: 46, marginTop: 6, border: 'none', background: 'none',
            color: '#70737C', fontSize: 15, fontWeight: 600, cursor: 'pointer',
          }}
        >
          나중에 할게요
        </button>
        <p style={{ fontSize: 12, color: '#989BA2', margin: '4px 0 0' }}>알림 설정에서 언제든 바꿀 수 있어요</p>
      </div>
    </div>
  );
}
