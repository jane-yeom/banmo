import { StaffBadge, gradeInfo } from './GradeStaff';

interface NoteGradeBadgeProps {
  grade: string;
  /** 신뢰점수: 등급(음표·음높이) 계산에만 쓰고 화면에는 숫자를 보여주지 않음 */
  score?: number | null;
  /** false면 오선 배지만 */
  showLabel?: boolean;
  size?: 'sm' | 'md';
}

/** 작은 오선 배지 + "2분음표 · 솔" */
export default function NoteGradeBadge({ grade, score, showLabel = true, size = 'sm' }: NoteGradeBadgeProps) {
  const info = gradeInfo(grade, score);
  const badge = size === 'sm' ? 18 : 22;

  return (
    <span title={info.label} style={{ display: 'inline-flex', alignItems: 'center', gap: 5, flexShrink: 0 }}>
      <StaffBadge grade={grade} score={score} size={badge} />
      {showLabel && (
        <span style={{ fontSize: size === 'sm' ? 12 : 13, fontWeight: 500, color: '#70737C', whiteSpace: 'nowrap' }}>
          {info.label}
        </span>
      )}
    </span>
  );
}
