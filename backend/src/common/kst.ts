const KST = 9 * 3_600_000;

/** 한국 날짜 기준 오늘 (YYYY-MM-DD) */
export const kstToday = (now = new Date()) => new Date(now.getTime() + KST).toISOString().slice(0, 10);

/** 'YYYY-MM-DD' 한국 날짜가 끝나는 순간 (그날 23:59:59.999 KST) */
export const kstEndOfDay = (ymd: string) => {
  const [y, m, d] = ymd.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + 1) - KST - 1);
};
