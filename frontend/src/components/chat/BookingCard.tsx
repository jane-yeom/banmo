'use client';

import { useState } from 'react';
import { Check, X, Star } from 'lucide-react';
import toast from 'react-hot-toast';
import {
  Booking, BookingIssue, ISSUE_OPTIONS, balanceOf, bookingApi, daysUntil, errorMessage, hasStarted,
  isAfterPerformance, longWhen, myDoneAt, shortWhen, won,
} from './booking';

type Act = 'confirm' | 'cancel' | 'deposit-sent' | 'deposit-received' | 'done';

/** 버튼 눌러 서버에 반영하고 결과를 돌려줌 */
function useAct(onChanged: (b: Booking) => void) {
  const [busy, setBusy] = useState<Act | null>(null);
  const run = async (b: Booking, act: Act) => {
    setBusy(act);
    try {
      onChanged(await bookingApi.act(b.id, act));
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(null);
    }
  };
  return { busy, run };
}

const STATUS_TAG: Record<Booking['status'], { label: string; dark?: boolean; red?: boolean }> = {
  PENDING: { label: '확인 대기' },
  CONFIRMED: { label: '확정', dark: true },
  REPLACED: { label: '변경됨' },
  CANCELED: { label: '취소됨' },
  COMPLETED: { label: '완료', dark: true },
  DISPUTED: { label: '문제 접수', red: true },
};

/** 채팅 속 반주 약속 카드 */
export function BookingCard({
  booking: b, myId, otherName, onChanged, onRevise, onReview, reviewed,
}: {
  booking: Booking;
  myId: string;
  otherName: string;
  onChanged: (b: Booking) => void;
  onRevise: (b: Booking) => void;
  onReview: () => void;
  /** 이미 후기를 남겼는지 */
  reviewed?: boolean;
}) {
  const { busy, run } = useAct(onChanged);
  const tag = STATUS_TAG[b.status];
  const faded = b.status === 'REPLACED' || b.status === 'CANCELED';
  const isProposer = b.proposerId === myId;
  const isPayer = b.payerId === myId;
  const live = b.status === 'PENDING';

  const cancel = () => {
    const rule = b.status === 'CONFIRMED' && b.depositAmount > 0 && b.depositSentAt
      ? isPayer
        ? (new Date(b.scheduledAt).getTime() - Date.now() > 3 * 86400000
          ? '\n3일 전 취소라 예약금은 전액 돌려받아요.'
          : '\n3일 이내 취소라 예약금은 반주자 몫이 돼요.')
        : '\n반주자 취소라 예약금은 전액 돌려줘야 해요.'
      : '';
    if (confirm(`이 약속을 취소할까요?${rule}`)) run(b, 'cancel');
  };

  return (
    <div
      id={`booking-${b.id}`}
      style={{
        width: 272, maxWidth: '100%', borderRadius: 18, overflow: 'hidden', background: '#fff',
        border: `1.5px solid ${live ? '#171719' : '#E1E2E4'}`, opacity: faded ? 0.55 : 1,
      }}
    >
      <div style={{ padding: '12px 14px 10px', borderBottom: faded ? 'none' : '1px solid #F1F2F4' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11.5, fontWeight: 700, color: '#70737C' }}>
          ♪ 반주 약속
          <span style={{
            marginLeft: 'auto', height: 20, padding: '0 7px', borderRadius: 6, fontSize: 11, display: 'inline-flex', alignItems: 'center',
            background: tag.red ? '#FFF1F0' : tag.dark ? '#171719' : '#F1F2F4',
            color: tag.red ? '#B4403A' : tag.dark ? '#fff' : '#37383C',
          }}>{tag.label}</span>
        </div>
        <div style={{ fontSize: 16, fontWeight: 800, color: '#171719', marginTop: 4, lineHeight: 1.35, wordBreak: 'keep-all' }}>{b.title}</div>
        {faded && (
          <div style={{ fontSize: 12, color: '#70737C', marginTop: 4 }}>
            {b.status === 'REPLACED' ? '수정된 약속으로 바뀌었어요' : `${shortWhen(b.scheduledAt)} 약속이 취소됐어요`}
          </div>
        )}
      </div>

      {!faded && (
        <>
          <dl style={{ padding: '8px 14px 4px', display: 'grid', gridTemplateColumns: '54px 1fr', rowGap: 7, fontSize: 13, margin: 0 }}>
            <Row k="일시" v={longWhen(b.scheduledAt)} />
            <Row k="장소" v={b.location} />
            <Row k="리허설" v={b.rehearsal} />
            <dt style={{ color: '#70737C' }}>반주비</dt>
            <dd style={{ margin: 0, fontSize: 15, fontWeight: 800, color: '#171719' }}>
              {won(b.pay)}
              <small style={{ display: 'block', fontWeight: 400, color: '#70737C', fontSize: 11.5 }}>
                {b.depositAmount > 0 ? `예약금 ${won(b.depositAmount)} · 잔금 당일` : '예약금 없음 · 당일 지급'}
              </small>
            </dd>
            <Row k="반주" v={b.accompanistId === myId ? '내가 해요' : `${otherName}님`} />
          </dl>

          {live && (
            <p style={{ margin: '6px 14px 0', background: '#F7F7F8', borderRadius: 10, padding: '8px 10px', fontSize: 11.5, color: '#37383C', lineHeight: 1.6 }}>
              취소 규칙 · 3일 전까지 예약금 전액 반환, 이후 구인자 취소는 예약금이 반주자 몫. 반주자 노쇼 시 전액 반환 + 기록.
            </p>
          )}

          {/* 확인 대기: 받은 사람은 확정/수정 요청, 보낸 사람은 취소·수정 */}
          {live && !isProposer && (
            <div style={{ display: 'flex', gap: 6, padding: '12px 14px 14px' }}>
              <Btn kind="sec" onClick={() => onRevise(b)}>수정 요청</Btn>
              <Btn kind="pri" busy={busy === 'confirm'} onClick={() => run(b, 'confirm')}>확정하기</Btn>
            </div>
          )}
          {live && isProposer && (
            <div style={{ padding: '12px 14px 14px' }}>
              <div style={{ fontSize: 12, color: '#70737C', marginBottom: 8 }}>{otherName}님의 확인을 기다리고 있어요</div>
              <div style={{ display: 'flex', gap: 6 }}>
                <Btn kind="sec" busy={busy === 'cancel'} onClick={cancel}>취소</Btn>
                <Btn kind="sec" onClick={() => onRevise(b)}>수정하기</Btn>
              </div>
            </div>
          )}

          {/* 확정 이후 */}
          {b.status !== 'PENDING' && (
            <>
              {b.depositAmount > 0 && b.status === 'CONFIRMED' && (
                <DepositRow b={b} isPayer={isPayer} busy={busy} onAct={(a) => run(b, a)} />
              )}
              {b.status === 'COMPLETED' && (
                <div style={{ padding: '10px 14px 0' }}>
                  {reviewed ? (
                    <div style={{ height: 40, borderRadius: 10, background: '#F7F7F8', color: '#70737C', fontSize: 13.5, fontWeight: 600, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                      후기를 남겼어요 ✓
                    </div>
                  ) : (
                    <Btn kind="pri" onClick={onReview}><Star size={14} fill="white" strokeWidth={0} style={{ marginRight: 5 }} />후기 남기기</Btn>
                  )}
                </div>
              )}
              <div style={{ padding: '10px 14px 12px', fontSize: 11.5, color: '#70737C', display: 'flex', alignItems: 'center', gap: 6 }}>
                {b.status === 'DISPUTED' ? (
                  <span style={{ color: '#B4403A' }}>운영진이 확정 카드와 체크 기록으로 확인하고 있어요</span>
                ) : (
                  <>
                    <span style={{ width: 16, height: 16, borderRadius: '50%', background: '#171719', display: 'inline-grid', placeItems: 'center', flexShrink: 0 }}>
                      <Check size={10} color="#fff" strokeWidth={3} />
                    </span>
                    <span style={{ flex: 1 }}>{b.confirmedAt ? `${shortWhen(b.confirmedAt)} · 두 사람 모두 확정` : '두 사람 모두 확정'}</span>
                    {b.status === 'CONFIRMED' && !hasStarted(b) && (
                      <button type="button" onClick={cancel} disabled={!!busy} style={{ background: 'none', border: 'none', padding: 0, fontSize: 11.5, color: '#989BA2', textDecoration: 'underline', cursor: 'pointer' }}>
                        약속 취소
                      </button>
                    )}
                  </>
                )}
              </div>
            </>
          )}
        </>
      )}
    </div>
  );
}

function DepositRow({ b, isPayer, busy, onAct }: { b: Booking; isPayer: boolean; busy: Act | null; onAct: (a: Act) => void }) {
  const sent = !!b.depositSentAt;
  const received = !!b.depositReceivedAt;
  return (
    <div style={{ margin: '8px 14px 0', border: '1px solid #E1E2E4', borderRadius: 12, padding: '10px 12px' }}>
      <div style={{ fontSize: 11.5, fontWeight: 700, color: '#70737C' }}>예약금 {won(b.depositAmount)}</div>
      <div style={{ display: 'flex', gap: 12, fontSize: 12.5, margin: '5px 0 8px', color: '#37383C' }}>
        <Tick on={sent}>구인자 보냄</Tick>
        <Tick on={received}>반주자 받음</Tick>
      </div>
      {isPayer && !sent && <Btn kind="pri" busy={busy === 'deposit-sent'} onClick={() => onAct('deposit-sent')}>예약금 보냈어요</Btn>}
      {isPayer && sent && !received && <Btn kind="off">상대 확인 대기</Btn>}
      {!isPayer && !received && (
        <Btn kind={sent ? 'pri' : 'sec'} busy={busy === 'deposit-received'} onClick={() => onAct('deposit-received')}>예약금 받았어요</Btn>
      )}
    </div>
  );
}

/** 약속 시간 3시간 뒤 메시지 맨 아래에 나타나는 "연주는 잘 마쳤나요?" 카드 */
export function AfterPerformanceCard({
  booking: b, myId, onChanged,
}: { booking: Booking; myId: string; onChanged: (b: Booking) => void }) {
  const { busy, run } = useAct(onChanged);
  const [issueOpen, setIssueOpen] = useState(false);
  if (b.status !== 'CONFIRMED' || !isAfterPerformance(b) || myDoneAt(b, myId)) return null;
  const isPayer = b.payerId === myId;

  return (
    <>
      <div style={{ width: 272, maxWidth: '100%', borderRadius: 18, border: '1.5px solid #171719', background: '#fff', overflow: 'hidden' }}>
        <div style={{ padding: '12px 14px 10px', borderBottom: '1px solid #F1F2F4' }}>
          <div style={{ fontSize: 11.5, fontWeight: 700, color: '#70737C' }}>♪ 반주 약속 · {shortWhen(b.scheduledAt)}</div>
          <div style={{ fontSize: 16, fontWeight: 800, color: '#171719', marginTop: 4 }}>연주는 잘 마쳤나요?</div>
        </div>
        <dl style={{ padding: '8px 14px 4px', display: 'grid', gridTemplateColumns: '54px 1fr', fontSize: 13, margin: 0 }}>
          <dt style={{ color: '#70737C' }}>잔금</dt>
          <dd style={{ margin: 0, fontSize: 15, fontWeight: 800, color: '#171719' }}>{won(balanceOf(b))}</dd>
        </dl>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6, padding: '12px 14px 14px' }}>
          <Btn kind="pri" busy={busy === 'done'} onClick={() => run(b, 'done')}>
            {isPayer ? '잘 마쳤어요 · 잔금 보냈어요' : '잘 마쳤어요 · 잔금 받았어요'}
          </Btn>
          <Btn kind="sec" onClick={() => setIssueOpen(true)}>문제가 있었어요</Btn>
        </div>
      </div>
      {issueOpen && <IssueSheet booking={b} isPayer={isPayer} onClose={() => setIssueOpen(false)} onChanged={onChanged} />}
    </>
  );
}

/** 문제 접수 시트: 노쇼 / 잔금 미지급 / 약속과 다름 */
function IssueSheet({ booking, isPayer, onClose, onChanged }: { booking: Booking; isPayer: boolean; onClose: () => void; onChanged: (b: Booking) => void }) {
  // '잔금 미지급'은 돈을 받는 반주자만 고를 수 있음
  const options = ISSUE_OPTIONS.filter((o) => (isPayer ? o.type !== 'UNPAID' : true));
  const [type, setType] = useState<BookingIssue | null>(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (!type) return toast.error('어떤 문제였는지 골라 주세요');
    setBusy(true);
    try {
      onChanged(await bookingApi.report(booking.id, type, note.trim() || undefined));
      toast.success('운영진에게 접수했어요');
      onClose();
    } catch (e) {
      toast.error(errorMessage(e, '접수하지 못했어요'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 150 }}>
      <div onClick={onClose} style={{ position: 'absolute', inset: 0, background: 'rgba(23,23,25,0.42)' }} />
      <div role="dialog" aria-label="문제 접수" style={{
        position: 'absolute', left: 0, right: 0, bottom: 0, maxWidth: 560, margin: '0 auto', background: '#fff',
        borderRadius: '24px 24px 0 0', padding: '10px 18px calc(env(safe-area-inset-bottom) + 18px)',
      }}>
        <div style={{ width: 40, height: 5, borderRadius: 3, background: '#E1E2E4', margin: '0 auto 12px' }} />
        <div style={{ display: 'flex', alignItems: 'flex-start' }}>
          <div style={{ flex: 1 }}>
            <h2 style={{ fontSize: 19, fontWeight: 800, margin: 0, color: '#171719' }}>어떤 문제가 있었나요?</h2>
            <p style={{ fontSize: 12.5, color: '#70737C', margin: '4px 0 0', lineHeight: 1.55 }}>
              운영진이 확정 카드와 예약금 체크 기록으로 확인해요. 연주가 마음에 들지 않은 경우는 후기로 남겨 주세요.
            </p>
          </div>
          <button type="button" onClick={onClose} aria-label="닫기" style={{ background: 'none', border: 'none', padding: 4, cursor: 'pointer' }}>
            <X size={22} color="#70737C" />
          </button>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 14 }}>
          {options.map((o) => (
            <button
              key={o.type}
              type="button"
              onClick={() => setType(o.type)}
              aria-pressed={type === o.type}
              style={{
                textAlign: 'left', padding: '12px 14px', borderRadius: 12, cursor: 'pointer', background: '#fff',
                border: `1.5px solid ${type === o.type ? '#171719' : '#E1E2E4'}`,
              }}
            >
              <div style={{ fontSize: 15, fontWeight: 700, color: '#171719' }}>{o.label}</div>
              <div style={{ fontSize: 12.5, color: '#70737C', marginTop: 2 }}>{o.desc}</div>
            </button>
          ))}
        </div>
        <textarea
          value={note}
          onChange={(e) => setNote(e.target.value)}
          maxLength={500}
          rows={3}
          placeholder="자세한 내용 (선택)"
          style={{ width: '100%', marginTop: 10, border: '1px solid #E1E2E4', borderRadius: 12, padding: '10px 12px', fontSize: 14, resize: 'none', outline: 'none' }}
        />
        <button
          type="button"
          onClick={submit}
          disabled={busy}
          style={{
            width: '100%', height: 54, marginTop: 12, borderRadius: 14, border: 'none', fontSize: 17, fontWeight: 700,
            background: busy ? '#E1E2E4' : '#171719', color: busy ? '#989BA2' : '#fff', cursor: busy ? 'not-allowed' : 'pointer',
          }}
        >
          {busy ? '접수하는 중…' : '운영진에게 접수'}
        </button>
      </div>
    </div>
  );
}

/** 채팅방 위에 고정되는 약속 바 (당근 '예약중' 같은 역할) */
export function BookingPin({ booking: b, myId, otherName, onView }: { booking: Booking; myId: string; otherName: string; onView: () => void }) {
  const confirmed = b.status === 'CONFIRMED';
  const days = daysUntil(b.scheduledAt);
  const after = isAfterPerformance(b);
  const tag = !confirmed ? '확인 대기' : days === 0 ? '오늘' : after ? '연주 후' : '약속 확정';
  const main = !confirmed
    ? `${shortWhen(b.scheduledAt)} · ${won(b.pay)}`
    : after || days === 0
      ? `${shortWhen(b.scheduledAt)} · ${after ? (myDoneAt(b, myId) ? '잘 마쳤어요 ✓' : '연주 끝났나요?') : won(b.pay)}`
      : `${shortWhen(b.scheduledAt)} · D-${days}`;
  const sub = !confirmed
    ? b.proposerId === myId ? `${otherName}님의 확인을 기다리고 있어요` : `${otherName}님이 약속을 보냈어요`
    : after
      ? myDoneAt(b, myId) ? `${otherName}님의 확인을 기다리고 있어요` : `잔금 ${won(balanceOf(b))}`
      : b.depositAmount === 0
        ? '예약금 없음 · 당일 지급'
        : b.depositReceivedAt ? `예약금 ${won(b.depositAmount)} 받음 ✓`
          : b.depositSentAt ? `예약금 ${won(b.depositAmount)} 보냄 · 확인 대기`
            : `예약금 ${won(b.depositAmount)} 보내기 전`;

  return (
    <button
      type="button"
      onClick={onView}
      style={{
        display: 'flex', alignItems: 'center', gap: 10, width: 'calc(100% - 24px)', maxWidth: 744, margin: '0 auto 8px',
        borderRadius: 14, padding: '9px 12px', textAlign: 'left', cursor: 'pointer',
        background: confirmed ? '#171719' : '#F7F7F8', color: confirmed ? '#fff' : '#171719',
        border: confirmed ? '1px solid #171719' : '1px dashed #C2C4C8',
      }}
    >
      <span style={{
        height: 22, padding: '0 8px', borderRadius: 6, fontSize: 11.5, fontWeight: 700, display: 'inline-flex', alignItems: 'center', flexShrink: 0,
        background: '#fff', color: confirmed ? '#171719' : '#37383C', border: confirmed ? 'none' : '1px solid #E1E2E4',
      }}>{tag}</span>
      <span style={{ flex: 1, minWidth: 0 }}>
        <span style={{ display: 'block', fontSize: 13, fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{main}</span>
        <span style={{ display: 'block', fontSize: 11.5, opacity: 0.7, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{sub}</span>
      </span>
      <span style={{ fontSize: 12, fontWeight: 600, opacity: 0.8, flexShrink: 0 }}>보기 ›</span>
    </button>
  );
}

function Row({ k, v }: { k: string; v: string }) {
  return (
    <>
      <dt style={{ color: '#70737C' }}>{k}</dt>
      <dd style={{ margin: 0, color: '#171719', fontWeight: 600, wordBreak: 'keep-all' }}>{v}</dd>
    </>
  );
}

function Tick({ on, children }: { on: boolean; children: React.ReactNode }) {
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, color: on ? '#171719' : '#989BA2', fontWeight: on ? 600 : 400 }}>
      <span style={{
        width: 15, height: 15, borderRadius: '50%', display: 'inline-grid', placeItems: 'center',
        background: on ? '#171719' : '#fff', border: on ? 'none' : '1.5px solid #C2C4C8',
      }}>{on && <Check size={9} color="#fff" strokeWidth={3} />}</span>
      {children}
    </span>
  );
}

function Btn({ kind, busy, onClick, children }: { kind: 'pri' | 'sec' | 'off'; busy?: boolean; onClick?: () => void; children: React.ReactNode }) {
  const style: React.CSSProperties = {
    flex: 1, width: '100%', minHeight: 40, borderRadius: 11, fontSize: 14, fontWeight: 700,
    display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: kind === 'off' || busy ? 'default' : 'pointer',
    background: kind === 'pri' ? '#171719' : kind === 'off' ? '#F1F2F4' : '#fff',
    color: kind === 'pri' ? '#fff' : kind === 'off' ? '#989BA2' : '#171719',
    border: kind === 'sec' ? '1px solid #D7D8DB' : 'none', opacity: busy ? 0.6 : 1,
  };
  return <button type="button" onClick={onClick} disabled={kind === 'off' || busy} style={style}>{busy ? '…' : children}</button>;
}
