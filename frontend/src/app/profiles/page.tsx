'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { MapPin, Search } from 'lucide-react';
import SubHeader from '@/components/layout/SubHeader';
import apiClient from '@/lib/axios';
import { StaffBadge, GradeText } from '@/components/common/GradeStaff';

type PublicProfile = {
  id: string;
  nickname: string | null;
  bio: string | null;
  region: string | null;
  instruments: string[] | null;
  noteGrade?: string;
  trustScore?: number;
};

/** 공개 프로필 목록 — 홈 '프로필' 더보기에서 들어옴 */
export default function ProfilesPage() {
  const [instrument, setInstrument] = useState('');
  const [keyword, setKeyword] = useState('');

  const { data: profiles = [], isLoading } = useQuery({
    queryKey: ['publicProfiles', 100],
    queryFn: () => apiClient.get<PublicProfile[]>('/users/public', { params: { limit: 100 } }).then((r) => r.data),
  });

  // 목록에 있는 악기만 칩으로 (많은 순)
  const instrumentChips = useMemo(() => {
    const count = new Map<string, number>();
    profiles.forEach((p) => (p.instruments ?? []).forEach((i) => count.set(i, (count.get(i) ?? 0) + 1)));
    return Array.from(count.entries()).sort((a, b) => b[1] - a[1]).map(([name]) => name).slice(0, 12);
  }, [profiles]);

  const shown = useMemo(() => {
    const q = keyword.trim();
    return profiles.filter((p) => {
      if (instrument && !(p.instruments ?? []).includes(instrument)) return false;
      if (!q) return true;
      return [p.nickname, p.region, p.bio, ...(p.instruments ?? [])].some((v) => v?.includes(q));
    });
  }, [profiles, instrument, keyword]);

  const chip = (active: boolean) => ({
    flexShrink: 0, padding: '7px 13px', borderRadius: 999, fontSize: 13, cursor: 'pointer',
    border: `1px solid ${active ? '#171719' : '#EAEBEC'}`,
    background: active ? '#171719' : 'white', color: active ? 'white' : '#46474C',
    fontWeight: active ? 700 : 500,
  });

  return (
    <>
      <SubHeader title="프로필" />
      <div style={{ maxWidth: 640, margin: '0 auto', padding: '12px 16px 40px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, background: '#F7F7F8', borderRadius: 12, padding: '10px 12px', marginBottom: 12 }}>
          <Search size={16} color="#989BA2" />
          <input
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            placeholder="이름, 지역, 악기로 찾기"
            style={{ flex: 1, border: 'none', background: 'transparent', outline: 'none', fontSize: 14 }}
          />
        </div>

        {instrumentChips.length > 0 && (
          <div style={{ display: 'flex', gap: 6, overflowX: 'auto', marginBottom: 14, paddingBottom: 2 }}>
            <button type="button" style={chip(!instrument)} onClick={() => setInstrument('')}>전체</button>
            {instrumentChips.map((name) => (
              <button key={name} type="button" style={chip(instrument === name)} onClick={() => setInstrument(name === instrument ? '' : name)}>
                {name}
              </button>
            ))}
          </div>
        )}

        {isLoading ? (
          Array.from({ length: 5 }).map((_, i) => (
            <div key={i} style={{ height: 76, borderRadius: 12, background: '#F7F7F8', marginBottom: 10 }} />
          ))
        ) : shown.length === 0 ? (
          <p style={{ textAlign: 'center', color: '#989BA2', fontSize: 14, padding: '48px 0' }}>
            {profiles.length === 0 ? '아직 공개된 프로필이 없어요.' : '조건에 맞는 프로필이 없어요.'}
          </p>
        ) : (
          shown.map((p) => {
            const instruments = p.instruments ?? [];
            return (
              <Link key={p.id} href={`/profile/${p.id}`} style={{ textDecoration: 'none' }}>
                <div style={{ display: 'flex', gap: 12, alignItems: 'center', padding: '14px 4px', borderBottom: '1px solid #F4F4F5' }}>
                  <div style={{ width: 48, height: 48, borderRadius: '50%', overflow: 'hidden', flexShrink: 0, background: '#F4F4F5', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <StaffBadge grade={p.noteGrade} score={p.trustScore} size={48} />
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 2 }}>
                      <span style={{ fontSize: 15, fontWeight: 700, color: '#171719', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {p.nickname ?? '익명'}
                      </span>
                      <GradeText grade={p.noteGrade} score={p.trustScore} style={{ fontSize: 12 }} />
                    </div>
                    <div style={{ fontSize: 12, color: '#6B7280', display: 'flex', alignItems: 'center', gap: 6, overflow: 'hidden', whiteSpace: 'nowrap' }}>
                      {instruments.length > 0 && <span>{instruments.slice(0, 3).join(' · ')}</span>}
                      {p.region && <span style={{ display: 'inline-flex', alignItems: 'center', gap: 2, color: '#9CA3AF' }}><MapPin size={11} />{p.region}</span>}
                    </div>
                    {p.bio && (
                      <div style={{ fontSize: 12, color: '#989BA2', marginTop: 3, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.bio}</div>
                    )}
                  </div>
                </div>
              </Link>
            );
          })
        )}
      </div>
    </>
  );
}
