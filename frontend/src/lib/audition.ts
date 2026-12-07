/** 합창단 오디션 — 지원자가 함께 갈 반주자를 고르는 곳 */
export interface Audition {
  id: string;
  org: string;
  title: string;
  region: string | null;
  venue: string | null;
  auditionDate: string;
  applyDeadline: string | null;
  parts: string | null;
  repertoire: string | null;
  officialUrl: string | null;
  /** 반모 공고에서 연 오디션이면 그 공고 */
  postId?: string | null;
  isPublic: boolean;
  isOpen: boolean;
  entryCount: number;
}

export interface AuditionEntry {
  id: string;
  auditionId: string;
  userId: string;
  fee: number;
  feeNote: string;
  rehearsalDates: string[];
  message: string | null;
  playedBefore: boolean;
  createdAt: string;
  reviewCount: number;
  bookingCount: number;
  user: {
    id: string;
    nickname: string | null;
    profileImage: string | null;
    region: string | null;
    instruments: string[];
    isVerified?: boolean;
  };
}

export interface AuditionDetail extends Audition {
  entries: AuditionEntry[];
  myEntry: AuditionEntry | null;
}

export const FEE_NOTES = ['리허설 1회 + 오디션 당일', '리허설 2회 + 오디션 당일', '오디션 당일만'];

const WEEK = ['일', '월', '화', '수', '목', '금', '토'];

/** YYYY-MM-DD → Date (현지 0시) */
const toDate = (ymd: string) => {
  const [y, m, d] = ymd.split('-').map(Number);
  return new Date(y, m - 1, d);
};

export const toYmd = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** 1월 15일 (금) */
export const fmtDay = (ymd: string) => {
  const d = toDate(ymd);
  return `${d.getMonth() + 1}월 ${d.getDate()}일 (${WEEK[d.getDay()]})`;
};

/** 1/15 */
export const fmtShort = (ymd: string) => {
  const d = toDate(ymd);
  return `${d.getMonth() + 1}/${d.getDate()}`;
};

export const weekday = (ymd: string) => WEEK[toDate(ymd).getDay()];

/** 오늘부터 남은 날 (오늘 = 0) */
export const daysLeft = (ymd: string, now = new Date()) => {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((toDate(ymd).getTime() - today.getTime()) / 86_400_000);
};

export const dday = (ymd: string) => {
  const n = daysLeft(ymd);
  return n === 0 ? 'D-DAY' : n > 0 ? `D-${n}` : '마감';
};

/** 리허설로 고를 수 있는 날: 오디션 13일 전 ~ 오디션 날 (오늘 이전은 뺌) */
export const rehearsalWindow = (auditionDate: string, now = new Date()) => {
  const end = toDate(auditionDate);
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const out: string[] = [];
  for (let i = 13; i >= 0; i--) {
    const d = new Date(end.getFullYear(), end.getMonth(), end.getDate() - i);
    if (d >= today) out.push(toYmd(d));
  }
  return out;
};

export const won = (n: number) =>
  n >= 10000 && n % 10000 === 0 ? `${n / 10000}만원` : `${n.toLocaleString('ko-KR')}원`;
