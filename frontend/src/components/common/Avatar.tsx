'use client';

import { StaffBadge } from './GradeStaff';

interface AvatarProps {
  /** 더 이상 사진은 쓰지 않음 (호환용) */
  src?: string | null;
  nickname?: string | null;
  grade?: string | null;
  score?: number | null;
  size?: number;
}

/** 프로필 사진 대신 오선 등급 배지 */
export default function Avatar({ grade, score, size = 40 }: AvatarProps) {
  return <StaffBadge grade={grade} score={score} size={size} />;
}
