'use client';

import { CSSProperties, useId } from 'react';

// 반모 선 아이콘 (public/icons 의 SVG와 같은 도형, 색은 currentColor)

export type NoteGradeKey = 'SIXTEENTH' | 'EIGHTH' | 'QUARTER' | 'HALF' | 'WHOLE';

// 구버전 등급명 → 음표 등급 (seed.ts 마이그레이션과 동일한 대응)
const LEGACY_GRADE: Record<string, NoteGradeKey> = {
  NONE: 'SIXTEENTH',
  BASIC: 'EIGHTH',
  INTERMEDIATE: 'QUARTER',
  ADVANCED: 'HALF',
  PROFESSIONAL: 'WHOLE',
};

export const GRADE_LABEL: Record<NoteGradeKey, string> = {
  WHOLE: '온음표',
  HALF: '2분음표',
  QUARTER: '4분음표',
  EIGHTH: '8분음표',
  SIXTEENTH: '16분음표',
};

// 신뢰점수 표시: 65 → '65', 65.5 → '65.5'
export function formatScore(score?: number | null): string {
  if (score === undefined || score === null || Number.isNaN(Number(score))) return '';
  const n = Math.round(Number(score) * 10) / 10;
  return Number.isInteger(n) ? String(n) : n.toFixed(1);
}

export function normalizeGrade(grade?: string | null): NoteGradeKey {
  if (!grade) return 'SIXTEENTH';
  if (grade in GRADE_LABEL) return grade as NoteGradeKey;
  return LEGACY_GRADE[grade] ?? 'SIXTEENTH';
}

interface IconProps {
  size?: number;
  color?: string;
  style?: CSSProperties;
  className?: string;
}

// 작은 크기에서 선이 너무 얇아지지 않도록 48 기준 선 굵기를 보정
function strokeFor(size: number, base: number) {
  return Math.max(base, (48 * 1.5) / size);
}

const HEAD = { cx: 19, cy: 35, rx: 7.2, ry: 5.2, transform: 'rotate(-22 19 35)' };
const FLAG_TOP = 'M25.6 8.5c0 3.8 3.3 5.6 5.8 7.8 2.2 2 3 4.4 2 7.4';
const FLAG_MID = 'M25.6 15c0 3.8 3.3 5.6 5.8 7.8 2.2 2 3 4.4 2 7.4';
const FLAG_LONG = 'M25.6 8.5c0 4.5 3.5 6.5 6.2 9 2.6 2.4 3.6 5.5 2.2 9.5';

export function GradeIcon({
  grade,
  size = 14,
  color = 'currentColor',
  style,
  className,
}: IconProps & { grade?: string | null }) {
  const g = normalizeGrade(grade);
  const maskId = useId();
  const sw = strokeFor(size, 2.4);
  const line = { stroke: color, strokeWidth: sw, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, fill: 'none' };

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      aria-label={GRADE_LABEL[g]}
      role="img"
      style={{ flexShrink: 0, ...style }}
      className={className}
    >
      <title>{GRADE_LABEL[g]}</title>
      {g === 'WHOLE' && (
        <>
          <mask id={maskId}>
            <rect width="48" height="48" fill="white" />
            <ellipse cx="24" cy="24" rx="4.6" ry="7.6" transform="rotate(-38 24 24)" fill="black" />
          </mask>
          <ellipse cx="24" cy="24" rx="15" ry="10.2" fill={color} mask={`url(#${maskId})`} />
        </>
      )}
      {g === 'HALF' && (
        <>
          <mask id={maskId}>
            <rect width="48" height="48" fill="white" />
            <ellipse cx="19" cy="35" rx="4.6" ry="2.3" transform="rotate(-35 19 35)" fill="black" />
          </mask>
          <ellipse {...HEAD} fill={color} mask={`url(#${maskId})`} />
        </>
      )}
      {(g === 'QUARTER' || g === 'EIGHTH' || g === 'SIXTEENTH') && <ellipse {...HEAD} fill={color} />}
      {g !== 'WHOLE' && <path d="M25.6 34V8.5" {...line} />}
      {g === 'EIGHTH' && <path d={FLAG_LONG} {...line} />}
      {g === 'SIXTEENTH' && (
        <>
          <path d={FLAG_TOP} {...line} />
          <path d={FLAG_MID} {...line} />
        </>
      )}
    </svg>
  );
}

/** 프로필 사진이 없을 때 쓰는 기본 프로필 (사람 실루엣). 부모 크기를 꽉 채움 */
export function DefaultAvatar({ size, style, className }: { size?: number; style?: CSSProperties; className?: string }) {
  const dim = size ?? '100%';
  return (
    <svg width={dim} height={dim} viewBox="0 0 48 48" aria-hidden="true"
      style={{ display: 'block', flexShrink: 0, borderRadius: '50%', ...style }} className={className}>
      <rect width="48" height="48" fill="#DCE0E6" />
      <circle cx="24" cy="19.5" r="8.5" fill="#FFFFFF" />
      {/* 몸통은 아래 끝까지 이어지게 (원 밖은 잘림) */}
      <path d="M6 52c0-11.5 8-19.5 18-19.5S42 40.5 42 52z" fill="#FFFFFF" />
    </svg>
  );
}

export function CheckIcon({ size = 14, color = 'currentColor', style, className }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden="true"
      style={{ flexShrink: 0, ...style }} className={className}>
      <path d="M12.5 24.5l8 8L35.5 16" stroke={color} strokeWidth={strokeFor(size, 3)}
        strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function CloseIcon({ size = 14, color = 'currentColor', style, className }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden="true"
      style={{ flexShrink: 0, ...style }} className={className}>
      <path d="M15 15l18 18M33 15L15 33" stroke={color} strokeWidth={strokeFor(size, 3)} strokeLinecap="round" />
    </svg>
  );
}
