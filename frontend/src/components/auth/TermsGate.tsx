'use client';

import { useState } from 'react';
import { usePathname } from 'next/navigation';
import { Check } from 'lucide-react';
import toast from 'react-hot-toast';
import apiClient from '@/lib/axios';
import { useAuthStore } from '@/store/auth.store';

/** 가입 화면·약관 화면·운영진 화면에서는 띄우지 않음 */
const SKIP = ['/welcome', '/terms', '/privacy', '/admin', '/auth', '/login'];

/** 약관 동의 기록이 없는 회원인지 (가입 중 환영 화면을 건너뛴 사람, 기록 기능 전에 가입한 사람) */
export function needsTermsAgreement(user: { termsAgreedAt?: string | null; role?: string } | null) {
  return !!user && user.termsAgreedAt === null && user.role !== 'ADMIN';
}

/**
 * 약관 동의 기록이 없는 회원에게 한 번 동의를 받는 시트.
 * 동의 전에는 닫을 수 없음 (필수 동의).
 */
export default function TermsGate() {
  const pathname = usePathname() ?? '';
  const { user, accessToken, isRestoring, setAuth } = useAuthStore();
  const [terms, setTerms] = useState(false);
  const [privacy, setPrivacy] = useState(false);
  const [busy, setBusy] = useState(false);

  if (isRestoring || !needsTermsAgreement(user) || SKIP.some((p) => pathname.startsWith(p))) return null;

  const all = terms && privacy;
  const agree = async () => {
    if (!all || !user || !accessToken) return;
    setBusy(true);
    try {
      const { data } = await apiClient.post<{ termsAgreedAt: string }>('/users/me/agree-terms');
      setAuth({ ...user, termsAgreedAt: data.termsAgreedAt }, accessToken);
    } catch {
      toast.error('동의를 저장하지 못했어요. 잠시 뒤 다시 눌러 주세요.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 310 }}>
      <div style={{ position: 'absolute', inset: 0, background: 'rgba(23,23,25,0.42)' }} />
      <div
        role="dialog"
        aria-label="약관 동의"
        style={{
          position: 'absolute', left: 0, right: 0, bottom: 0, maxWidth: 560, margin: '0 auto',
          background: '#fff', borderRadius: '24px 24px 0 0',
          padding: '22px 20px calc(env(safe-area-inset-bottom) + 20px)',
        }}
      >
        <h2 style={{ fontSize: 19, fontWeight: 800, color: '#171719', margin: 0 }}>약관에 동의해 주세요</h2>
        <p style={{ fontSize: 13.5, color: '#70737C', lineHeight: 1.6, margin: '6px 0 16px' }}>
          반모를 계속 쓰려면 한 번만 동의가 필요해요.
        </p>

        <button
          type="button"
          onClick={() => { const v = !all; setTerms(v); setPrivacy(v); }}
          style={{
            width: '100%', height: 52, borderRadius: 12, border: '1px solid #E1E2E4', background: all ? '#F7F7F8' : '#fff',
            display: 'flex', alignItems: 'center', gap: 10, padding: '0 14px', cursor: 'pointer',
            fontSize: 15, fontWeight: 700, color: '#171719',
          }}
        >
          <Box on={all} /> 모두 동의
        </button>
        <Item on={terms} onToggle={() => setTerms(!terms)} label="이용약관 동의" href="/terms" />
        <Item on={privacy} onToggle={() => setPrivacy(!privacy)} label="개인정보 수집·이용 동의" href="/privacy" />

        <button
          type="button"
          onClick={agree}
          disabled={!all || busy}
          style={{
            width: '100%', height: 54, marginTop: 16, borderRadius: 14, border: 'none',
            background: all && !busy ? '#171719' : '#E1E2E4', color: all && !busy ? '#fff' : '#989BA2',
            fontSize: 17, fontWeight: 700, cursor: all && !busy ? 'pointer' : 'not-allowed',
          }}
        >
          {busy ? '저장하는 중…' : '동의하고 계속하기'}
        </button>
      </div>
    </div>
  );
}

function Box({ on }: { on: boolean }) {
  return (
    <span style={{
      width: 22, height: 22, borderRadius: 6, flexShrink: 0,
      border: `1.5px solid ${on ? '#171719' : '#C2C4C8'}`, background: on ? '#171719' : '#fff',
      display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
    }}>
      {on && <Check size={15} color="#fff" strokeWidth={3} />}
    </span>
  );
}

function Item({ on, onToggle, label, href }: { on: boolean; onToggle: () => void; label: string; href: string }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', height: 44, padding: '0 14px' }}>
      <button
        type="button"
        onClick={onToggle}
        aria-pressed={on}
        style={{ flex: 1, display: 'flex', alignItems: 'center', gap: 10, background: 'none', border: 'none', padding: 0, cursor: 'pointer', fontSize: 14, color: '#37383C', textAlign: 'left' }}
      >
        <Box on={on} /> <b style={{ fontWeight: 600 }}>[필수]</b> {label}
      </button>
      <a href={href} target="_blank" rel="noreferrer" style={{ fontSize: 12.5, color: '#989BA2', textDecoration: 'underline' }}>보기</a>
    </div>
  );
}
