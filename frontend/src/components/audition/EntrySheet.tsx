'use client';

import { useCallback, useState } from 'react';
import { Check } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import apiClient from '@/lib/axios';
import { useEscape } from '@/hooks/useEscape';
import { useAuthStore } from '@/store/auth.store';
import { AuditionDetail, FEE_NOTES, fmtDay, fmtShort, rehearsalWindow, weekday } from '@/lib/audition';

/** "이 오디션 반주 가요" 등록·수정 시트. 프로필은 자동으로 붙고 비용·리허설 날만 고름 */
export default function EntrySheet({
  audition, onClose, onSaved,
}: { audition: AuditionDetail; onClose: () => void; onSaved: () => void }) {
  const { user } = useAuthStore();
  const mine = audition.myEntry;
  // 지원자에게 보일 내 프로필 (악기·지역)
  const { data: profile } = useQuery({
    queryKey: ['profile', user?.id],
    queryFn: () => apiClient.get<{ instruments?: string[]; region?: string | null }>(`/users/${user!.id}`).then((r) => r.data),
    enabled: !!user,
  });
  const [fee, setFee] = useState(mine ? String(mine.fee) : '');
  const [feeNote, setFeeNote] = useState(mine?.feeNote ?? FEE_NOTES[0]);
  const [dates, setDates] = useState<string[]>(mine?.rehearsalDates ?? []);
  const [message, setMessage] = useState(mine?.message ?? '');
  const [playedBefore, setPlayedBefore] = useState(mine?.playedBefore ?? false);
  const [busy, setBusy] = useState(false);
  const close = useCallback(() => { if (!busy) onClose(); }, [busy, onClose]);
  useEscape(close);

  const days = rehearsalWindow(audition.auditionDate);
  const feeNum = Number(fee.replace(/[^0-9]/g, ''));
  const canSave = fee !== '' && feeNum >= 0 && !busy;
  const toggle = (d: string) => setDates((v) => (v.includes(d) ? v.filter((x) => x !== d) : [...v, d]));

  const save = async () => {
    if (!canSave) return;
    setBusy(true);
    try {
      await apiClient.put(`/auditions/${audition.id}/entries/me`, {
        fee: feeNum, feeNote, rehearsalDates: dates, message: message.trim() || undefined, playedBefore,
      });
      toast.success(mine ? '등록 내용을 고쳤어요' : '반주자로 등록했어요');
      onSaved();
    } catch (e: any) {
      toast.error(e?.response?.data?.message ?? '저장하지 못했어요. 다시 눌러 주세요.');
    } finally {
      setBusy(false);
    }
  };

  const cancel = async () => {
    if (!confirm('이 오디션 반주 등록을 내릴까요?')) return;
    setBusy(true);
    try {
      await apiClient.delete(`/auditions/${audition.id}/entries/me`);
      toast.success('등록을 내렸어요');
      onSaved();
    } catch {
      toast.error('내리지 못했어요. 다시 눌러 주세요.');
    } finally {
      setBusy(false);
    }
  };

  const label = (text: string, hint?: string) => (
    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, fontWeight: 700, color: '#37383C', margin: '18px 0 8px' }}>
      {text}{hint && <span style={{ fontWeight: 500, color: '#989BA2' }}>{hint}</span>}
    </div>
  );

  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 160 }}>
      <div onClick={close} style={{ position: 'absolute', inset: 0, background: 'rgba(23,23,25,0.42)' }} />
      <div
        role="dialog"
        aria-label="오디션 반주 등록"
        style={{
          position: 'absolute', left: 0, right: 0, bottom: 0, maxWidth: 560, margin: '0 auto', maxHeight: '92%', overflowY: 'auto',
          background: '#fff', borderRadius: '24px 24px 0 0', padding: '10px 18px calc(env(safe-area-inset-bottom) + 18px)',
        }}
      >
        <div style={{ width: 40, height: 5, borderRadius: 3, background: '#E1E2E4', margin: '0 auto 14px' }} />
        <h2 style={{ fontSize: 18, fontWeight: 800, color: '#171719', margin: 0 }}>
          {mine ? '반주 등록 고치기' : '이 오디션 반주 가요'}
        </h2>
        <p style={{ fontSize: 13, color: '#70737C', margin: '4px 0 0' }}>
          {audition.org} · {fmtDay(audition.auditionDate)}{audition.venue ? ` ${audition.venue}` : ''}
        </p>

        {label('내 프로필', '지원자에게 보여요')}
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, background: '#F7F7F8', borderRadius: 12, padding: 12 }}>
          <Avatar src={user?.profileImage} name={user?.nickname} />
          <div style={{ minWidth: 0, flex: 1 }}>
            <div style={{ fontSize: 14, fontWeight: 800, color: '#171719' }}>{user?.nickname ?? '나'}</div>
            <div style={{ fontSize: 12.5, color: '#70737C' }}>
              {[profile?.instruments?.slice(0, 2).join(' · '), profile?.region].filter(Boolean).join(' · ') || '악기·지역을 프로필에 적어 두면 더 잘 보여요'}
            </div>
          </div>
          <a href="/profile/edit" style={{ fontSize: 12.5, color: '#70737C', textDecoration: 'underline', flexShrink: 0 }}>수정</a>
        </div>

        {label('비용')}
        <div style={{ display: 'flex', alignItems: 'center', height: 48, border: '1px solid #E1E2E4', borderRadius: 12, padding: '0 14px' }}>
          <input
            inputMode="numeric"
            aria-label="비용 (원)"
            placeholder="150,000"
            value={fee === '' ? '' : feeNum.toLocaleString('ko-KR')}
            onChange={(e) => setFee(e.target.value.replace(/[^0-9]/g, ''))}
            style={{ flex: 1, minWidth: 0, border: 'none', outline: 'none', fontSize: 16, fontWeight: 700, color: '#171719', background: 'transparent' }}
          />
          <span style={{ fontSize: 15, color: '#37383C' }}>원</span>
        </div>
        <div style={{ display: 'flex', gap: 6, marginTop: 8, flexWrap: 'wrap' }}>
          {FEE_NOTES.map((n) => {
            const on = feeNote === n;
            return (
              <button
                key={n} type="button" aria-pressed={on} onClick={() => setFeeNote(n)}
                style={{
                  height: 32, padding: '0 12px', borderRadius: 99, cursor: 'pointer', fontSize: 12.5, fontWeight: 600,
                  border: `1px solid ${on ? '#171719' : '#E1E2E4'}`, background: on ? '#171719' : '#fff', color: on ? '#fff' : '#37383C',
                }}
              >
                {n}
              </button>
            );
          })}
        </div>

        {label('리허설 가능한 날', '여러 날 고를 수 있어요')}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 5 }}>
          {days.map((d) => {
            const on = dates.includes(d);
            const isAudition = d === audition.auditionDate;
            return (
              <button
                key={d} type="button" aria-pressed={on} onClick={() => toggle(d)}
                aria-label={`${fmtDay(d)}${isAudition ? ' 오디션 날' : ''}`}
                style={{
                  height: 44, borderRadius: 10, cursor: 'pointer', display: 'flex', flexDirection: 'column',
                  alignItems: 'center', justifyContent: 'center', gap: 1,
                  border: `1px ${isAudition && !on ? 'dashed' : 'solid'} ${on ? '#171719' : '#E1E2E4'}`,
                  background: on ? '#171719' : '#fff', color: on ? '#fff' : '#171719',
                }}
              >
                <span style={{ fontSize: 10, color: on ? '#C2C4C8' : '#989BA2' }}>{isAudition ? '오디션' : weekday(d)}</span>
                <span style={{ fontSize: 13, fontWeight: 700 }}>{fmtShort(d).split('/')[1]}</span>
              </button>
            );
          })}
        </div>
        <p style={{ fontSize: 12, color: '#989BA2', margin: '6px 0 0' }}>
          {dates.length ? `${dates.length}일 골랐어요` : '고르지 않으면 "리허설 날 협의"로 보여요'}
        </p>

        {label('한마디', '선택')}
        <textarea
          value={message}
          maxLength={100}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="예: 독일 가곡·오페라 아리아 반주 많이 했어요"
          style={{ width: '100%', height: 64, border: '1px solid #E1E2E4', borderRadius: 12, padding: '10px 14px', fontSize: 14, resize: 'none', outline: 'none' }}
        />

        <button
          type="button" aria-pressed={playedBefore} onClick={() => setPlayedBefore(!playedBefore)}
          style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 12, background: 'none', border: 'none', padding: 0, cursor: 'pointer', fontSize: 14, color: '#37383C' }}
        >
          <span style={{
            width: 22, height: 22, borderRadius: 6, display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
            border: `1.5px solid ${playedBefore ? '#171719' : '#C2C4C8'}`, background: playedBefore ? '#171719' : '#fff',
          }}>
            {playedBefore && <Check size={15} color="#fff" strokeWidth={3} />}
          </span>
          예전에 이 합창단 오디션에서 반주해 봤어요
        </button>

        <button
          type="button" onClick={save} disabled={!canSave}
          style={{
            width: '100%', height: 54, marginTop: 20, borderRadius: 14, border: 'none', fontSize: 17, fontWeight: 800,
            background: canSave ? '#171719' : '#E1E2E4', color: canSave ? '#fff' : '#989BA2', cursor: canSave ? 'pointer' : 'not-allowed',
          }}
        >
          {busy ? '저장하는 중…' : mine ? '고친 내용 저장' : '등록하기'}
        </button>
        {mine && (
          <button
            type="button" onClick={cancel} disabled={busy}
            style={{ width: '100%', height: 44, marginTop: 6, background: 'none', border: 'none', fontSize: 14, color: '#70737C', textDecoration: 'underline', cursor: 'pointer' }}
          >
            등록 내리기
          </button>
        )}
      </div>
    </div>
  );
}

export function Avatar({ src, name, size = 44 }: { src?: string | null; name?: string | null; size?: number }) {
  return src ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt="" style={{ width: size, height: size, borderRadius: '50%', objectFit: 'cover', flexShrink: 0 }} />
  ) : (
    <span style={{
      width: size, height: size, borderRadius: '50%', background: '#E1E2E4', flexShrink: 0, display: 'inline-flex',
      alignItems: 'center', justifyContent: 'center', fontWeight: 800, color: '#70737C', fontSize: size * 0.36,
    }}>
      {(name ?? '?').slice(0, 1)}
    </span>
  );
}
