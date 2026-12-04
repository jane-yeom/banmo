'use client';

import { useState } from 'react';
import { Check, ChevronDown, X } from 'lucide-react';
import { useEscape } from '@/hooks/useEscape';
import type { JobCategory } from '@/constants/jobCategories';

/**
 * 세부 분류 고르기: 드롭다운처럼 생긴 칸 하나 → 누르면 아래에서 시트가 올라옴.
 * 묶음(연주·반주 / 가르치기)과 한 줄 설명을 같이 보여 주고, 고르면 바로 닫힘.
 */
export default function CategorySheetField({
  id,
  value,
  options,
  onChange,
  title = '세부 분류',
}: {
  id?: string;
  value: string;
  options: JobCategory[];
  onChange: (value: string) => void;
  title?: string;
}) {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  useEscape(close, open);

  const picked = options.find((o) => o.value === value);

  // 묶음 순서는 처음 나온 순서 그대로, 묶음 없는 항목(기타)은 맨 아래
  const groups: { name: string; items: JobCategory[] }[] = [];
  options.forEach((o) => {
    const name = o.group ?? '';
    let g = groups.find((x) => x.name === name);
    if (!g) { g = { name, items: [] }; groups.push(g); }
    g.items.push(o);
  });
  groups.sort((a, b) => (a.name === '' ? 1 : 0) - (b.name === '' ? 1 : 0));

  const pick = (v: string) => {
    onChange(v);
    setOpen(false);
  };

  return (
    <>
      <button
        id={id}
        type="button"
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        aria-label={`${title}: ${picked ? picked.label : '선택'}`}
        style={{
          width: '100%', height: 54, borderRadius: 14, background: '#fff', cursor: 'pointer', textAlign: 'left',
          border: picked ? '1.5px solid #171719' : '1px solid #E1E2E4',
          display: 'flex', alignItems: 'center', gap: 10, padding: '0 14px 0 16px',
        }}
      >
        <span style={{
          flex: 1, minWidth: 0, fontSize: 16, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
          fontWeight: picked ? 700 : 500, color: picked ? '#171719' : '#989BA2',
        }}>
          {picked ? picked.label : '선택'}
        </span>
        {picked?.desc && (
          <span style={{ fontSize: 12.5, color: '#989BA2', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: '50%' }}>
            {picked.desc}
          </span>
        )}
        <ChevronDown size={18} color="#70737C" style={{ flexShrink: 0 }} />
      </button>

      {open && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 160 }}>
          <div onClick={close} style={{ position: 'absolute', inset: 0, background: 'rgba(23,23,25,0.42)' }} />
          <div
            role="dialog"
            aria-label={`${title} 고르기`}
            style={{
              position: 'absolute', left: 0, right: 0, bottom: 0, maxWidth: 560, margin: '0 auto', maxHeight: '88%', overflowY: 'auto',
              background: '#fff', borderRadius: '24px 24px 0 0', padding: '10px 16px calc(env(safe-area-inset-bottom) + 16px)',
            }}
          >
            <div style={{ width: 40, height: 5, borderRadius: 3, background: '#E1E2E4', margin: '0 auto 14px' }} />
            <div style={{ display: 'flex', alignItems: 'center', margin: '0 4px 4px' }}>
              <h2 style={{ flex: 1, fontSize: 18, fontWeight: 800, color: '#171719', margin: 0 }}>{title}</h2>
              <button type="button" onClick={close} aria-label="닫기"
                style={{ width: 36, height: 36, border: 'none', background: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <X size={22} color="#70737C" />
              </button>
            </div>
            <div role="radiogroup" aria-label={title}>
              {groups.map((g) => (
                <div key={g.name || 'etc'}>
                  {g.name
                    ? <div style={{ fontSize: 12, fontWeight: 700, color: '#989BA2', margin: '14px 4px 4px' }}>{g.name}</div>
                    : <div style={{ height: 1, background: '#F1F1F3', margin: '10px 4px 6px' }} />}
                  {g.items.map((it) => {
                    const on = it.value === value;
                    return (
                      <button
                        key={it.value}
                        type="button"
                        role="radio"
                        aria-checked={on}
                        onClick={() => pick(it.value)}
                        style={{
                          width: '100%', minHeight: it.desc ? 56 : 48, display: 'flex', alignItems: 'center', gap: 12, padding: '8px 12px',
                          borderRadius: 12, border: 'none', background: on ? '#F7F7F8' : 'transparent', cursor: 'pointer', textAlign: 'left',
                        }}
                      >
                        <span style={{ flex: 1 }}>
                          <span style={{ display: 'block', fontSize: 15.5, fontWeight: on ? 800 : 700, color: '#171719' }}>{it.label}</span>
                          {it.desc && <span style={{ display: 'block', fontSize: 12.5, color: '#70737C', marginTop: 2 }}>{it.desc}</span>}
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
    </>
  );
}
