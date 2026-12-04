import {
  NICKNAME_ADJECTIVES,
  NICKNAME_MUSICIANS,
  generateNickname,
  generateUniqueNickname,
} from './nickname-generator';

describe('nickname-generator', () => {
  it('꾸밈말 × 음악가 조합이 1만 개 이상이고 중복 단어가 없다', () => {
    expect(NICKNAME_ADJECTIVES.length * NICKNAME_MUSICIANS.length).toBeGreaterThanOrEqual(10000);
    expect(new Set(NICKNAME_ADJECTIVES).size).toBe(NICKNAME_ADJECTIVES.length);
    expect(new Set(NICKNAME_MUSICIANS).size).toBe(NICKNAME_MUSICIANS.length);
  });

  it('모든 조합이 닉네임 규칙(2~20자, 공백 없음)을 지킨다', () => {
    for (const a of NICKNAME_ADJECTIVES) {
      for (const m of NICKNAME_MUSICIANS) {
        const n = a + m;
        expect(n.length).toBeGreaterThanOrEqual(2);
        expect(n.length).toBeLessThanOrEqual(20);
        expect(n).not.toMatch(/\s/);
      }
    }
  });

  it('꾸밈말 뒤에 음악가 이름이 붙는다', () => {
    const n = generateNickname(() => 0);
    expect(n).toBe(`${NICKNAME_ADJECTIVES[0]}${NICKNAME_MUSICIANS[0]}`);
  });

  it('이미 쓰는 닉네임이면 다른 닉네임을 고른다', async () => {
    const taken = new Set([`${NICKNAME_ADJECTIVES[0]}${NICKNAME_MUSICIANS[0]}`]);
    let call = 0;
    const seq = [0, 0, 0.5, 0.5];
    const rand = () => seq[call++ % seq.length];
    const n = await generateUniqueNickname(async (x) => taken.has(x), rand);
    expect(taken.has(n)).toBe(false);
  });

  it('계속 겹치면 숫자를 붙여서라도 만든다', async () => {
    const base = `${NICKNAME_ADJECTIVES[0]}${NICKNAME_MUSICIANS[0]}`;
    const n = await generateUniqueNickname(async (x) => x === base, () => 0);
    expect(n).toMatch(new RegExp(`^${base}\\d+$`));
    expect(n.length).toBeLessThanOrEqual(20);
  });
});
