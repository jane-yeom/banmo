'use client';

import { useEffect, useState } from 'react';
import { X, Calendar, MapPin } from 'lucide-react';
import toast from 'react-hot-toast';
import {
  Booking, BookingInput, DEPOSIT_RATES, REHEARSALS, bookingApi, errorMessage, won,
} from './booking';
import { useEscape } from '@/hooks/useEscape';

export interface BookingPrefill {
  title?: string;
  location?: string;
  pay?: number;
  /** 반주하는 사람 기본값 */
  accompanistId?: string;
}

/** datetime-local 값 (내 시간대) */
function toLocalInput(d: Date) {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}

/**
 * 반주 약속 잡기 시트
 * - 수정 요청이면 이전 약속 내용으로 채워서 다시 보냄 (이전 약속은 '바뀜' 처리)
 */
export default function BookingSheet({
  open, roomId, myId, otherId, otherName, prefill, revising, onClose, onSent,
}: {
  open: boolean;
  roomId: string;
  myId: string;
  otherId: string;
  otherName: string;
  prefill?: BookingPrefill;
  revising?: Booking | null;
  onClose: () => void;
  onSent: (b: Booking) => void;
}) {
  const [title, setTitle] = useState('');
  const [when, setWhen] = useState('');
  const [location, setLocation] = useState('');
  const [rehearsal, setRehearsal] = useState('없음');
  const [customRehearsal, setCustomRehearsal] = useState('');
  const [pay, setPay] = useState('');
  const [depositRate, setDepositRate] = useState(20);
  const [accompanistId, setAccompanistId] = useState(otherId);
  const [busy, setBusy] = useState(false);
  useEscape(onClose, open);

  // 열 때마다 내용 채우기
  useEffect(() => {
    if (!open) return;
    if (revising) {
      setTitle(revising.title);
      setWhen(toLocalInput(new Date(revising.scheduledAt)));
      setLocation(revising.location);
      const known = REHEARSALS.includes(revising.rehearsal);
      setRehearsal(known ? revising.rehearsal : '직접 입력');
      setCustomRehearsal(known ? '' : revising.rehearsal);
      setPay(String(revising.pay));
      setDepositRate(revising.depositRate);
      setAccompanistId(revising.accompanistId);
    } else {
      setTitle(prefill?.title ?? '');
      setWhen('');
      setLocation(prefill?.location ?? '');
      setRehearsal('없음');
      setCustomRehearsal('');
      setPay(prefill?.pay ? String(prefill.pay) : '');
      setDepositRate(20);
      setAccompanistId(prefill?.accompanistId ?? otherId);
    }
  }, [open, revising, prefill, otherId]);

  if (!open) return null;

  const payNum = Number(pay.replace(/[^0-9]/g, '')) || 0;
  const deposit = Math.round((payNum * depositRate) / 100);
  const rehearsalValue = rehearsal === '직접 입력' ? customRehearsal.trim() : rehearsal;

  const submit = async () => {
    if (!title.trim()) return toast.error('무엇을 반주하는지 적어 주세요');
    if (!when) return toast.error('날짜와 시간을 골라 주세요');
    if (!location.trim()) return toast.error('장소를 적어 주세요');
    if (!rehearsalValue) return toast.error('리허설을 적어 주세요');
    if (!payNum) return toast.error('반주비를 적어 주세요');
    const input: BookingInput = {
      title: title.trim(),
      scheduledAt: new Date(when).toISOString(),
      location: location.trim(),
      rehearsal: rehearsalValue,
      pay: payNum,
      depositRate,
      accompanistId,
      replacesId: revising?.id,
    };
    setBusy(true);
    try {
      const b = await bookingApi.create(roomId, input);
      onSent(b);
      onClose();
    } catch (e) {
      toast.error(errorMessage(e, '약속을 보내지 못했어요'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 150 }}>
      <div onClick={onClose} style={{ position: 'absolute', inset: 0, background: 'rgba(23,23,25,0.42)' }} />
      <div
        role="dialog"
        aria-label="반주 약속 잡기"
        style={{
          position: 'absolute', left: 0, right: 0, bottom: 0, maxHeight: '90%', overflowY: 'auto',
          background: '#fff', borderRadius: '24px 24px 0 0', margin: '0 auto', maxWidth: 560,
          padding: '10px 18px calc(env(safe-area-inset-bottom) + 18px)',
        }}
      >
        <div style={{ width: 40, height: 5, borderRadius: 3, background: '#E1E2E4', margin: '0 auto 12px' }} />
        <div style={{ display: 'flex', alignItems: 'flex-start' }}>
          <div style={{ flex: 1 }}>
            <h2 style={{ fontSize: 19, fontWeight: 800, color: '#171719', margin: 0 }}>
              {revising ? '약속 수정해서 보내기' : '반주 약속 잡기'}
            </h2>
            <p style={{ fontSize: 12.5, color: '#70737C', margin: '4px 0 0' }}>
              보내면 상대가 확인하고 &apos;확정&apos;을 눌러요. 확정 전엔 언제든 고칠 수 있어요.
            </p>
          </div>
          <button type="button" onClick={onClose} aria-label="닫기" style={{ background: 'none', border: 'none', padding: 4, cursor: 'pointer' }}>
            <X size={22} color="#70737C" />
          </button>
        </div>

        <Label>반주하는 사람</Label>
        <div style={{ display: 'flex', gap: 6 }}>
          <Chip on={accompanistId === otherId} onClick={() => setAccompanistId(otherId)}>{otherName}</Chip>
          <Chip on={accompanistId === myId} onClick={() => setAccompanistId(myId)}>나</Chip>
        </div>

        <Label>무엇을</Label>
        <Input value={title} onChange={setTitle} placeholder="예) 성악 입시 실기 반주 · 슈베르트 외 1곡" max={80} />

        <Label>언제 · 어디서</Label>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <label style={{ ...boxStyle, flex: '1 1 180px' }}>
            <Calendar size={17} color="#70737C" style={{ flexShrink: 0 }} />
            <input
              type="datetime-local"
              value={when}
              onChange={(e) => setWhen(e.target.value)}
              aria-label="날짜와 시간"
              style={{ border: 'none', outline: 'none', fontSize: 15, flex: 1, minWidth: 0, background: 'transparent', color: when ? '#171719' : '#989BA2' }}
            />
          </label>
          <label style={{ ...boxStyle, flex: '1 1 140px' }}>
            <MapPin size={17} color="#70737C" style={{ flexShrink: 0 }} />
            <input
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="예) 서울 서초구"
              maxLength={60}
              aria-label="장소"
              style={{ border: 'none', outline: 'none', fontSize: 15, flex: 1, minWidth: 0, background: 'transparent' }}
            />
          </label>
        </div>

        <Label>리허설 <i style={{ fontStyle: 'normal', color: '#989BA2', fontWeight: 500 }}>· 본 연주 전 맞춰보기</i></Label>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {[...REHEARSALS, '직접 입력'].map((r) => (
            <Chip key={r} on={rehearsal === r} onClick={() => setRehearsal(r)}>{r}</Chip>
          ))}
        </div>
        {rehearsal === '직접 입력' && (
          <div style={{ marginTop: 8 }}>
            <Input value={customRehearsal} onChange={setCustomRehearsal} placeholder="예) 3회 · 전날 1시간" max={40} />
          </div>
        )}

        <Label>반주비</Label>
        <label style={boxStyle}>
          <input
            inputMode="numeric"
            value={payNum ? payNum.toLocaleString('ko-KR') : ''}
            onChange={(e) => setPay(e.target.value)}
            placeholder="예) 150,000"
            aria-label="반주비"
            style={{ border: 'none', outline: 'none', fontSize: 15, fontWeight: 700, flex: 1, minWidth: 0, background: 'transparent' }}
          />
          <span style={{ fontSize: 14, color: '#37383C', fontWeight: 600 }}>원</span>
        </label>

        <Label>예약금 <i style={{ fontStyle: 'normal', color: '#989BA2', fontWeight: 500 }}>· 확정 후 미리 보내는 돈</i></Label>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {DEPOSIT_RATES.map((r) => (
            <Chip key={r} on={depositRate === r} onClick={() => setDepositRate(r)}>
              {r === 0 ? '없음' : r === 20 ? '20% 권장' : `${r}%`}
            </Chip>
          ))}
        </div>
        {payNum > 0 && (
          <p style={{ fontSize: 12.5, color: '#70737C', margin: '8px 0 0' }}>
            {deposit > 0 ? (
              <>예약금 <b style={{ color: '#171719' }}>{won(deposit)}</b> → 남은 금액 <b style={{ color: '#171719' }}>{won(payNum - deposit)}</b>은 연주 당일 지급</>
            ) : (
              <>반주비 <b style={{ color: '#171719' }}>{won(payNum)}</b>은 연주 당일 지급</>
            )}
          </p>
        )}

        <p style={{ marginTop: 14, background: '#F7F7F8', borderRadius: 10, padding: '9px 11px', fontSize: 12, lineHeight: 1.6, color: '#37383C' }}>
          취소 규칙 · 3일 전까지 예약금 전액 반환, 이후 구인자 취소는 예약금이 반주자 몫. 반주자 취소·노쇼 시 전액 반환 + 기록.
          반모는 돈을 직접 받지 않아요.
        </p>

        <button
          type="button"
          onClick={submit}
          disabled={busy}
          style={{
            width: '100%', height: 54, marginTop: 14, borderRadius: 14, border: 'none',
            background: busy ? '#E1E2E4' : '#171719', color: busy ? '#989BA2' : '#fff',
            fontSize: 17, fontWeight: 700, cursor: busy ? 'not-allowed' : 'pointer',
          }}
        >
          {busy ? '보내는 중…' : revising ? '수정해서 보내기' : '약속 보내기'}
        </button>
      </div>
    </div>
  );
}

const boxStyle: React.CSSProperties = {
  height: 46, border: '1px solid #E1E2E4', borderRadius: 12, padding: '0 12px',
  display: 'flex', alignItems: 'center', gap: 7, background: '#fff', cursor: 'text',
};

function Label({ children }: { children: React.ReactNode }) {
  return <div style={{ fontSize: 13, fontWeight: 700, color: '#171719', margin: '16px 0 7px' }}>{children}</div>;
}

function Input({ value, onChange, placeholder, max }: { value: string; onChange: (v: string) => void; placeholder: string; max: number }) {
  return (
    <input
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      maxLength={max}
      style={{ ...boxStyle, width: '100%', fontSize: 15, outline: 'none', color: '#171719' }}
    />
  );
}

function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={on}
      style={{
        height: 36, padding: '0 13px', borderRadius: 10, fontSize: 13.5, fontWeight: 600, cursor: 'pointer',
        border: `1px solid ${on ? '#171719' : '#E1E2E4'}`, background: on ? '#171719' : '#fff', color: on ? '#fff' : '#37383C',
      }}
    >
      {children}
    </button>
  );
}
