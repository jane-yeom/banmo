'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Check, ChevronDown } from 'lucide-react';
import { useEscape } from '@/hooks/useEscape';

export type WriteKind =
  | 'offer' | 'seek'
  | 'lounge' | 'worry'
  | 'concert' | 'space' | 'contest';

type KindItem = { kind: WriteKind; label: string; desc: string; href: string };

/** 글 종류 → 글쓰기 주소. 하나의 글쓰기 화면처럼 위에서 바꿔 가며 씀 */
export const WRITE_KINDS: { group: string; items: KindItem[] }[] = [
  {
    group: '공고',
    items: [
      { kind: 'offer', label: '모집중이에요', desc: '반주자·레슨 선생님을 구해요', href: '/write/jobs?type=offer' },
      { kind: 'seek', label: '일자리구해요', desc: '반주·레슨 일을 찾고 있어요', href: '/write/jobs?type=seek' },
    ],
  },
  {
    group: '커뮤니티',
    items: [
      { kind: 'lounge', label: '라운지', desc: '음악인끼리 자유롭게', href: '/write/board?type=FREE' },
      { kind: 'worry', label: '고민상담소', desc: '익명으로 털어놓기', href: '/write/board?type=ANONYMOUS' },
    ],
  },
  {
    group: '공연·연습실',
    items: [
      { kind: 'concert', label: '공연', desc: '연주회·공연 홍보', href: '/write/promo?category=PROMO_CONCERT' },
      { kind: 'space', label: '연습실', desc: '연습실·공연장 대여', href: '/write/promo?category=PROMO_SPACE' },
      { kind: 'contest', label: '콩쿨', desc: '콩쿨·오디션 안내', href: '/write/promo?category=PROMO_CONTEST' },
    ],
  },
];

/** + 버튼으로 처음 들어올 때 기본 글 종류 */
export const DEFAULT_WRITE_HREF = WRITE_KINDS[0].items[0].href;

const ALL = WRITE_KINDS.flatMap((g) => g.items);

/**
 * 글쓰기 맨 위 "글 종류" 한 줄. 누르면 아래에서 7가지 종류가 설명과 함께 올라옴.
 * 공고·커뮤니티·공연 글쓰기는 각각 다른 화면이지만, 여기서 바꾸면 한 화면처럼 넘어감.
 */
export default function WriteKindBar({ current }: { current: WriteKind }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  useEscape(close, open);
  const now = ALL.find((k) => k.kind === current) ?? ALL[0];

  const pick = (it: KindItem) => {
    setOpen(false);
    if (it.kind !== current) router.replace(it.href);
  };

  return (
    <div style={{ padding: '16px 16px 4px' }}>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        aria-label={`글 종류: ${now.label}, 바꾸기`}
        style={{
          width: '100%', height: 58, borderRadius: 14, border: '1.5px solid #171719', background: '#fff',
          display: 'flex', alignItems: 'center', gap: 10, padding: '0 12px 0 16px', cursor: 'pointer', textAlign: 'left',
        }}
      >
        <span style={{ flex: 1, minWidth: 0 }}>
          <span style={{ display: 'block', fontSize: 11.5, fontWeight: 600, color: '#989BA2' }}>글 종류</span>
          <span style={{ display: 'block', fontSize: 16, fontWeight: 800, color: '#171719', marginTop: 1 }}>{now.label}</span>
        </span>
        <span style={{
          display: 'inline-flex', alignItems: 'center', gap: 2, height: 32, padding: '0 10px 0 12px', borderRadius: 99,
          background: '#F4F4F5', fontSize: 13, fontWeight: 700, color: '#37383C', flexShrink: 0,
        }}>
          바꾸기 <ChevronDown size={15} />
        </span>
      </button>

      {open && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 160 }}>
          <div onClick={close} style={{ position: 'absolute', inset: 0, background: 'rgba(23,23,25,0.42)' }} />
          <div
            role="dialog"
            aria-label="글 종류 고르기"
            style={{
              position: 'absolute', left: 0, right: 0, bottom: 0, maxWidth: 560, margin: '0 auto', maxHeight: '88%', overflowY: 'auto',
              background: '#fff', borderRadius: '24px 24px 0 0', padding: '10px 16px calc(env(safe-area-inset-bottom) + 16px)',
            }}
          >
            <div style={{ width: 40, height: 5, borderRadius: 3, background: '#E1E2E4', margin: '0 auto 14px' }} />
            <h2 style={{ fontSize: 18, fontWeight: 800, color: '#171719', margin: '0 4px 4px' }}>어떤 글을 쓸까요?</h2>
            <div role="radiogroup" aria-label="글 종류">
              {WRITE_KINDS.map((g) => (
                <div key={g.group}>
                  <div style={{ fontSize: 12, fontWeight: 700, color: '#989BA2', margin: '14px 4px 4px' }}>{g.group}</div>
                  {g.items.map((it) => {
                    const on = it.kind === current;
                    return (
                      <button
                        key={it.kind}
                        type="button"
                        role="radio"
                        aria-checked={on}
                        onClick={() => pick(it)}
                        style={{
                          width: '100%', minHeight: 56, display: 'flex', alignItems: 'center', gap: 12, padding: '8px 12px',
                          borderRadius: 12, border: 'none', background: on ? '#F7F7F8' : 'transparent', cursor: 'pointer', textAlign: 'left',
                        }}
                      >
                        <span style={{ flex: 1 }}>
                          <span style={{ display: 'block', fontSize: 15.5, fontWeight: 700, color: '#171719' }}>{it.label}</span>
                          <span style={{ display: 'block', fontSize: 12.5, color: '#70737C', marginTop: 2 }}>{it.desc}</span>
                        </span>
                        {on && <Check size={20} strokeWidth={2.6} color="#171719" />}
                      </button>
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
