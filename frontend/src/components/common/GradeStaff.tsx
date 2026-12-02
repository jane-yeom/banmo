'use client';

import { CSSProperties, useId } from 'react';
import { NoteGradeKey, normalizeGrade } from './Icons';

/**
 * 반모 등급: 음표(5종) × 음높이(낮은 도 ~ 시, 7음) = 35단계
 * - 같은 음표 안에서 도 → 시로 오르고, 시를 넘으면 더 긴 음표의 도로 올라감
 * - 점수는 화면에 보여주지 않고, 등급 계산에만 사용
 */

export const PITCH_NAMES = ['도', '레', '미', '파', '솔', '라', '시'] as const;

const TIERS: { key: NoteGradeKey; name: string; start: number; step: number }[] = [
  { key: 'SIXTEENTH', name: '16분음표', start: 0,   step: 3 },
  { key: 'EIGHTH',    name: '8분음표',  start: 21,  step: 5 },
  { key: 'QUARTER',   name: '4분음표',  start: 56,  step: 8 },
  { key: 'HALF',      name: '2분음표',  start: 112, step: 12 },
  { key: 'WHOLE',     name: '온음표',   start: 196, step: 16 },
];

export interface GradeInfo {
  tier: NoteGradeKey;
  tierName: string;
  /** 0(도) ~ 6(시) */
  pitch: number;
  /** 1 ~ 35 */
  level: number;
  /** 예: "2분음표 · 솔" */
  label: string;
}

/** 점수가 있으면 점수로, 없으면 저장된 음표 등급(음높이는 도)으로 계산 */
export function gradeInfo(grade?: string | null, score?: number | null): GradeInfo {
  let ti: number;
  let pitch: number;
  if (typeof score === 'number' && !Number.isNaN(score)) {
    const s = Math.max(0, score);
    ti = TIERS.length - 1;
    for (let i = 0; i < TIERS.length - 1; i++) {
      if (s < TIERS[i + 1].start) { ti = i; break; }
    }
    pitch = Math.min(6, Math.floor((s - TIERS[ti].start) / TIERS[ti].step));
  } else {
    const key = normalizeGrade(grade);
    ti = Math.max(0, TIERS.findIndex(t => t.key === key));
    pitch = 0;
  }
  const t = TIERS[ti];
  return { tier: t.key, tierName: t.name, pitch, level: ti * 7 + pitch + 1, label: t.name };
}

const NOTE = '#1F2733';
const STAFF = '#AEB6C1';
const RING = '#E4E8ED';        // 바깥 두꺼운 띠
const RING_LINE = '#AEB6C1';   // 띠 안쪽 가는 선

/** 흰 동그라미 안 같은 간격 오선 + 음표 */
export function StaffBadge({
  grade,
  score,
  size = 40,
  style,
  className,
}: {
  grade?: string | null;
  score?: number | null;
  size?: number;
  style?: CSSProperties;
  className?: string;
}) {
  const info = gradeInfo(grade, score);
  const clipId = useId();

  // 48 x 48 좌표계
  const r = 24, cx = 24, cy = 24;
  const g = r * 0.28;                 // 오선 간격
  const mid = cy - r * 0.12;          // 낮은 도까지 원 안에 들어오게 살짝 위로
  const lines = [-2, -1, 0, 1, 2].map(i => mid + i * g);
  const lw = Math.max(0.9, (48 * 0.75) / size);  // 작게 그려도 선이 보이게
  const hy = lines[4] + g - info.pitch * (g / 2); // 맨 아랫줄 = 미
  const hx = cx - r * 0.08;
  const k = (0.56 * g) / 7.2;         // 음표 크기를 오선 간격에 맞춤
  // 더블 링(레코드판): 연회색 두꺼운 띠 + 안쪽 가는 선, 오선·음표는 안쪽 원에 맞춰 축소
  const ringW = Math.max(3.6, (2.6 * 48) / size);
  const innerR = r - ringW;
  const sc = innerR / r;
  const innerLineW = Math.max(0.8, 48 / size);
  const sw = 2.3;              // 기둥·꼬리 굵기

  let note: JSX.Element;
  if (info.tier === 'WHOLE') {
    note = (
      <g transform={`translate(${hx - 22 * k} ${hy - 24 * k}) scale(${k})`}>
        <ellipse cx="22" cy="24" rx="11" ry="7.6" fill={NOTE} />
        <ellipse cx="22" cy="24" rx="3.8" ry="6" transform="rotate(-55 22 24)" fill="#FFFFFF" />
      </g>
    );
  } else {
    const flag = (y0: number) => (
      <path key={y0} d={`M23.6 ${y0}c0 3.6 3.2 5.4 5.6 7.4 2.1 1.9 2.9 4.2 1.9 7`} stroke={NOTE} strokeWidth={sw} fill="none" strokeLinecap="round" />
    );
    note = (
      <g transform={`translate(${hx - 17 * k} ${hy - 35 * k}) scale(${k})`}>
        <ellipse cx="17" cy="35" rx="7.2" ry="5.2" transform="rotate(-22 17 35)" fill={NOTE} />
        {info.tier === 'HALF' && <ellipse cx="17" cy="35" rx="4.4" ry="2.2" transform="rotate(-35 17 35)" fill="#FFFFFF" />}
        <path d="M23.6 34V8" stroke={NOTE} strokeWidth={sw} strokeLinecap="round" />
        {info.tier === 'EIGHTH' && (
          <path d="M23.6 8c0 4.5 3.5 6.5 6.2 9 2.6 2.4 3.6 5.5 2.2 9.5" stroke={NOTE} strokeWidth={sw} fill="none" strokeLinecap="round" />
        )}
        {info.tier === 'SIXTEENTH' && [flag(8), flag(14.5)]}
      </g>
    );
  }

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      role="img"
      aria-label={info.label}
      style={{ display: 'block', flexShrink: 0, ...style }}
      className={className}
    >
      <title>{info.label}</title>
      <defs>
        <clipPath id={clipId}><circle cx={cx} cy={cy} r={r} /></clipPath>
      </defs>
      <circle cx={cx} cy={cy} r={r} fill={RING} />
      <circle cx={cx} cy={cy} r={innerR} fill="#FFFFFF" />
      <g transform={`translate(${cx} ${cy}) scale(${sc}) translate(${-cx} ${-cy})`}>
        <g clipPath={`url(#${clipId})`}>
          {lines.map((y) => <line key={y} x1={0} y1={y} x2={48} y2={y} stroke={STAFF} strokeWidth={lw / sc} />)}
          {info.pitch === 0 && (
            <line x1={hx - g * 0.95} y1={hy} x2={hx + g * 0.95} y2={hy} stroke={NOTE} strokeWidth={(lw * 1.2) / sc} />
          )}
          {note}
        </g>
      </g>
      <circle cx={cx} cy={cy} r={innerR} fill="none" stroke={RING_LINE} strokeWidth={innerLineW} />
    </svg>
  );
}

/** 이름 아래에 쓰는 등급 글자: "2분음표 · 솔" */
export function GradeText({ grade, score, style }: { grade?: string | null; score?: number | null; style?: CSSProperties }) {
  return <span style={{ fontSize: 13, color: '#70737C', fontWeight: 500, ...style }}>{gradeInfo(grade, score).label}</span>;
}
