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
