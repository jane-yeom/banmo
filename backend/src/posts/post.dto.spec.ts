import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CreatePostDto } from './post.dto';

const base = { title: '제목', content: '내용', payType: 'NEGOTIABLE', payMin: 0 };
const errors = async (extra: object) =>
  (await validate(plainToInstance(CreatePostDto, { ...base, ...extra }))).map((e) => e.property);

describe('공고 세부 분류', () => {
  it.each([
    'ACADEMY_OFFER', 'ACADEMY_SEEK', 'CONDUCTOR_OFFER', 'CONDUCTOR_SEEK', 'SOLOIST_OFFER', 'SOLOIST_SEEK', 'PLAYER_SEEK',
  ])('새 분류 %s 로 글을 쓸 수 있음', async (category) => {
    expect(await errors({ category })).toEqual([]);
  });

  it('없는 분류는 막음', async () => {
    expect(await errors({ category: 'NOPE' })).toContain('category');
  });
});

describe('외부 지원 링크', () => {
  it('http(s) 주소를 받음', async () => {
    expect(await errors({ category: 'JOB_OFFER', applyUrl: 'https://cafe.daum.net/choral/abc' })).toEqual([]);
  });
  it('비워 두거나 지울 수 있음', async () => {
    expect(await errors({ category: 'JOB_OFFER', applyUrl: null })).toEqual([]);
    expect(await errors({ category: 'JOB_OFFER', applyUrl: '' })).toEqual([]);
  });
  it('주소가 아니거나 위험한 형식은 막음', async () => {
    expect(await errors({ category: 'JOB_OFFER', applyUrl: '그냥 글자' })).toContain('applyUrl');
    expect(await errors({ category: 'JOB_OFFER', applyUrl: 'javascript:alert(1)' })).toContain('applyUrl');
  });
  it('빈 글자는 null 로 저장', () => {
    expect(plainToInstance(CreatePostDto, { ...base, category: 'JOB_OFFER', applyUrl: '  ' }).applyUrl).toBeNull();
  });
});

describe('원문 접수 마감', () => {
  it('YYYY-MM-DD 날짜를 받고, 비우면 null', async () => {
    expect(await errors({ category: 'JOB_OFFER', applyUrl: 'https://a.com', applyDeadline: '2026-12-20' })).toEqual([]);
    expect(plainToInstance(CreatePostDto, { ...base, category: 'JOB_OFFER', applyDeadline: '' }).applyDeadline).toBeNull();
  });
  it('날짜 형식이 아니면 막음', async () => {
    expect(await errors({ category: 'JOB_OFFER', applyDeadline: '12월 20일' })).toContain('applyDeadline');
  });
});
