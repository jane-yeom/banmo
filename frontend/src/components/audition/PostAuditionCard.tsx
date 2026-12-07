'use client';

import { useCallback, useState } from 'react';
import Link from 'next/link';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import apiClient from '@/lib/axios';
import { useEscape } from '@/hooks/useEscape';
import { useAuthStore } from '@/store/auth.store';
import { fmtDay, toYmd } from '@/lib/audition';
import { Avatar } from './EntrySheet';

type PostAudition = {
  id: string;
  org: string;
  auditionDate: string;
  isOpen: boolean;
  entryCount: number;
  preview: { id: string; nickname: string | null; profileImage: string | null }[];
  /** 보는 사람이 이미 반주자로 등록함 */
  mine: boolean;
};

/**
 * 외부 지원 링크 공고(예: 합창단 오디션)에 붙는 "반주자 찾기" 카드.
 * 글쓴이가 한 번 열면 오디션 반주자 찾기와 이어지고, 반주자는 등록·지원자는 골라서 채팅.
 */
export default function PostAuditionCard({ postId, postTitle, isOwner, isActive }: {
  postId: string; postTitle: string; isOwner: boolean; isActive: boolean;
}) {
  const [sheet, setSheet] = useState(false);
  const { user } = useAuthStore();
  const { data, isLoading } = useQuery({
    queryKey: ['postAudition', postId, user?.id ?? null],
    queryFn: () => apiClient.get<{ audition: PostAudition | null }>(`/auditions/by-post/${postId}`).then((r) => r.data.audition),
  });

  if (isLoading) return null;
  const a = data ?? null;
  if (!a && !(isOwner && isActive)) return null;

  const box = { border: '1px solid #EAEBEC', borderRadius: 16, padding: 16, marginBottom: 24, background: '#fff' } as const;
  const btn = (primary: boolean) => ({
    flex: 1, height: 44, borderRadius: 12, fontSize: 14.5, fontWeight: 800, cursor: 'pointer', textDecoration: 'none',
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    border: '1.5px solid #171719', background: primary ? '#171719' : '#fff', color: primary ? '#fff' : '#171719',
  });

  if (!a) {
    return (
      <>
        <section style={box}>
          <b style={{ fontSize: 15.5, fontWeight: 800, color: '#171719' }}>반주자 찾기</b>
          <p style={{ fontSize: 13.5, color: '#70737C', margin: '4px 0 14px', lineHeight: 1.55 }}>
            이 공고를 보고 지원하는 분들이 함께 갈 반주자를 반모에서 고를 수 있게 열어 두세요.
          </p>
          <button type="button" onClick={() => setSheet(true)} style={{ ...btn(true), width: '100%' }}>반주자 찾기 열기</button>
        </section>
        {sheet && <OpenSheet postId={postId} postTitle={postTitle} onClose={() => setSheet(false)} />}
      </>
    );
  }

  return (
    <section style={box}>
      <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 8 }}>
        <b style={{ fontSize: 15.5, fontWeight: 800, color: '#171719' }}>
          {a.entryCount > 0 ? `이 오디션 반주자 ${a.entryCount}명` : '이 오디션 반주자 찾기'}
        </b>
        <span style={{ fontSize: 12.5, color: '#989BA2', whiteSpace: 'nowrap' }}>{fmtDay(a.auditionDate)}</span>
      </div>

      {!a.isOpen ? (
        <p style={{ fontSize: 13.5, color: '#70737C', margin: '6px 0 0' }}>끝난 오디션이에요.</p>
      ) : (
        <>
          {a.entryCount > 0 ? (
            <div style={{ display: 'flex', alignItems: 'center', margin: '12px 0 14px' }}>
              {a.preview.map((u, i) => (
                <span key={u.id} style={{ marginLeft: i ? -8 : 0, border: '2px solid #fff', borderRadius: '50%', display: 'inline-flex' }}>
                  <Avatar src={u.profileImage} name={u.nickname} size={34} />
                </span>
              ))}
              <span style={{ fontSize: 13, color: '#70737C', marginLeft: 8 }}>비용·리허설 날을 보고 골라 채팅해요</span>
            </div>
          ) : (
            <p style={{ fontSize: 13.5, color: '#70737C', margin: '6px 0 14px', lineHeight: 1.55 }}>
              {isOwner
                ? '아직 등록한 반주자가 없어요. 반주자가 등록하면 여기에 보여요.'
                : '아직 등록한 반주자가 없어요. 이 오디션 반주를 할 수 있다면 먼저 등록해 보세요.'}
            </p>
          )}
          <div style={{ display: 'flex', gap: 8 }}>
            <Link href={`/auditions/${a.id}`} style={btn(isOwner || a.entryCount > 0)}>반주자 보기</Link>
            {!isOwner && (
              <Link href={`/auditions/${a.id}?entry=1`} style={btn(a.entryCount === 0 && !a.mine)}>
                {a.mine ? '내 등록 고치기' : '반주 가능해요'}
              </Link>
            )}
          </div>
        </>
      )}
    </section>
  );
}

/** 글쓴이: 단체 이름과 오디션 날만 받고 연다 */
function OpenSheet({ postId, postTitle, onClose }: { postId: string; postTitle: string; onClose: () => void }) {
  const qc = useQueryClient();
  const [org, setOrg] = useState('');
  const [date, setDate] = useState('');
  const [busy, setBusy] = useState(false);
  const close = useCallback(() => { if (!busy) onClose(); }, [busy, onClose]);
  useEscape(close);
  const today = toYmd(new Date());
  const canSave = org.trim() !== '' && date >= today && !busy;

  const save = async () => {
    if (!canSave) return;
    setBusy(true);
    try {
      await apiClient.post(`/auditions/from-post/${postId}`, { org: org.trim(), auditionDate: date });
      toast.success('반주자 찾기를 열었어요');
      qc.invalidateQueries({ queryKey: ['postAudition', postId] });
      qc.invalidateQueries({ queryKey: ['auditions'] });
      onClose();
    } catch (e: any) {
      toast.error(e?.response?.data?.message ?? '열지 못했어요. 다시 눌러 주세요.');
      setBusy(false);
    }
  };

  const label = (text: string) => (
    <div style={{ fontSize: 13, fontWeight: 700, color: '#37383C', margin: '18px 0 8px' }}>{text}</div>
  );
  const input = { width: '100%', height: 48, borderRadius: 12, border: '1px solid #E1E2E4', padding: '0 14px', fontSize: 15, outline: 'none', boxSizing: 'border-box' } as const;

  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 160 }}>
      <div onClick={close} style={{ position: 'absolute', inset: 0, background: 'rgba(23,23,25,0.42)' }} />
      <div
        role="dialog"
        aria-label="반주자 찾기 열기"
        style={{
          position: 'absolute', left: 0, right: 0, bottom: 0, maxWidth: 560, margin: '0 auto',
          background: '#fff', borderRadius: '24px 24px 0 0', padding: '10px 18px calc(env(safe-area-inset-bottom) + 18px)',
        }}
      >
        <div style={{ width: 40, height: 5, borderRadius: 3, background: '#E1E2E4', margin: '0 auto 14px' }} />
        <h2 style={{ fontSize: 18, fontWeight: 800, color: '#171719', margin: 0 }}>반주자 찾기 열기</h2>
        <p style={{ fontSize: 13, color: '#70737C', margin: '4px 0 0', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{postTitle}</p>

        {label('단체 이름')}
        <input value={org} onChange={(e) => setOrg(e.target.value)} maxLength={60} placeholder="예) 서울시합창단" style={input} />

        {label('오디션 날')}
        <input type="date" value={date} min={today} onChange={(e) => setDate(e.target.value)} style={input} />

        <p style={{ fontSize: 12.5, color: '#989BA2', margin: '12px 0 0', lineHeight: 1.5 }}>
          열면 오디션 목록에도 올라가고, 반주자들이 비용과 리허설 가능한 날을 등록해요.
        </p>
        <button
          type="button" onClick={save} disabled={!canSave}
          style={{
            width: '100%', height: 52, marginTop: 16, borderRadius: 14, border: 'none', fontSize: 16, fontWeight: 800,
            background: canSave ? '#171719' : '#E1E2E4', color: canSave ? '#fff' : '#989BA2', cursor: canSave ? 'pointer' : 'default',
          }}
        >
          {busy ? '여는 중…' : '열기'}
        </button>
      </div>
    </div>
  );
}
