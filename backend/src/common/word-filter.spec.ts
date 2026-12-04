import { checkNickname, findProfanity } from './word-filter';
import { NICKNAME_ADJECTIVES, NICKNAME_MUSICIANS } from '../users/nickname-generator';

describe('word-filter', () => {
  describe('findProfanity', () => {
    it('기본 욕설을 잡는다', () => {
      expect(findProfanity('아 씨발 진짜')).toBe('씨발');
      expect(findProfanity('병신같네')).toBe('병신');
      expect(findProfanity('what the FUCK')).toBe('fuck');
    });

    it('숫자·기호를 끼워 넣어도 잡는다', () => {
      expect(findProfanity('시1발')).not.toBeNull();
      expect(findProfanity('씨.발')).not.toBeNull();
      expect(findProfanity('ㅅ!ㅂ')).not.toBeNull();
    });

    it('겹치는 정상 단어는 통과', () => {
      expect(findProfanity('시발점에서 다시 시작')).toBeNull();
      expect(findProfanity('등신대 사진 찍었어요')).toBeNull();
    });

    it('채팅은 띄어쓰기를 살려서 검사 ("다시 발표")', () => {
      expect(findProfanity('다시 발표할게요')).toBeNull();
      expect(findProfanity('반주 시 발판 쓰나요')).toBeNull();
    });

    it('평범한 반주 문의는 통과', () => {
      expect(findProfanity('안녕하세요, 토요일 2시 리허설 가능할까요?')).toBeNull();
      expect(findProfanity('개인 레슨 페이 협의 가능합니다')).toBeNull();
    });
  });

  describe('checkNickname', () => {
    it('정상 닉네임은 통과', () => {
      expect(checkNickname('반짝이는쇼팽')).toBeNull();
      expect(checkNickname('피아노치는곰')).toBeNull();
    });

    it('길이 제한', () => {
      expect(checkNickname('가')).toMatch('2~20자');
      expect(checkNickname('가'.repeat(21))).toMatch('2~20자');
    });

    it('욕설은 띄어쓰기를 넣어도 막는다', () => {
      expect(checkNickname('시 발 쇼팽')).toMatch('욕설');
      expect(checkNickname('병1신')).toMatch('욕설');
    });

    it('운영진 사칭 단어를 막는다', () => {
      expect(checkNickname('반모운영자')).toMatch('운영진');
      expect(checkNickname('관리자김')).toMatch('관리자');
      expect(checkNickname('Banmo_official')).toMatch('운영진');
      expect(checkNickname('ADMIN')).toMatch('운영진');
    });

    it('관리자 계정은 운영진 단어를 쓸 수 있다 (욕설은 여전히 금지)', () => {
      expect(checkNickname('반모운영자', { isAdmin: true })).toBeNull();
      expect(checkNickname('씨발관리자', { isAdmin: true })).toMatch('욕설');
    });
  });

  it('자동 생성 닉네임 재료는 어떤 조합도 걸리지 않는다', () => {
    const bad: string[] = [];
    for (const a of NICKNAME_ADJECTIVES) {
      for (const m of NICKNAME_MUSICIANS) {
        const name = `${a}${m}`;
        if (name.length > 20) continue;
        if (checkNickname(name)) bad.push(name);
      }
    }
    for (const m of NICKNAME_MUSICIANS) if (checkNickname(m)) bad.push(m);
    expect(bad).toEqual([]);
  });
});
