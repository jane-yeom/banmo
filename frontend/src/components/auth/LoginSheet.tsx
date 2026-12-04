'use client';

import { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { kakaoLogin } from '@/lib/kakao';
import { useLoginSheet } from '@/store/loginSheet.store';
import { useAuthStore } from '@/store/auth.store';
import DevLoginList, { DEV_LOGIN_ON } from './DevLoginList';

interface PanelProps {
  open: boolean;
  title?: string | null;
  onClose: () => void;
  onLogin: () => void;
  /** 뒤 화면이 없는 /login 페이지용: 배경을 밝은 회색으로 */
  standalone?: boolean;
  /** 개발용 바로 로그인 뒤 할 일 (기본: 닫기) */
  onDevLoggedIn?: () => void;
}

/**
 * 아래에서 올라오는 로그인 시트.
 * X · "다음에 할게요" · 바깥 누르기 · 아래로 내리기 · Esc 로 닫힘.
 */
export function LoginSheetPanel({ open, title, onClose, onLogin, standalone, onDevLoggedIn }: PanelProps) {
  const [drag, setDrag] = useState(0);
  const startY = useRef<number | null>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    requestAnimationFrame(() => closeRef.current?.focus({ preventScroll: true }));
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);

  const onTouchStart = (e: React.TouchEvent) => { startY.current = e.touches[0].clientY; };
  const onTouchMove = (e: React.TouchEvent) => {
    if (startY.current === null) return;
    setDrag(Math.max(0, e.touches[0].clientY - startY.current));
  };
  const onTouchEnd = () => {
    if (drag > 90) onClose();
    startY.current = null;
    setDrag(0);
  };

  return (
    <>
      <div
        className={`loginsheet-dim${open ? ' open' : ''}${standalone ? ' standalone' : ''}`}
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        className={`loginsheet${open ? ' open' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="loginsheet-title"
        aria-hidden={!open}
        style={drag ? { transform: `translateY(${drag}px)`, transition: 'none' } : undefined}
        onTouchStart={onTouchStart}
        onTouchMove={onTouchMove}
        onTouchEnd={onTouchEnd}
      >
        <div className="loginsheet-grab" />
        <button ref={closeRef} type="button" className="loginsheet-x" onClick={onClose} aria-label="닫기">
          <X size={20} strokeWidth={2} color="#171719" />
        </button>

        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/banmo-logo.png" alt="반모" style={{ height: 64, width: 'auto', display: 'block', margin: '14px auto 0' }} />
        <h2 id="loginsheet-title" style={{
          fontSize: 19, fontWeight: 700, color: '#171719', textAlign: 'center',
          margin: '10px 0 0', wordBreak: 'keep-all', lineHeight: 1.4,
        }}>
          {title || '반모에 오신 걸 환영해요'}
        </h2>
        <p style={{ fontSize: 13, color: '#70737C', textAlign: 'center', margin: '6px 0 0', lineHeight: 1.6 }}>
          카카오로 1초면 시작할 수 있어요
        </p>

        <button type="button" onClick={onLogin} style={{
          width: '100%', height: 54, borderRadius: 14, marginTop: 22,
          background: '#FEE500', color: '#191600', border: 'none',
          fontSize: 16, fontWeight: 700, cursor: 'pointer',
          display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
        }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="https://developers.kakao.com/assets/img/about/logos/kakaolink/kakaolink_btn_small.png" alt="" width={20} height={20} />
          카카오로 1초 로그인
        </button>
        <button type="button" onClick={onClose} style={{
          display: 'block', margin: '14px auto 0', padding: '6px 10px',
          fontSize: 14, color: '#70737C', background: 'none', border: 'none', cursor: 'pointer',
          textDecoration: 'underline', textUnderlineOffset: 3,
        }}>
          다음에 할게요
        </button>
        {DEV_LOGIN_ON && <DevLoginList active={open} onDone={onDevLoggedIn ?? onClose} />}
        <p style={{ fontSize: 11, color: '#989BA2', textAlign: 'center', margin: '12px 0 0', lineHeight: 1.6 }}>
          로그인 시 <a href="/terms" style={{ color: '#70737C' }}>이용약관</a> 및{' '}
          <a href="/privacy" style={{ color: '#70737C' }}>개인정보처리방침</a>에 동의하게 됩니다
        </p>
      </div>

      <style jsx global>{`
        .loginsheet-dim {
          position: fixed; inset: 0; z-index: 200;
          background: rgba(23, 23, 25, 0.36);
          opacity: 0; pointer-events: none; transition: opacity .2s ease;
        }
        .loginsheet-dim.standalone { background: #F7F7F8; }
        .loginsheet-dim.open { opacity: 1; pointer-events: auto; }
        .loginsheet {
          position: fixed; z-index: 201; background: #fff;
          left: 0; right: 0; bottom: 0; margin: 0 auto; max-width: 480px;
          max-height: calc(100dvh - 40px); overflow-y: auto;
          border-radius: 26px 26px 0 0;
          padding: 10px 22px calc(env(safe-area-inset-bottom) + 26px);
          box-shadow: 0 -8px 30px rgba(0, 0, 0, 0.12);
          transform: translateY(100%); visibility: hidden;
          transition: transform .28s cubic-bezier(.2, .8, .2, 1), visibility 0s linear .28s;
        }
        .loginsheet.open { transform: translateY(0); visibility: visible; transition: transform .28s cubic-bezier(.2, .8, .2, 1); }
        .loginsheet-grab { width: 38px; height: 5px; border-radius: 3px; background: #D7D8DB; margin: 0 auto 6px; }
        .loginsheet-x {
          position: absolute; right: 12px; top: 12px; width: 38px; height: 38px; border-radius: 19px;
          display: grid; place-items: center; background: none; border: none; cursor: pointer;
        }
        .loginsheet-x:hover { background: #F4F4F5; }
        @media (min-width: 768px) {
          .loginsheet {
            bottom: 50%; border-radius: 24px; max-width: 400px;
            padding: 22px 26px 26px;
            transform: translate(0, calc(50% + 12px)); opacity: 0;
            transition: transform .2s ease, opacity .2s ease, visibility 0s linear .2s;
          }
          .loginsheet.open { transform: translate(0, 50%); opacity: 1; transition: transform .2s ease, opacity .2s ease; }
          .loginsheet-grab { display: none; }
        }
      `}</style>
    </>
  );
}

/** 어느 화면에서든 useLoginSheet().show(이유) 로 띄우는 전역 로그인 시트 */
export default function LoginSheet() {
  const { open, reason, returnTo, hide } = useLoginSheet();
  const isLoggedIn = useAuthStore((s) => s.isLoggedIn);

  // 로그인되면(다른 탭 등) 자동으로 닫음
  useEffect(() => { if (isLoggedIn && open) hide(); }, [isLoggedIn, open, hide]);

  // 한 번도 안 열었으면 그리지 않음: 시트 CSS는 화면 준비 뒤에 붙어서,
  // 미리 그려 두면 페이지를 열 때마다 시트가 잠깐 비쳤다가 내려감
  const [everOpened, setEverOpened] = useState(false);
  const [shown, setShown] = useState(false);
  useEffect(() => {
    if (!open) { setShown(false); return; }
    setEverOpened(true);
    // 그린 다음 프레임에 열어야 아래에서 올라오는 움직임이 보임
    let id2 = 0;
    const id1 = requestAnimationFrame(() => { id2 = requestAnimationFrame(() => setShown(true)); });
    return () => { cancelAnimationFrame(id1); cancelAnimationFrame(id2); };
  }, [open]);
  if (!everOpened) return null;

  return (
    <LoginSheetPanel
      open={shown}
      title={reason}
      onClose={hide}
      onLogin={() => kakaoLogin(returnTo ?? undefined)}
    />
  );
}
