/**
 * 욕설·금지어 검사 (닉네임, 채팅)
 *
 * - 숫자·기호를 끼워 넣어도 잡음: "시1발", "씨.발", "ㅅ!ㅂ"
 * - 정상 단어는 통과: "시발점", "등신대"
 * - 채팅은 띄어쓰기를 살려서 검사 ("다시 발표"가 걸리지 않게),
 *   닉네임은 짧아서 띄어쓰기까지 빼고 검사 ("시 발" 도 막음)
 */

/** 욕설·비속어 (소문자, 띄어쓰기 없는 형태) */
const PROFANITY = [
  // 씨발 계열
  '시발', '씨발', '씨바', '씨빨', '시빨', '씨팔', '시팔', '씌발', '쓰발', 'ㅅㅂ', 'ㅆㅂ', 'ㅅㅃ',
  // 병신 계열
  '병신', '븅신', '빙신', '병쉰', 'ㅄ', 'ㅂㅅ',
  // 새끼·좆·존나
  '개새끼', '개새기', '개색기', '개색끼', '개세끼', '개쉐이', '씹새', '썅', '쌍놈', '쌍년',
  '좆', '좇같', '존나', '졸라리', 'ㅈㄴ', 'ㅈ같', '지랄', 'ㅈㄹ',
  // 부모 욕
  '니애미', '니어미', '느금마', '느그엄마', '느개비', '니미럴', '엠창', '애미뒤', '애비없',
  // 사람 비하
  '미친놈', '미친년', '미친새끼', '또라이', '등신', '닥쳐', '닥치라', '염병', '씹할', '씹년', '씹놈',
  '걸레년', '창녀', '창놈', '꼴통',
  // 영어
  'fuck', 'fxck', 'shit', 'bitch', 'asshole', 'bastard',
];

/** 욕설과 글자가 겹치는 정상 단어 (검사 전에 지움) */
const ALLOWED = ['시발점', '시발역', '시발택시', '등신대', '등신불'];

/** 운영진·공식 계정으로 오해할 수 있는 닉네임 */
const RESERVED_NICKNAME = [
  '관리자', '운영자', '운영진', '운영팀', '반모', 'banmo', '공식', '고객센터', '고객지원',
  '시스템', 'admin', 'administrator', 'staff', '스태프', 'official', 'system',
  '알수없음', '탈퇴한회원', '탈퇴회원', '익명',
];

/** 검사용으로 다듬기: 소문자, 숫자·기호 제거 (keepSpaces=false면 띄어쓰기도 제거) */
function normalize(text: string, keepSpaces: boolean): string {
  let t = text.toLowerCase().normalize('NFC');
  for (const ok of ALLOWED) t = t.split(ok).join(' ');
  // 한글(완성형·자모)·영문·띄어쓰기만 남김
  t = t.replace(/[^가-힣ㄱ-ㅎㅏ-ㅣa-z\s]/g, '');
  return keepSpaces ? t.replace(/\s+/g, ' ') : t.replace(/\s+/g, '');
}

/** 욕설이 들어 있으면 그 단어, 없으면 null */
export function findProfanity(text: string, opts: { ignoreSpaces?: boolean } = {}): string | null {
  const t = normalize(text, !opts.ignoreSpaces);
  return PROFANITY.find((w) => t.includes(w)) ?? null;
}

/** 닉네임 검사: 문제가 있으면 안내 문구, 괜찮으면 null */
export function checkNickname(nickname: string, opts: { isAdmin?: boolean } = {}): string | null {
  const name = nickname.trim();
  if (name.length < 2 || name.length > 20) return '닉네임은 2~20자로 입력해주세요.';
  if (findProfanity(name, { ignoreSpaces: true })) return '욕설이나 비속어는 닉네임에 쓸 수 없어요.';
  if (!opts.isAdmin) {
    const t = normalize(name, false);
    const hit = RESERVED_NICKNAME.find((w) => t.includes(w));
    if (hit) return `'${hit}'처럼 운영진으로 오해할 수 있는 단어는 닉네임에 쓸 수 없어요.`;
  }
  return null;
}

export const CHAT_PROFANITY_MESSAGE = '욕설이나 비속어가 들어간 메시지는 보낼 수 없어요.';
