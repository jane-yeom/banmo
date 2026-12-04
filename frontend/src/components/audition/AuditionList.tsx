'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { Audition, dday, daysLeft, fmtDay } from '@/lib/audition';
import EmptyState from '@/components/common/EmptyState';

/** 공고 화면 "오디션" 탭: 접수 중인 합창단 오디션 카드 */
export default function AuditionList({ auditions, loading }: { auditions: Audition[]; loading: boolean }) {
  const [region, setRegion] = useState('');
  const regions = useMemo(
    () => Array.from(new Set(auditions.map((a) => a.region).filter(Boolean) as string[])),
    [auditions],
  );
  const list = region ? auditions.filter((a) => a.region === region) : auditions;

  if (loading) return <p style={{ fontSize: 13, color: '#989BA2', padding: '24px 0', textAlign: 'center' }}>불러오는 중…</p>;
  if (!auditions.length) {
    return <EmptyState title="접수 중인 오디션이 없어요" sub="합창단 오디션이 열리면 여기에 모여요." />;
  }

  return (
    <div>
      {regions.length > 1 && (
        <div style={{ display: 'flex', gap: 6, marginBottom: 14, overflowX: 'auto' }} className="scrollbar-none">
          {['', ...regions].map((r) => {
            const on = region === r;
            return (
              <button
                key={r || 'all'}
                type="button"
                onClick={() => setRegion(r)}
                style={{
                  height: 32, padding: '0 14px', borderRadius: 99, flexShrink: 0, cursor: 'pointer',
                  border: `1px solid ${on ? '#171719' : '#E1E2E4'}`, background: on ? '#171719' : '#fff',
                  color: on ? '#fff' : '#37383C', fontSize: 13, fontWeight: 600,
                }}
              >
                {r || '전체'}
              </button>
            );
          })}
        </div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: 12 }}>
        {list.map((a) => {
          const due = a.applyDeadline ?? a.auditionDate;
          const soon = daysLeft(due) <= 7;
          return (
            <Link key={a.id} href={`/auditions/${a.id}`} style={{ display: 'block' }}>
              <article style={{ background: '#fff', border: '1px solid #E1E2E4', borderRadius: 16, padding: 16 }}>
                <div style={{ fontSize: 12.5, fontWeight: 600, color: '#70737C' }}>{a.org}</div>
                <h3 style={{ fontSize: 16.5, fontWeight: 800, color: '#171719', margin: '3px 0 0', lineHeight: 1.4 }}>{a.title}</h3>
                <dl style={{ margin: '10px 0 0', fontSize: 13, color: '#37383C', lineHeight: 1.75 }}>
                  {a.applyDeadline && <Row k="접수">~ {fmtDay(a.applyDeadline)}</Row>}
                  <Row k="오디션">{fmtDay(a.auditionDate)}{a.venue ? ` · ${a.venue}` : ''}</Row>
                  {a.parts && <Row k="파트">{a.parts}</Row>}
                </dl>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 12, paddingTop: 12, borderTop: '1px solid #F1F1F3' }}>
                  <span style={{
                    fontSize: 12, fontWeight: 800, borderRadius: 6, padding: '3px 7px',
                    background: soon ? '#171719' : '#F4F4F5', color: soon ? '#fff' : '#70737C',
                  }}>
                    {a.applyDeadline ? `접수 ${dday(due)}` : `오디션 ${dday(due)}`}
                  </span>
                  <span style={{ fontSize: 13.5, fontWeight: 700, color: '#171719' }}>
                    반주자 {a.entryCount}명 <span style={{ fontWeight: 500, color: '#70737C' }}>등록</span>
                  </span>
                </div>
              </article>
            </Link>
          );
        })}
      </div>
    </div>
  );
}

function Row({ k, children }: { k: string; children: React.ReactNode }) {
  return (
    <div style={{ display: 'flex' }}>
      <dt style={{ width: 52, flexShrink: 0, color: '#989BA2' }}>{k}</dt>
      <dd style={{ margin: 0, minWidth: 0 }}>{children}</dd>
    </div>
  );
}
