import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { PostCommentsService } from './post-comments.service';
import { Post } from './post.entity';
import { PostComment } from './post-comment.entity';
import { NotificationsService } from '../notifications/notifications.service';

describe('PostCommentsService (공고 공개 문의)', () => {
  let service: PostCommentsService;
  const post = { id: 'p1', authorId: 'owner', category: 'JOB_OFFER' };
  const postRepo = { findOne: jest.fn() };
  const commentRepo = {
    find: jest.fn(),
    findOne: jest.fn(),
    create: jest.fn((v) => v),
    save: jest.fn(async (v) => ({ id: 'new', createdAt: new Date(), isDeleted: false, ...v })),
    update: jest.fn(),
    remove: jest.fn(),
    count: jest.fn(),
  };
  const notifications = { sendPostCommentNotification: jest.fn().mockResolvedValue(undefined) };

  beforeEach(async () => {
    jest.clearAllMocks();
    postRepo.findOne.mockResolvedValue(post);
    const mod = await Test.createTestingModule({
      providers: [
        PostCommentsService,
        { provide: getRepositoryToken(Post), useValue: postRepo },
        { provide: getRepositoryToken(PostComment), useValue: commentRepo },
        { provide: NotificationsService, useValue: notifications },
      ],
    }).compile();
    service = mod.get(PostCommentsService);
  });

  it('목록: 작성자 정보는 공개용만, 내 것/공고 작성자 표시', async () => {
    commentRepo.find.mockResolvedValue([
      { id: 'c1', postId: 'p1', authorId: 'me', content: '리허설 몇 번인가요?', parentId: null, isDeleted: false,
        author: { id: 'me', nickname: '지원자', email: 'x@y.z', refreshToken: 't', noteGrade: 'EIGHTH' } },
      { id: 'c2', postId: 'p1', authorId: 'owner', content: '두 번이에요', parentId: 'c1', isDeleted: false,
        author: { id: 'owner', nickname: '공고주' } },
    ]);
    const list = await service.list('p1', 'me');
    expect(list[0].author).toEqual(expect.objectContaining({ nickname: '지원자', noteGrade: 'EIGHTH' }));
    expect(list[0].author).not.toHaveProperty('email');
    expect(list[0].author).not.toHaveProperty('refreshToken');
    expect(list[0].isMine).toBe(true);
    expect(list[1].isWriter).toBe(true);
  });

  it('빈 문의는 막음', async () => {
    await expect(service.add('p1', 'me', '   ')).rejects.toThrow(BadRequestException);
  });

  it('새 문의 → 공고 작성자에게 알림 (공고 링크)', async () => {
    commentRepo.findOne.mockResolvedValueOnce({ id: 'new', postId: 'p1', authorId: 'me', content: '질문', parentId: null, isDeleted: false, author: { id: 'me' } });
    const c = await service.add('p1', 'me', ' 질문 ');
    expect(commentRepo.create).toHaveBeenCalledWith({ postId: 'p1', authorId: 'me', content: '질문', parentId: null });
    expect(notifications.sendPostCommentNotification).toHaveBeenCalledWith('me', 'owner', '/jobs/p1', false, '질문'); // 푸시에 문의 내용
    expect(c.isMine).toBe(true);
  });

  it('답글의 답글은 원 문의 아래로, 원 문의 작성자에게 답글 알림', async () => {
    commentRepo.findOne
      .mockResolvedValueOnce({ id: 'r1', postId: 'p1', authorId: 'owner', parentId: 'c1' })
      .mockResolvedValueOnce({ id: 'c1', postId: 'p1', authorId: 'asker', parentId: null })
      .mockResolvedValueOnce(null);
    await service.add('p1', 'other', '저도 궁금해요', 'r1');
    expect(commentRepo.create).toHaveBeenCalledWith(expect.objectContaining({ parentId: 'c1' }));
    expect(notifications.sendPostCommentNotification).toHaveBeenCalledWith('other', 'asker', '/jobs/p1', true, expect.any(String));
  });

  it('남의 문의는 못 지움, 답글 있는 문의는 자리만 남김', async () => {
    commentRepo.findOne.mockResolvedValueOnce({ id: 'c1', postId: 'p1', authorId: 'asker', parentId: null, isDeleted: false });
    await expect(service.remove('p1', 'c1', 'me')).rejects.toThrow(ForbiddenException);

    commentRepo.findOne.mockResolvedValueOnce({ id: 'c1', postId: 'p1', authorId: 'asker', parentId: null, isDeleted: false });
    commentRepo.count.mockResolvedValueOnce(2);
    await service.remove('p1', 'c1', 'asker');
    expect(commentRepo.update).toHaveBeenCalledWith({ id: 'c1' }, { isDeleted: true, content: '' });
    expect(commentRepo.remove).not.toHaveBeenCalled();
  });
});
