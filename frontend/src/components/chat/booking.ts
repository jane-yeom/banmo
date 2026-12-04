import apiClient from '@/lib/axios';

export type BookingStatus = 'PENDING' | 'CONFIRMED' | 'REPLACED' | 'CANCELED' | 'COMPLETED' | 'DISPUTED';
export type BookingIssue = 'NO_SHOW' | 'UNPAID' | 'MISMATCH';

export interface Booking {
  id: string;
  roomId: string;
  proposerId: string;
  payerId: string;
  accompanistId: string;
  title: string;
  scheduledAt: string;
  location: string;
  rehearsal: string;
  pay: number;
  depositRate: number;
  depositAmount: number;
  status: BookingStatus;
  replacesId: string | null;
  confirmedAt: string | null;
  depositSentAt: string | null;
  depositReceivedAt: string | null;
  payerDoneAt: string | null;
  accompanistDoneAt: string | null;
  canceledById: string | null;
  issueType: BookingIssue | null;
  createdAt: string;
}

export interface BookingInput {
  title: string;
  scheduledAt: string;
  location: string;
  rehearsal: string;
  pay: number;
  depositRate: number;
  accompanistId: string;
  replacesId?: string;
}

export const DEPOSIT_RATES = [0, 10, 20, 30];
export const REHEARSALS = ['없음', '1회', '2회'];
/** 약속 시간 몇 시간 뒤에 "잘 마쳤나요?"를 물을지 */
export const AFTER_HOURS = 3;

export const ISSUE_OPTIONS: { type: BookingIssue; label: string; desc: string }[] = [
  { type: 'NO_SHOW', label: '노쇼', desc: '약속한 시간에 오지 않았어요' },
  { type: 'UNPAID', label: '잔금 미지급', desc: '연주는 했는데 반주비를 받지 못했어요' },
  { type: 'MISMATCH', label: '약속과 다름', desc: '크게 지각했거나 곡·리허설이 약속과 달랐어요' },
];

export const bookingApi = {
  list: (roomId: string) => apiClient.get<Booking[]>(`/chat/rooms/${roomId}/bookings`).then((r) => r.data),
  create: (roomId: string, input: BookingInput) =>
    apiClient.post<Booking>(`/chat/rooms/${roomId}/bookings`, input).then((r) => r.data),
  act: (id: string, action: 'confirm' | 'cancel' | 'deposit-sent' | 'deposit-received' | 'done') =>
    apiClient.post<Booking>(`/chat/bookings/${id}/${action}`).then((r) => r.data),
  report: (id: string, type: BookingIssue, note?: string) =>
    apiClient.post<Booking>(`/chat/bookings/${id}/report`, { type, note }).then((r) => r.data),
};

export const won = (n: number) => `${n.toLocaleString('ko-KR')}원`;

const DOW = ['일', '월', '화', '수', '목', '금', '토'];

/** 12/20(토) 14:00 */
export function shortWhen(iso: string) {
  const d = new Date(iso);
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${d.getMonth() + 1}/${d.getDate()}(${DOW[d.getDay()]}) ${hh}:${mm}`;
}

/** 12/20(토) 오후 2:00 */
export function longWhen(iso: string) {
  const d = new Date(iso);
  const h = d.getHours();
  const ampm = h < 12 ? '오전' : '오후';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${d.getMonth() + 1}/${d.getDate()}(${DOW[d.getDay()]}) ${ampm} ${h12}:${String(d.getMinutes()).padStart(2, '0')}`;
}

/** 오늘이면 0, 내일 1 … (날짜 기준) */
export function daysUntil(iso: string, now = new Date()) {
  const a = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const d = new Date(iso);
  const b = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  return Math.round((b - a) / 86400000);
}

/** 연주가 끝났을 즈음인지 (약속 시간 + 3시간) */
export function isAfterPerformance(b: Booking, now = Date.now()) {
  return now >= new Date(b.scheduledAt).getTime() + AFTER_HOURS * 3600 * 1000;
}

/** 약속 시간이 지났는지 ("잘 마쳤어요"·신고 가능) */
export function hasStarted(b: Booking, now = Date.now()) {
  return now >= new Date(b.scheduledAt).getTime();
}

export function myDoneAt(b: Booking, myId?: string) {
  return myId === b.payerId ? b.payerDoneAt : b.accompanistDoneAt;
}

export const balanceOf = (b: Booking) => b.pay - (b.depositSentAt ? b.depositAmount : 0);

/** 채팅방 위에 고정할 약속: 진행 중(확인 대기·확정·문제 접수) 중 가장 최근 */
export function pinnedBooking(list: Booking[] | undefined) {
  if (!list) return null;
  for (let i = list.length - 1; i >= 0; i--) {
    const b = list[i];
    if (b.status === 'PENDING' || b.status === 'CONFIRMED') return b;
    if (b.status === 'DISPUTED' || b.status === 'COMPLETED' || b.status === 'CANCELED') return null;
  }
  return null;
}

export function errorMessage(e: any, fallback = '처리하지 못했어요') {
  const m = e?.response?.data?.message;
  return Array.isArray(m) ? m[0] : m || fallback;
}
