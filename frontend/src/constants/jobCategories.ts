/**
 * 공고 세부 분류 — 한곳에서 관리.
 * 글 종류(모집중이에요/일자리구해요)가 이미 '구해요/할게요'를 말해 주므로 글쓰기 이름은 짧게,
 * 카드·목록 이름표(JOB_CATEGORY_LABEL)는 어느 쪽 글인지 알 수 있게.
 * 갓피플 취업·레슨인포·합하세의 실제 공고를 보고 정함 (2026-12).
 */
export type JobCategory = {
  value: string;
  /** 글쓰기 고르기 이름 */
  label: string;
  /** 고르기 시트의 묶음 (없으면 맨 아래) */
  group?: string;
  /** 고르기 시트에서 이름 밑 한 줄 설명 */
  desc?: string;
  /** 카드·목록 이름표 */
  badge: string;
  guide: string;
  placeholder: string;
};

export const OFFER_CATEGORIES: JobCategory[] = [
  {
    value: 'JOB_OFFER', label: '반주자', group: '연주·반주', desc: '예배·레슨·입시·연주회 반주', badge: '반주자 구함',
    guide: '반주자를 구하는 공고예요. 레퍼토리, 일정, 연습 횟수를 상세히 적어주세요.',
    placeholder: '예) 매주 화/목 오전 10시 성악 레슨 반주입니다.\n레퍼토리: 이탈리아 가곡, 독일 가곡\n연습 3회 + 본 연주 1회 예정입니다.',
  },
  {
    value: 'CONDUCTOR_OFFER', label: '지휘자', group: '연주·반주', desc: '찬양대·합창단 지휘', badge: '지휘자 구함',
    guide: '지휘자를 모시는 공고예요. 단체 규모, 연습 요일·시간, 사례비를 적어주세요.',
    placeholder: '예) 교회 찬양대(30명) 지휘자를 모십니다.\n주일 2부 예배 + 토요일 오후 연습\n사례비는 면접 후 협의합니다.',
  },
  {
    value: 'SOLOIST_OFFER', label: '솔리스트·성가대원', group: '연주·반주', desc: '예배 솔로, 파트 대원', badge: '솔리스트 구함',
    guide: '솔리스트나 성가대원을 구하는 공고예요. 파트, 날짜, 곡, 사례비를 적어주세요.',
    placeholder: '예) 주일 2부 예배 소프라노·알토 솔리스트를 모십니다.\n매주 주일 오전 9시 연습, 11시 예배',
  },
  {
    value: 'PERFORMANCE', label: '객원 연주자', group: '연주·반주', desc: '오케스트라·행사 객원', badge: '객원 연주자 구함',
    guide: '공연·행사에 함께할 객원 연주자를 구하는 공고예요. 악기, 날짜, 장소, 리허설 일정을 적어주세요.',
    placeholder: '예) 12월 19·20일 연주회 호른 객원 연주자를 구합니다.\n리허설 2회 + 본 공연, 장소: 서울 OO아트홀',
  },
  {
    value: 'LESSON_OFFER', label: '레슨 선생님', group: '가르치기', desc: '개인·입시 레슨', badge: '레슨 구함',
    guide: '레슨 선생님을 구하는 공고예요. 수준, 희망 횟수, 방문/화상 여부를 적어주세요.',
    placeholder: '예) 초등학생 피아노 레슨 선생님을 구합니다.\n바이엘 수준이며 주 2회 방문 레슨 원합니다.',
  },
  {
    value: 'ACADEMY_OFFER', label: '학원 강사', group: '가르치기', desc: '음악 학원 전임·파트', badge: '학원 강사 구함',
    guide: '음악 학원 강사를 구하는 공고예요. 전임·파트, 수업 요일·시간, 급여를 적어주세요.',
    placeholder: '예) 피아노 학원 파트 강사를 구합니다. (월·수·금 14~19시)\n초급~중급 학생 지도, 콩쿠르 지도 경험 우대합니다.',
  },
  {
    value: 'AFTERSCHOOL', label: '방과후·늘봄 강사', group: '가르치기', desc: '학교 방과후·늘봄 수업', badge: '방과후·늘봄 강사',
    guide: '방과후·늘봄학교 강사를 구하는 공고예요. 학교 위치, 수업 시간, 대상 학년을 적어주세요.',
    placeholder: '예) 초등학교 늘봄 바이올린 강사를 구합니다.\n월~금 오후 2~4시, 학교 내 악기 구비되어 있습니다.',
  },
  {
    value: 'ETC', label: '기타', badge: '기타',
    guide: '기타 음악 관련 공고예요. 내용을 상세히 작성해주세요.',
    placeholder: '예) 음악 관련 기타 공고입니다.\n자세한 내용을 입력해주세요.',
  },
];

export const SEEK_CATEGORIES: JobCategory[] = [
  {
    value: 'JOB_SEEK', label: '반주', group: '연주·반주', desc: '예배·레슨·입시·연주회 반주', badge: '반주 할게요',
    guide: '반주 일을 찾는 글이에요. 경력, 가능한 레퍼토리, 활동 지역을 적어주세요.',
    placeholder: '예) 음대 피아노과 졸업 후 반주 활동 중입니다.\n성악, 기악 반주 모두 가능합니다.\n강남/서초 지역 선호합니다.',
  },
  {
    value: 'CONDUCTOR_SEEK', label: '지휘', group: '연주·반주', desc: '찬양대·합창단 지휘', badge: '지휘 할게요',
    guide: '지휘 자리를 찾는 글이에요. 전공, 지휘 경력, 가능한 요일을 적어주세요.',
    placeholder: '예) 합창 지휘 전공, 교회 찬양대 지휘 8년 경력입니다.\n주일·토요일 가능합니다.',
  },
  {
    value: 'SOLOIST_SEEK', label: '솔리스트', group: '연주·반주', desc: '예배 솔로, 파트 대원', badge: '솔리스트 할게요',
    guide: '솔리스트·성가대 자리를 찾는 글이에요. 파트, 경력, 가능한 날을 적어주세요.',
    placeholder: '예) 성악 전공 소프라노입니다.\n주일 예배 솔리스트, 대타 모두 가능합니다.',
  },
  {
    value: 'PLAYER_SEEK', label: '객원 연주', group: '연주·반주', desc: '오케스트라·행사 객원', badge: '객원 연주 할게요',
    guide: '객원 연주 일을 찾는 글이에요. 악기, 경력, 가능한 날짜를 적어주세요.',
    placeholder: '예) 호른 전공, 오케스트라 객원 다수 경력 있습니다.\n12월 주말 가능합니다.',
  },
  {
    value: 'LESSON_SEEK', label: '레슨', group: '가르치기', desc: '개인·입시 레슨', badge: '레슨 할게요',
    guide: '레슨할 수 있다는 글이에요. 전공, 경력, 가능한 수준을 적어주세요.',
    placeholder: '예) 음대 출신으로 피아노 레슨 가능합니다.\n초급~중급 지도 가능하며 콩쿠르 준비 경험 있습니다.',
  },
  {
    value: 'ACADEMY_SEEK', label: '학원 강사', group: '가르치기', desc: '음악 학원 전임·파트', badge: '학원 강사 할게요',
    guide: '학원 강사 자리를 찾는 글이에요. 전공 악기, 경력, 희망 지역·요일을 적어주세요.',
    placeholder: '예) 피아노 전공 졸업 후 학원 강사를 희망합니다.\n파트 가능(화·목), 강남/서초 지역을 선호합니다.',
  },
  {
    value: 'ETC', label: '기타', badge: '기타',
    guide: '기타 음악 관련 글이에요. 내용을 상세히 작성해주세요.',
    placeholder: '예) 음악 관련 기타 글입니다.\n자세한 내용을 입력해주세요.',
  },
];

const ALL = [...OFFER_CATEGORIES, ...SEEK_CATEGORIES];

/** 카드·목록·상세에 붙는 이름표 */
export const JOB_CATEGORY_LABEL: Record<string, string> = Object.fromEntries(ALL.map((c) => [c.value, c.badge]));

export const findJobCategory = (value: string) => ALL.find((c) => c.value === value);

export const OFFER_VALUES = OFFER_CATEGORIES.map((c) => c.value);
/** 기타는 구해요/할게요 양쪽에 있어 '할게요' 쪽에서는 빼고 셈 */
export const SEEK_VALUES = SEEK_CATEGORIES.map((c) => c.value).filter((v) => v !== 'ETC');
export const isSeekCategory = (v: string) => SEEK_VALUES.includes(v);

/** 지원하기 버튼이 붙는 공고 (구해요, 기타 제외) */
export const APPLY_CATEGORIES = new Set(OFFER_VALUES.filter((v) => v !== 'ETC'));

/** 열려 있는 글의 상태 이름: 일자리구해요 글은 '구직중', 그 밖은 '모집중' */
export const activeStatusLabel = (category: string) => (isSeekCategory(category) ? '구직중' : '모집중');

/** '반주자 구함' → '#반주자구함' (해시태그 모양 이름표) */
export const toHashtag = (label: string) => `#${label.replace(/\s+/g, '')}`;

/** 해시태그를 누르면 갈 공고 목록 주소. 공고 분류가 아니면 null */
export const jobCategoryHref = (category: string): string | null => {
  if (!JOB_CATEGORY_LABEL[category]) return null;
  return `/jobs?${new URLSearchParams({ type: isSeekCategory(category) ? 'seek' : 'offer', category })}`;
};
