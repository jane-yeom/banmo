import { kstEndOfDay, kstToday } from './kst';

describe('한국 날짜', () => {
  it('오늘: UTC 15시는 한국 다음 날', () => {
    expect(kstToday(new Date('2026-12-07T14:59:00Z'))).toBe('2026-12-07');
    expect(kstToday(new Date('2026-12-07T15:00:00Z'))).toBe('2026-12-08');
  });

  it('그날이 끝나는 순간 = 한국 23:59:59.999', () => {
    expect(kstEndOfDay('2026-12-20').toISOString()).toBe('2026-12-20T14:59:59.999Z');
  });
});
