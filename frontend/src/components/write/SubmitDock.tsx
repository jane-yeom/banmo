'use client';

import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';

/**
 * 글쓰기 화면 아래에 고정되는 큰 등록 버튼.
 * - 글을 다 쓰고 엄지로 바로 누를 수 있게 화면 아래에 둠
 * - 키보드가 올라와 있으면 글을 가리지 않게 잠깐 숨김
 * - 버튼에 가려지지 않도록 같은 높이의 빈 공간도 함께 깔아 줌
 */
export default function SubmitDock({
  label, busyLabel, busy, onClick,
}: { label: string; busyLabel: string; busy: boolean; onClick: () => void }) {
  const keyboardOpen = useKeyboardOpen();

  return (
    <>
      <div aria-hidden="true" style={{ height: 'calc(env(safe-area-inset-bottom) + 92px)' }} />
      <div
        style={{
          position: 'fixed', left: 0, right: 0, bottom: 0, zIndex: 40,
          background: 'rgba(255,255,255,0.96)', borderTop: '1px solid #F1F2F4',
          WebkitBackdropFilter: 'blur(12px)', backdropFilter: 'blur(12px)',
          padding: '12px 16px calc(env(safe-area-inset-bottom) + 12px)',
          transform: keyboardOpen ? 'translateY(110%)' : 'none',
          visibility: keyboardOpen ? 'hidden' : 'visible',
          transition: 'transform .2s ease, visibility 0s linear ' + (keyboardOpen ? '.2s' : '0s'),
        }}
      >
        <button
          type="button"
          onClick={onClick}
          disabled={busy}
          style={{
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            width: '100%', maxWidth: 568, height: 54, margin: '0 auto', borderRadius: 14, border: 'none',
            background: busy ? '#E1E2E4' : '#171719', color: busy ? '#989BA2' : '#FFFFFF',
            fontSize: 17, fontWeight: 700, cursor: busy ? 'not-allowed' : 'pointer',
          }}
        >
          {busy ? busyLabel : label}
        </button>
      </div>
    </>
  );
}

/** 휴대폰 키보드가 올라와 있는지 (보이는 화면 높이가 크게 줄었는지로 판단) */
function useKeyboardOpen() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const update = () => setOpen(window.innerHeight - vv.height > 120);
    update();
    vv.addEventListener('resize', update);
    return () => vv.removeEventListener('resize', update);
  }, []);
  return open;
}

/** 빈 필수 칸으로 화면을 옮기고 알려 줌 */
export function pointToField(id: string, message: string) {
  // 하단 등록 버튼에 가리지 않게 알림을 버튼 위로 띄움
  toast.error(message, { id: 'write-missing', style: { marginBottom: 'calc(env(safe-area-inset-bottom) + 80px)' } });
  const el = document.getElementById(id);
  if (!el) return;
  el.scrollIntoView({ block: 'center', behavior: 'smooth' });
  // 입력 칸이면 커서까지 (라디오 묶음 등은 첫 버튼에)
  const target = el.matches('input, textarea, select, button') ? el : el.querySelector<HTMLElement>('input, textarea, button');
  setTimeout(() => (target as HTMLElement | null)?.focus({ preventScroll: true }), 350);
}
