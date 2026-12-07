'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ChevronLeft } from 'lucide-react';
import toast from 'react-hot-toast';
import apiClient from '@/lib/axios';
import { useAuthStore } from '@/store/auth.store';
import { useLoginSheet } from '@/store/loginSheet.store';
import { AuditionDetail, AuditionEntry, dday, fmtDay, fmtShort, won } from '@/lib/audition';
import EntrySheet, { Avatar } from '@/components/audition/EntrySheet';

type Sort = 'reviews' | 'fee' | 'recent';
const SORTS: { value: Sort; label: string }[] = [
  { value: 'reviews', label: '후기 많은 순' },
  { value: 'fee', label: '비용 낮은 순' },
  { value: 'recent', label: '최근 등록 순' },
];

export default function AuditionPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const qc = useQueryClient();
  const { user } = useAuthStore();
  const [day, setDay] = useState('');
  const [sort, setSort] = useState<Sort>('reviews');
  const [sheet, setSheet] = useState(false);
  const [opening, setOpening] = useState('');

  const { data: a, isLoading, isError } = useQuery({
    queryKey: ['audition', id, user?.id ?? null],
    queryFn: () => apiClient.get<AuditionDetail>(`/auditions/${id}`).then((r) => r.data),
  });

  // 반주자들이 고른 리허설 날 모음 → "그날 되는 사람만" 거르기
  const days = useMemo(
    () => Array.from(new Set((a?.entries ?? []).flatMap((e) => e.rehearsalDates))).sort(),
    [a],
  );

  const list = useMemo(() => {
    const rows = (a?.entries ?? []).filter((e) => !day || e.rehearsalDates.includes(day));
    const by: Record<Sort, (x: AuditionEntry, y: AuditionEntry) => number> = {
      reviews: (x, y) => y.reviewCount - x.reviewCount || y.bookingCount - x.bookingCount,
      fee: (x, y) => x.fee - y.fee,
      recent: (x, y) => y.createdAt.localeCompare(x.createdAt),
    };
    return [...rows].sort(by[sort]);
  }, [a, day, sort]);

  // 공고 상세의 "반주 가능해요"로 들어오면(?entry=1) 등록 시트를 바로 엶
  const autoOpened = useRef(false);
  useEffect(() => {
    if (autoOpened.current || !a?.isOpen) return;
    if (new URLSearchParams(window.location.search).get('entry') !== '1') return;
    autoOpened.current = true;
    router.replace(`/auditions/${id}`, { scroll: false });
    if (!user) { useLoginSheet.getState().show('반주자로 등록하려면 로그인이 필요해요'); return; }
    setSheet(true);
  }, [a, user, id, router]);

  const openEntry = () => {
    if (!user) { useLoginSheet.getState().show('반주자로 등록하려면 로그인이 필요해요'); return; }
    setSheet(true);
  };

  const chat = async (e: AuditionEntry) => {
    if (!user) { useLoginSheet.getState().show('채팅하려면 로그인이 필요해요'); return; }
    setOpening(e.userId);
    try {
      const { data } = await apiClient.post<{ id: string }>('/chat/rooms', { receiverId: e.userId, auditionId: id });
      router.push(`/chat/${data.id}`);
    } catch (err: any) {
      toast.error(err?.response?.data?.message ?? '채팅방을 열 수 없어요. 다시 눌러 주세요.');
      setOpening('');
    }
  };

  if (isLoading) return <p style={{ padding: 40, textAlign: 'center', color: '#989BA2', fontSize: 14 }}>불러오는 중…</p>;
  if (isError || !a) {
    return (
      <div style={{ padding: '60px 20px', textAlign: 'center' }}>
        <p style={{ fontSize: 15, fontWeight: 700, color: '#171719' }}>오디션을 찾을 수 없어요</p>
        <button type="button" onClick={() => router.replace('/jobs?type=audition')} style={{ marginTop: 14, fontSize: 14, color: '#70737C', textDecoration: 'underline', background: 'none', border: 'none', cursor: 'pointer' }}>
          오디션 목록으로
        </button>
      </div>
    );
  }

  return (
    <div style={{ maxWidth: 720, margin: '0 auto', background: '#fff', minHeight: '100vh' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, height: 52, padding: '0 8px', borderBottom: '1px solid #F1F1F3' }}>
        <button type="button" aria-label="뒤로" onClick={() => (history.length > 1 ? router.back() : router.push('/jobs?type=audition'))} style={{ width: 40, height: 40, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'none', border: 'none', cursor: 'pointer' }}>
          <ChevronLeft size={24} color="#37383C" />
        </button>
        <b style={{ fontSize: 17, fontWeight: 800 }}>오디션</b>
        {!a.isPublic && <span style={{ fontSize: 12, fontWeight: 700, color: '#fff', background: '#70737C', borderRadius: 6, padding: '2px 7px' }}>비공개 (운영진만 보임)</span>}
      </div>

      {/* 오디션 정보 */}
      <section style={{ background: '#F7F7F8', padding: 16 }}>
        <div style={{ fontSize: 12.5, fontWeight: 600, color: '#70737C' }}>{a.org}</div>
        <h1 style={{ fontSize: 19, fontWeight: 800, color: '#171719', margin: '3px 0 0', lineHeight: 1.4 }}>{a.title}</h1>
        <dl style={{ margin: '10px 0 0', fontSize: 13.5, color: '#37383C', lineHeight: 1.8 }}>
          <Row k="오디션">{fmtDay(a.auditionDate)}{a.venue ? ` · ${a.venue}` : ''}</Row>
          {a.applyDeadline && <Row k="접수">~ {fmtDay(a.applyDeadline)} <b style={{ fontSize: 12 }}>{dday(a.applyDeadline)}</b></Row>}
          {a.parts && <Row k="파트">{a.parts}</Row>}
        </dl>
        {a.repertoire && (
          <p style={{ fontSize: 13.5, color: '#37383C', margin: '8px 0 0', lineHeight: 1.6, whiteSpace: 'pre-line' }}>
            <b>지정곡</b> {a.repertoire}
          </p>
        )}
        {a.officialUrl && (
          <a href={a.officialUrl} target="_blank" rel="noreferrer" style={{ display: 'inline-block', marginTop: 10, fontSize: 13, color: '#37383C', textDecoration: 'underline' }}>
            합창단 공식 공고 보기
          </a>
        )}
        {a.postId && (
          <Link href={`/jobs/${a.postId}`} style={{ display: 'inline-block', marginTop: 10, marginLeft: a.officialUrl ? 14 : 0, fontSize: 13, color: '#37383C', textDecoration: 'underline' }}>
            반모 공고 보기
          </Link>
        )}
        {a.isOpen && (
          <button
            type="button" onClick={openEntry}
            style={{
              width: '100%', height: 50, marginTop: 14, borderRadius: 14, cursor: 'pointer', fontSize: 15.5, fontWeight: 800,
              border: '1.5px solid #171719', background: a.myEntry ? '#fff' : '#171719', color: a.myEntry ? '#171719' : '#fff',
            }}
          >
            {a.myEntry ? '내 반주 등록 고치기' : '나도 이 오디션 반주 가요'}
          </button>
        )}
      </section>

      {!a.isOpen ? (
        <p style={{ padding: '40px 20px', textAlign: 'center', fontSize: 14, color: '#70737C', lineHeight: 1.6 }}>
          끝난 오디션이에요.<br />반주자 등록은 오디션이 끝나면 내려가요.
        </p>
      ) : (
        <section>
          <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', padding: '16px 16px 8px' }}>
            <b style={{ fontSize: 16, fontWeight: 800 }}>반주자 {a.entries.length}명</b>
            <select
              aria-label="정렬"
              value={sort}
              onChange={(e) => setSort(e.target.value as Sort)}
              style={{ fontSize: 13, color: '#70737C', border: 'none', background: 'transparent', cursor: 'pointer' }}
            >
              {SORTS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
            </select>
          </div>

          {days.length > 0 && (
            <div style={{ display: 'flex', gap: 6, padding: '0 16px 10px', overflowX: 'auto' }} className="scrollbar-none" role="group" aria-label="리허설 날짜로 거르기">
              {['', ...days].map((d) => {
                const on = day === d;
                return (
                  <button
                    key={d || 'all'} type="button" aria-pressed={on} onClick={() => setDay(d)}
                    style={{
                      height: 32, padding: '0 12px', borderRadius: 99, flexShrink: 0, cursor: 'pointer', fontSize: 13, fontWeight: 600, whiteSpace: 'nowrap',
                      border: `1px solid ${on ? '#171719' : '#E1E2E4'}`, background: on ? '#171719' : '#fff', color: on ? '#fff' : '#37383C',
                    }}
                  >
                    {d ? (on ? `${fmtDay(d)} 리허설 가능` : fmtShort(d)) : '리허설 날 전체'}
                  </button>
                );
              })}
            </div>
          )}

          {a.entries.length === 0 ? (
            <p style={{ padding: '36px 20px', textAlign: 'center', fontSize: 14, color: '#70737C', lineHeight: 1.6 }}>
              아직 등록한 반주자가 없어요.<br />반주자라면 먼저 등록해 보세요.
            </p>
          ) : list.length === 0 ? (
            <p style={{ padding: '36px 20px', textAlign: 'center', fontSize: 14, color: '#70737C' }}>그날 리허설 되는 반주자가 없어요.</p>
          ) : (
            list.map((e) => {
              const me = e.userId === user?.id;
              return (
                <article key={e.id} style={{ display: 'flex', gap: 12, padding: '14px 16px', borderTop: '1px solid #F1F1F3' }}>
                  <a href={`/profile/${e.userId}`} aria-label={`${e.user.nickname ?? '반주자'} 프로필`}>
                    <Avatar src={e.user.profileImage} name={e.user.nickname} />
                  </a>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                      <a href={`/profile/${e.userId}`} style={{ fontSize: 15, fontWeight: 800, color: '#171719' }}>{e.user.nickname ?? '반주자'}</a>
                      {e.playedBefore && <Badge>이 합창단 반주 경험</Badge>}
                      {me && <Badge dark>내 등록</Badge>}
                    </div>
                    <div style={{ fontSize: 12, color: '#70737C', marginTop: 2 }}>
                      {[
                        e.reviewCount ? `후기 ${e.reviewCount}` : '후기 아직 없음',
                        e.bookingCount ? `반주 약속 ${e.bookingCount}번` : '',
                        e.user.region ?? '',
                      ].filter(Boolean).join(' · ')}
                    </div>
                    <div style={{ fontSize: 14, fontWeight: 800, color: '#171719', marginTop: 6 }}>
                      {won(e.fee)} <span style={{ fontSize: 12, fontWeight: 500, color: '#70737C' }}>{e.feeNote}</span>
                    </div>
                    <div style={{ fontSize: 12.5, color: '#37383C', marginTop: 3 }}>
                      <span style={{ color: '#989BA2' }}>리허설 </span>
                      {e.rehearsalDates.length ? e.rehearsalDates.map(fmtShort).join(' · ') : '날짜 협의'}
                    </div>
                    {e.message && <p style={{ fontSize: 12.5, color: '#70737C', margin: '4px 0 0', wordBreak: 'keep-all' }}>“{e.message}”</p>}
                  </div>
                  {!me && (
                    <button
                      type="button" onClick={() => chat(e)} disabled={opening === e.userId}
                      style={{ alignSelf: 'center', height: 36, padding: '0 14px', borderRadius: 10, border: '1px solid #171719', background: '#fff', fontSize: 13.5, fontWeight: 700, cursor: 'pointer', flexShrink: 0 }}
                    >
                      {opening === e.userId ? '여는 중' : '채팅'}
                    </button>
                  )}
                </article>
              );
            })
          )}
        </section>
      )}

      {sheet && (
        <EntrySheet
          audition={a}
          onClose={() => setSheet(false)}
          onSaved={() => {
            setSheet(false);
            qc.invalidateQueries({ queryKey: ['audition', id] });
            qc.invalidateQueries({ queryKey: ['auditions'] });
            // 공고 상세의 "이 오디션 반주자 N명" 카드도 새로
            qc.invalidateQueries({ queryKey: ['postAudition'] });
          }}
        />
      )}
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

function Badge({ children, dark }: { children: React.ReactNode; dark?: boolean }) {
  return (
    <span style={{
      fontSize: 11, fontWeight: 700, borderRadius: 5, padding: '2px 6px',
      background: dark ? '#171719' : '#F4F4F5', color: dark ? '#fff' : '#37383C',
    }}>
      {children}
    </span>
  );
}
