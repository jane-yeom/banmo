'use client';

import { CSSProperties } from 'react';
import { Check, Lock, EyeOff, CalendarDays, Clock, Star, X, Pencil, Handshake, LucideIcon } from 'lucide-react';

/**
 * 상태 뱃지 (시안 2: 선 + 아이콘)
 * - 진행 상태: 흰 바탕 + 검정 테두리
 * - 끝난 상태: 회색 면 + 흐린 글씨
 * - 꼭 눈에 띄어야 하는 것(채택됨·합격·거래완료): 검정 바탕
 * - 색은 프리미엄 별(노랑) 하나만 사용
 */
export type BadgeStatus =
  | 'ACTIVE' | 'CLOSED' | 'HIDDEN'
  | 'COMPLETED'
  | 'EVENT_UPCOMING' | 'EVENT_ENDED'
  | 'PREMIUM'
  | 'ADOPTED'
  | 'PENDING' | 'ACCEPTED' | 'REJECTED'
  | 'PRIVATE'
  | 'EDITED';

type Tone = 'outline' | 'muted' | 'solid' | 'subtle' | 'text';

const CONFIG: Record<BadgeStatus, { label: string; Icon: LucideIcon; tone: Tone }> = {
  ACTIVE:         { label: '모집중',    Icon: Check,        tone: 'outline' },
  CLOSED:         { label: '마감',      Icon: Lock,         tone: 'muted' },
  HIDDEN:         { label: '숨김',      Icon: EyeOff,       tone: 'muted' },
  COMPLETED:      { label: '거래완료',  Icon: Handshake,    tone: 'solid' },
  EVENT_UPCOMING: { label: '공연 예정', Icon: CalendarDays, tone: 'outline' },
  EVENT_ENDED:    { label: '공연 종료', Icon: CalendarDays, tone: 'muted' },
  PREMIUM:        { label: '프리미엄',  Icon: Star,         tone: 'subtle' },
  ADOPTED:        { label: '채택됨',    Icon: Check,        tone: 'solid' },
  PENDING:        { label: '대기중',    Icon: Clock,        tone: 'subtle' },
  ACCEPTED:       { label: '합격',      Icon: Check,        tone: 'solid' },
  REJECTED:       { label: '불합격',    Icon: X,            tone: 'muted' },
  PRIVATE:        { label: '나만 보기', Icon: Lock,         tone: 'subtle' },
  EDITED:         { label: '수정됨',    Icon: Pencil,       tone: 'text' },
};

const TONE: Record<Tone, { bg: string; fg: string; border: string; weight: number }> = {
  outline: { bg: '#FFFFFF', fg: '#171719', border: '#171719', weight: 600 },
  muted:   { bg: '#F4F4F5', fg: '#989BA2', border: 'transparent', weight: 500 },
  solid:   { bg: '#171719', fg: '#FFFFFF', border: '#171719', weight: 600 },
  // 대기중·나만 보기·프리미엄: 흰 바탕 + 연한 테두리
  subtle:  { bg: '#FFFFFF', fg: '#37383C', border: '#E1E2E4', weight: 600 },
  text:    { bg: 'transparent', fg: '#989BA2', border: 'transparent', weight: 500 },
};

/** 공고 status 값 → 뱃지 상태 */
export function postStatusBadge(status?: string | null): BadgeStatus {
  if (status === 'ACTIVE') return 'ACTIVE';
  if (status === 'CLOSED') return 'CLOSED';
  return 'HIDDEN';
}

export default function StatusBadge({
  status,
  label,
  size = 'sm',
  style,
}: {
  status: BadgeStatus;
  /** 기본 문구 대신 쓸 글자 (예: '수정됨 · 2026. 12. 1.') */
  label?: string;
  size?: 'sm' | 'md';
  style?: CSSProperties;
}) {
  const { label: defaultLabel, Icon, tone } = CONFIG[status];
  const t = TONE[tone];
  const md = size === 'md';
  const isText = tone === 'text';

  return (
    <span
      style={{
        display: 'inline-flex', alignItems: 'center', gap: 4, flexShrink: 0,
        height: isText ? undefined : md ? 28 : 24,
        padding: isText ? 0 : md ? '0 11px' : '0 9px',
        borderRadius: 99,
        background: t.bg,
        border: `1px solid ${t.border}`,
        color: t.fg,
        fontSize: md ? 13 : 12,
        fontWeight: t.weight,
        lineHeight: 1,
        whiteSpace: 'nowrap',
        ...style,
      }}
    >
      <Icon
        size={md ? 13 : 12}
        strokeWidth={2.2}
        color={status === 'PREMIUM' ? '#E0A100' : 'currentColor'}
        fill={status === 'PREMIUM' ? '#E0A100' : 'none'}
      />
      {label ?? defaultLabel}
    </span>
  );
}
