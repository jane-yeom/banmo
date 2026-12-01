import { GradeIcon, GRADE_LABEL, NoteGradeKey, normalizeGrade, formatScore } from './Icons';

const GRADE_STYLE: Record<NoteGradeKey, { color: string; bg: string; border: string }> = {
  SIXTEENTH: { color: '#9CA3AF', bg: '#F3F4F6', border: '#E5E7EB' },
  EIGHTH:    { color: '#5AAB7A', bg: '#EAF6EF', border: '#C0E8D0' },
  QUARTER:   { color: '#6A8FD4', bg: '#EAF0FB', border: '#C0D4F0' },
  HALF:      { color: '#5A63A8', bg: '#ECEAF8', border: '#C8C4E4' },
  WHOLE:     { color: '#D4A03A', bg: '#FEF6E4', border: '#F0DBA0' },
};

interface NoteGradeBadgeProps {
  grade: string;
  /** 신뢰점수: 있으면 음표 옆에 숫자로 표시 */
  score?: number | null;
  /** @deprecated 등급명 텍스트는 더 이상 표시하지 않음 */
  showLabel?: boolean;
  size?: 'sm' | 'md';
}

export default function NoteGradeBadge({ grade, score, size = 'sm' }: NoteGradeBadgeProps) {
  const key = normalizeGrade(grade);
  const config = GRADE_STYLE[key];
  const fontSize = size === 'sm' ? 11 : 13;
  const iconSize = size === 'sm' ? 13 : 15;
  const px = size === 'sm' ? '8px' : '10px';
  const py = size === 'sm' ? '2px' : '4px';
  const scoreText = formatScore(score);

  return (
    <span title={`${GRADE_LABEL[key]}${scoreText ? ` · 신뢰점수 ${scoreText}` : ''}`} style={{
      display: 'inline-flex', alignItems: 'center', gap: 3,
      background: config.bg,
      border: `1px solid ${config.border}`,
      borderRadius: 99,
      padding: `${py} ${scoreText ? px : py}`,
      fontSize, fontWeight: 600,
      color: config.color,
    }}>
      <GradeIcon grade={key} size={iconSize} />
      {scoreText && <span style={{ fontVariantNumeric: 'tabular-nums' }}>{scoreText}</span>}
    </span>
  );
}
