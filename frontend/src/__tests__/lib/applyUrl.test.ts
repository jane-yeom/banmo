import { normalizeApplyUrl } from '@/lib/applyUrl';

describe('외부 지원 링크 다듬기', () => {
  it('비어 있으면 null (링크 없음)', () => {
    expect(normalizeApplyUrl('')).toBeNull();
    expect(normalizeApplyUrl('   ')).toBeNull();
  });

  it('주소는 그대로', () => {
    expect(normalizeApplyUrl('https://cafe.daum.net/choral/abc')).toBe('https://cafe.daum.net/choral/abc');
    expect(normalizeApplyUrl(' http://choir.or.kr/notice ')).toBe('http://choir.or.kr/notice');
  });

  it('https:// 를 빼고 붙여 넣어도 붙여 줌', () => {
    expect(normalizeApplyUrl('choir.or.kr/notice/12')).toBe('https://choir.or.kr/notice/12');
  });

  it('주소가 아니거나 위험한 형식이면 invalid', () => {
    expect(normalizeApplyUrl('그냥 글자')).toBe('invalid');
    expect(normalizeApplyUrl('javascript:alert(1)')).toBe('invalid');
    expect(normalizeApplyUrl('localhost')).toBe('invalid');
  });
});
