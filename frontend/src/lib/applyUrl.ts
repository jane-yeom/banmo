/**
 * 외부 지원 링크 다듬기 (글쓰기·수정에서 씀).
 * - 비어 있으면 null (링크 없음 → 반모 안에서 지원)
 * - https:// 없이 붙여 넣으면 붙여 줌
 * - 주소가 아니거나 http(s)가 아니면 'invalid'
 */
export function normalizeApplyUrl(input: string): string | null | 'invalid' {
  const raw = input.trim();
  if (!raw) return null;
  const hasScheme = /^[a-z][a-z0-9+.-]*:/i.test(raw);
  const withScheme = hasScheme ? raw : `https://${raw}`;
  try {
    const url = new URL(withScheme);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return 'invalid';
    // 점이 있는 도메인이어야 함 (예: choir.or.kr)
    if (!url.hostname.includes('.')) return 'invalid';
    return withScheme;
  } catch {
    return 'invalid';
  }
}

/** 원문 접수 마감 확인: 비었으면 null, 지난 날이면 'past' */
export function checkApplyDeadline(value: string, today: string): string | null | 'past' {
  const v = value.trim();
  if (!v) return null;
  return v < today ? 'past' : v;
}
