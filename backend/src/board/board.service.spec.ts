import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException, ForbiddenException } from '@nestjs/common';
import { BoardService } from './board.service';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Board, BoardType } from './board.entity';
import { BoardComment } from './board-comment.entity';
import { BoardTag } from './board-tag.entity';
import { BoardLike } from './board-like.entity';
import { UserRole } from '../users/user.entity';
import { NotificationsService } from '../notifications/notifications.service';
import { UsersService } from '../users/users.service';

describe('BoardService', () => {
  let service: BoardService;

  const mockBoardRepository = {
    create: jest.fn(),
    save: jest.fn(),
    find: jest.fn(),
    findOne: jest.fn(),
    delete: jest.fn(),
    remove: jest.fn(),
    count: jest.fn(),
    update: jest.fn().mockResolvedValue(undefined),
    increment: jest.fn().mockResolvedValue(undefined),
    decrement: jest.fn().mockResolvedValue(undefined),
    createQueryBuilder: jest.fn(() => ({
      leftJoinAndSelect: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      orderBy: jest.fn().mockReturnThis(),
      skip: jest.fn().mockReturnThis(),
      take: jest.fn().mockReturnThis(),
      getManyAndCount: jest.fn().mockResolvedValue([[], 0]),
    })),
  };

  const mockCommentRepository = {
    create: jest.fn(),
    save: jest.fn(),
    find: jest.fn().mockResolvedValue([]),
    findOne: jest.fn(),
    delete: jest.fn(),
    remove: jest.fn(),
    count: jest.fn().mockResolvedValue(0),
  };

  const mockBoardTagRepository = {
    create: jest.fn(),
    save: jest.fn(),
    find: jest.fn().mockResolvedValue([]),
    findOne: jest.fn(),
    delete: jest.fn(),
  };

  const mockNotificationsService = {
    sendCommentNotification: jest.fn().mockResolvedValue(undefined),
    sendReplyNotification: jest.fn().mockResolvedValue(undefined),
    sendAnswerAcceptedNotification: jest.fn().mockResolvedValue(undefined),
  };

  const mockUsersService = {
    findById: jest.fn(),
    addTrustScore: jest.fn().mockResolvedValue(undefined),
  };

  const mockLikeRepository = {
    create: jest.fn((v) => v),
    save: jest.fn(async (v) => v),
    findOne: jest.fn(),
    remove: jest.fn(),
    count: jest.fn().mockResolvedValue(0),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        BoardService,
        {
          provide: getRepositoryToken(Board),
          useValue: mockBoardRepository,
        },
        {
          provide: getRepositoryToken(BoardComment),
          useValue: mockCommentRepository,
        },
        {
          provide: getRepositoryToken(BoardTag),
          useValue: mockBoardTagRepository,
        },
        {
          provide: getRepositoryToken(BoardLike),
          useValue: mockLikeRepository,
        },
        {
          provide: NotificationsService,
          useValue: mockNotificationsService,
        },
        {
          provide: UsersService,
          useValue: mockUsersService,
        },
      ],
    }).compile();

    service = module.get<BoardService>(BoardService);
    jest.clearAllMocks();
  });

  // ─── 자유게시판 테스트 ──────────────────────────────────────────
  describe('자유게시판', () => {
    it('게시글 목록 조회 성공', async () => {
      const mockBoards = [
        { id: '1', title: '테스트', type: BoardType.FREE, isAnonymous: false, createdAt: new Date() },
      ];
      // findAll은 createQueryBuilder를 사용하므로 getManyAndCount mock 설정
      mockBoardRepository.createQueryBuilder.mockReturnValue({
        leftJoinAndSelect: jest.fn().mockReturnThis(),
        where: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        orderBy: jest.fn().mockReturnThis(),
        skip: jest.fn().mockReturnThis(),
        take: jest.fn().mockReturnThis(),
        getManyAndCount: jest.fn().mockResolvedValue([mockBoards, 1]),
      });

      const result = await service.findAll({ type: BoardType.FREE });
      expect(result).toBeDefined();
      expect(Array.isArray(result.data)).toBe(true);
      expect(result.total).toBe(1);
    });

    it('게시글 작성 성공', async () => {
      const dto = { title: '테스트 글', content: '내용', type: BoardType.FREE };
      const mockBoard = { id: '1', ...dto, authorId: 'user-1', isAnonymous: false };
      mockBoardRepository.create.mockReturnValue(mockBoard);
      mockBoardRepository.save.mockResolvedValue(mockBoard);

      const result = await service.create('user-1', dto as any);
      expect(result).toBeDefined();
      expect(result.id).toBe('1');
      expect(mockBoardRepository.save).toHaveBeenCalled();
    });

    it('게시글 상세 조회 성공 + 조회수 증가', async () => {
      const mockBoard = {
        id: '1', title: '테스트', viewCount: 5, authorId: 'user-1',
        isAnonymous: false, author: { id: 'user-1', nickname: '김철수' },
      };
      mockBoardRepository.findOne.mockResolvedValue(mockBoard);
      mockBoardRepository.update.mockResolvedValue(undefined);

      const result = await service.findOne('1', 'other-user');
      expect(result).toBeDefined();
      expect(result.board).toBeDefined();
      expect(result.board.viewCount).toBe(6);
      expect(mockBoardRepository.increment).toHaveBeenCalledWith({ id: '1' }, 'viewCount', 1);
    });

    it('존재하지 않는 게시글 조회시 NotFoundException', async () => {
      mockBoardRepository.findOne.mockResolvedValue(null);

      await expect(service.findOne('999')).rejects.toThrow(NotFoundException);
    });

    it('게시글 삭제 성공 - 본인', async () => {
      const mockBoard = { id: '1', authorId: 'user-1', title: '테스트' };
      mockBoardRepository.findOne.mockResolvedValue(mockBoard);
      mockBoardRepository.remove.mockResolvedValue(mockBoard);

      await expect(
        service.delete('user-1', UserRole.USER, '1'),
      ).resolves.not.toThrow();
    });

    it('게시글 삭제 실패 - 타인', async () => {
      const mockBoard = { id: '1', authorId: 'user-1', title: '테스트' };
      mockBoardRepository.findOne.mockResolvedValue(mockBoard);

      await expect(
        service.delete('user-2', UserRole.USER, '1'),
      ).rejects.toThrow(ForbiddenException);
    });

    it('게시글 삭제 성공 - 관리자', async () => {
      const mockBoard = { id: '1', authorId: 'user-1', title: '테스트' };
      mockBoardRepository.findOne.mockResolvedValue(mockBoard);
      mockBoardRepository.remove.mockResolvedValue(mockBoard);

      await expect(
        service.delete('admin-1', UserRole.ADMIN, '1'),
      ).resolves.not.toThrow();
    });
  });

  // ─── 익명게시판 테스트 ──────────────────────────────────────────
  describe('익명게시판', () => {
    it('익명 게시글 작성 성공', async () => {
      const dto = {
        title: '익명 테스트',
        content: '익명 내용',
        type: BoardType.ANONYMOUS,
        isAnonymous: true,
      };
      const mockBoard = { id: '2', ...dto, authorId: 'user-1' };
      mockBoardRepository.create.mockReturnValue(mockBoard);
      mockBoardRepository.save.mockResolvedValue(mockBoard);

      const result = await service.create('user-1', dto as any);
      expect(result).toBeDefined();
      expect(result.isAnonymous).toBe(true);
    });

    it('익명 게시글 조회시 작성자 닉네임 익명 처리', async () => {
      const mockBoard = {
        id: '2', title: '익명글', type: BoardType.ANONYMOUS,
        isAnonymous: true,
        author: { id: 'user-1', nickname: '김철수', profileImage: 'profile.jpg' },
        viewCount: 0,
      };
      mockBoardRepository.findOne.mockResolvedValue(mockBoard);
      mockBoardRepository.increment.mockResolvedValue(undefined);

      const result = await service.findOne('2');
      expect(result.board.isAnonymous).toBe(true);
      expect((result.board.author as any).nickname).toBe('익명');
      expect((result.board.author as any).profileImage).toBeNull();
    });
  });

  // ─── 댓글 테스트 ───────────────────────────────────────────────
  describe('댓글', () => {
    it('댓글 작성 성공', async () => {
      const mockBoard = { id: '1', authorId: 'user-2', title: '테스트' };
      const mockComment = { id: 'c1', content: '댓글입니다', authorId: 'user-1' };
      mockBoardRepository.findOne.mockResolvedValue(mockBoard);
      mockCommentRepository.create.mockReturnValue(mockComment);
      mockCommentRepository.save.mockResolvedValue(mockComment);

      const result = await service.addComment('user-1', '1', {
        content: '댓글입니다',
        isAnonymous: false,
      } as any);
      expect(result).toBeDefined();
      expect(result.content).toBe('댓글입니다');
    });

    it('존재하지 않는 게시글에 댓글 작성시 NotFoundException', async () => {
      mockBoardRepository.findOne.mockResolvedValue(null);

      await expect(
        service.addComment('user-1', '999', { content: '댓글', isAnonymous: false } as any),
      ).rejects.toThrow(NotFoundException);
    });

    it('댓글 삭제 성공 - 본인', async () => {
      const mockComment = {
        id: 'c1', content: '댓글', authorId: 'user-1', boardId: '1',
      };
      mockCommentRepository.findOne.mockResolvedValue(mockComment);
      mockCommentRepository.remove.mockResolvedValue(mockComment);

      const result = await service.deleteComment('1', 'c1', 'user-1', UserRole.USER);
      expect(result).toEqual({ success: true });
    });

    it('댓글 삭제 실패 - 타인', async () => {
      const mockComment = {
        id: 'c1', content: '댓글', authorId: 'user-1', boardId: '1',
      };
      mockCommentRepository.findOne.mockResolvedValue(mockComment);

      await expect(
        service.deleteComment('1', 'c1', 'user-2', UserRole.USER),
      ).rejects.toThrow(ForbiddenException);
    });

    it('댓글 삭제 성공 - 관리자', async () => {
      const mockComment = {
        id: 'c1', content: '댓글', authorId: 'user-1', boardId: '1',
      };
      mockCommentRepository.findOne.mockResolvedValue(mockComment);
      mockCommentRepository.remove.mockResolvedValue(mockComment);

      const result = await service.deleteComment('1', 'c1', 'admin-1', UserRole.ADMIN);
      expect(result).toEqual({ success: true });
    });

    it('빈 댓글은 등록 안 됨', async () => {
      mockBoardRepository.findOne.mockResolvedValue({ id: '1', authorId: 'user-2' });
      await expect(
        service.addComment('user-1', '1', { content: '   ' } as any),
      ).rejects.toThrow('댓글 내용을 입력해주세요.');
    });

    it('고민상담소: 고민 올린 사람의 댓글은 익명, 다른 사람 답변은 닉네임', async () => {
      mockBoardRepository.findOne.mockResolvedValue({
        id: '1', authorId: 'asker', type: BoardType.ANONYMOUS, isAnonymous: true,
      });
      mockCommentRepository.create.mockImplementation((v) => v);
      mockCommentRepository.save.mockImplementation(async (v) => v);

      const mine = await service.addComment('asker', '1', { content: '감사해요', isAnonymous: false } as any);
      expect(mine.isAnonymous).toBe(true);

      const answer = await service.addComment('senior', '1', { content: '답변', isAnonymous: true } as any);
      expect(answer.isAnonymous).toBe(false);
      expect(mockNotificationsService.sendCommentNotification)
        .toHaveBeenCalledWith('senior', 'asker', '1', false, expect.any(String));
    });
  });

  describe('답글', () => {
    beforeEach(() => {
      mockBoardRepository.findOne.mockResolvedValue({
        id: '1', authorId: 'writer', type: BoardType.FREE, isAnonymous: false,
      });
      mockCommentRepository.create.mockImplementation((v) => v);
      mockCommentRepository.save.mockImplementation(async (v) => v);
    });

    it('댓글에 답글 달기 + 원 댓글 작성자에게 알림', async () => {
      mockCommentRepository.findOne.mockResolvedValueOnce({
        id: 'c1', boardId: '1', authorId: 'commenter', parentId: null, isDeleted: false,
      });

      const result = await service.addComment('replier', '1', { content: '답글', parentId: 'c1' } as any);
      expect(result.parentId).toBe('c1');
      expect(mockNotificationsService.sendReplyNotification)
        .toHaveBeenCalledWith('replier', 'commenter', '1', false, '답글');
    });

    it('답글에 답하면 원 댓글 아래로 붙음 (한 단계)', async () => {
      mockCommentRepository.findOne
        .mockResolvedValueOnce({ id: 'r1', boardId: '1', authorId: 'a', parentId: 'c1', isDeleted: false })
        .mockResolvedValueOnce({ id: 'c1', boardId: '1', authorId: 'b', parentId: null, isDeleted: false });

      const result = await service.addComment('replier', '1', { content: '답글', parentId: 'r1' } as any);
      expect(result.parentId).toBe('c1');
    });

    it('다른 글의 댓글에는 답글 못 닮', async () => {
      mockCommentRepository.findOne.mockResolvedValueOnce(null);
      await expect(
        service.addComment('replier', '1', { content: '답글', parentId: 'other' } as any),
      ).rejects.toThrow(NotFoundException);
    });

    it('글쓴이 댓글에 답하면 알림은 한 번만 (글쓴이에게)', async () => {
      mockCommentRepository.findOne.mockResolvedValueOnce({
        id: 'c1', boardId: '1', authorId: 'writer', parentId: null, isDeleted: false,
      });
      await service.addComment('replier', '1', { content: '답글', parentId: 'c1' } as any);
      expect(mockNotificationsService.sendCommentNotification).toHaveBeenCalledTimes(1);
      expect(mockNotificationsService.sendReplyNotification).not.toHaveBeenCalled();
    });

    it('답글 달린 댓글을 지우면 자리는 남기고 내용만 지움', async () => {
      const parent = { id: 'c1', boardId: '1', authorId: 'user-1', parentId: null, isDeleted: false, content: '원 댓글' };
      mockCommentRepository.findOne.mockResolvedValueOnce(parent);
      mockCommentRepository.count.mockResolvedValueOnce(2);

      await service.deleteComment('1', 'c1', 'user-1', UserRole.USER);
      expect(parent.isDeleted).toBe(true);
      expect(parent.content).toBe('');
      expect(mockCommentRepository.remove).not.toHaveBeenCalled();
      expect(mockBoardRepository.decrement).toHaveBeenCalledWith({ id: '1' }, 'commentCount', 1);
    });

    it('지워진 댓글의 마지막 답글을 지우면 원 댓글 자리도 정리', async () => {
      const reply = { id: 'r1', boardId: '1', authorId: 'user-1', parentId: 'c1', isDeleted: false };
      const parent = { id: 'c1', boardId: '1', authorId: 'x', parentId: null, isDeleted: true };
      mockCommentRepository.findOne.mockResolvedValueOnce(reply).mockResolvedValueOnce(parent);
      mockCommentRepository.count.mockResolvedValueOnce(0);

      await service.deleteComment('1', 'r1', 'user-1', UserRole.USER);
      expect(mockCommentRepository.remove).toHaveBeenCalledWith(reply);
      expect(mockCommentRepository.remove).toHaveBeenCalledWith(parent);
    });

    it('지운 댓글은 상세에서 작성자가 보이지 않음', async () => {
      mockBoardRepository.findOne.mockResolvedValue({ id: '1', authorId: 'writer', viewCount: 0, author: {} });
      mockCommentRepository.find.mockResolvedValueOnce([
        { id: 'c1', authorId: 'user-1', content: '', isDeleted: true, author: { nickname: '졸린쇼팽' } },
      ]);
      const { comments } = await service.findOne('1');
      expect(comments[0].authorId).toBe('');
      expect((comments[0] as any).author).toBeNull();
    });
  });

  describe('공개 작성자 정보', () => {
    const fullUser = {
      id: 'u1', nickname: '졸린쇼팽', profileImage: 'p.png', noteGrade: 'QUARTER', trustScore: 82,
      isVerified: true, email: 'a@b.c', phone: '010', resetToken: 'secret', kakaoId: 'k',
    };

    it('상세: 이메일·전화·토큰은 내보내지 않음', async () => {
      mockBoardRepository.findOne.mockResolvedValue({ id: '1', authorId: 'u1', viewCount: 0, isAnonymous: false, author: { ...fullUser } });
      mockCommentRepository.find.mockResolvedValueOnce([
        { id: 'c1', authorId: 'u1', content: '댓글', isDeleted: false, isAnonymous: false, author: { ...fullUser } },
      ]);
      const { board, comments } = await service.findOne('1');
      for (const author of [board.author, comments[0].author] as any[]) {
        expect(Object.keys(author).sort()).toEqual(
          ['id', 'isVerified', 'nickname', 'noteGrade', 'profileImage', 'trustScore'],
        );
        expect(author.nickname).toBe('졸린쇼팽');
      }
    });

    it('목록: 익명 글은 닉네임·id·등급 모두 숨김', async () => {
      const qb = {
        leftJoinAndSelect: jest.fn().mockReturnThis(), where: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(), orderBy: jest.fn().mockReturnThis(),
        skip: jest.fn().mockReturnThis(), take: jest.fn().mockReturnThis(),
        getManyAndCount: jest.fn().mockResolvedValue([[{ id: '1', isAnonymous: true, author: { ...fullUser } }], 1]),
      };
      mockBoardRepository.createQueryBuilder.mockReturnValueOnce(qb as any);
      const { data } = await service.findAll({ type: BoardType.ANONYMOUS });
      expect(data[0].author).toEqual({
        id: null, nickname: '익명', profileImage: null, noteGrade: null, trustScore: null, isVerified: false,
      });
    });
  });

  describe('고민상담소', () => {
    const question = () => ({
      id: 'q1', authorId: 'asker', type: BoardType.ANONYMOUS, isAnonymous: true,
      acceptedCommentId: null as string | null, isSolved: false,
    });

    it('도움된 답변 고르기 → 해결됨 + 답변자 신뢰 점수 + 알림', async () => {
      const board = question();
      mockBoardRepository.findOne.mockResolvedValue(board);
      mockBoardRepository.save.mockImplementation(async (v) => v);
      mockCommentRepository.findOne.mockResolvedValueOnce({ id: 'a1', boardId: 'q1', authorId: 'senior', parentId: null, isDeleted: false });

      const result = await service.acceptAnswer('q1', 'a1', 'asker');
      expect(result).toEqual({ acceptedCommentId: 'a1', isSolved: true });
      expect(board.isSolved).toBe(true);
      expect(mockUsersService.addTrustScore).toHaveBeenCalledWith('senior', 10, 'board_answer_accepted');
      expect(mockNotificationsService.sendAnswerAcceptedNotification).toHaveBeenCalledWith('senior', 'q1');
    });

    it('고민 올린 사람만 고를 수 있음', async () => {
      mockBoardRepository.findOne.mockResolvedValue(question());
      await expect(service.acceptAnswer('q1', 'a1', 'someone')).rejects.toThrow(ForbiddenException);
    });

    it('한 번 고르면 다시 못 고름 (점수 중복 방지)', async () => {
      mockBoardRepository.findOne.mockResolvedValue({ ...question(), acceptedCommentId: 'a1', isSolved: true });
      await expect(service.acceptAnswer('q1', 'a2', 'asker')).rejects.toThrow('이미 도움된 답변을 골랐어요.');
    });

    it('내 댓글이나 답글은 못 고름', async () => {
      mockBoardRepository.findOne.mockResolvedValue(question());
      mockCommentRepository.findOne.mockResolvedValueOnce({ id: 'c', boardId: 'q1', authorId: 'asker', parentId: null, isDeleted: false });
      await expect(service.acceptAnswer('q1', 'c', 'asker')).rejects.toThrow('내 댓글은 고를 수 없어요.');
      mockCommentRepository.findOne.mockResolvedValueOnce({ id: 'r', boardId: 'q1', authorId: 'senior', parentId: 'a1', isDeleted: false });
      await expect(service.acceptAnswer('q1', 'r', 'asker')).rejects.toThrow('답글이 아닌 답변만 고를 수 있어요.');
    });

    it('공감: 누르면 +1, 다시 누르면 취소 (누른 사람 수로 저장)', async () => {
      mockBoardRepository.findOne.mockResolvedValue(question());
      mockLikeRepository.findOne.mockResolvedValueOnce(null);
      mockLikeRepository.count.mockResolvedValueOnce(1);
      expect(await service.toggleLike('q1', 'me')).toEqual({ likeCount: 1, liked: true });
      expect(mockLikeRepository.save).toHaveBeenCalled();
      expect(mockBoardRepository.update).toHaveBeenCalledWith({ id: 'q1' }, { likeCount: 1 });

      mockLikeRepository.findOne.mockResolvedValueOnce({ id: 'x', boardId: 'q1', userId: 'me' });
      mockLikeRepository.count.mockResolvedValueOnce(0);
      expect(await service.toggleLike('q1', 'me')).toEqual({ likeCount: 0, liked: false });
      expect(mockLikeRepository.remove).toHaveBeenCalled();
      expect(mockBoardRepository.update).toHaveBeenCalledWith({ id: 'q1' }, { likeCount: 0 });
    });

    it('내 글에는 공감 못 누름', async () => {
      mockBoardRepository.findOne.mockResolvedValue(question());
      await expect(service.toggleLike('q1', 'asker')).rejects.toThrow('내 글에는 공감할 수 없어요.');
    });

    it('상세: 익명 글·댓글의 authorId는 숨기고 내 것/글쓴이 여부만', async () => {
      mockBoardRepository.findOne.mockResolvedValue({ ...question(), viewCount: 0, author: { id: 'asker', nickname: '진짜닉' } });
      mockLikeRepository.findOne.mockResolvedValueOnce(null);
      mockCommentRepository.find.mockResolvedValueOnce([
        { id: 'c1', authorId: 'asker', isAnonymous: true, isDeleted: false, content: '감사해요', author: { id: 'asker', nickname: '진짜닉' } },
        { id: 'c2', authorId: 'senior', isAnonymous: false, isDeleted: false, content: '답변', author: { id: 'senior', nickname: '노래하는바흐' } },
      ]);
      const { board, comments } = await service.findOne('q1', 'asker');
      expect(board.authorId).toBeNull();
      expect((board as any).isMine).toBe(true);
      expect(comments[0].authorId).toBeNull();
      expect((comments[0] as any).isWriter).toBe(true);
      expect((comments[0] as any).author.nickname).toBe('익명');
      expect(comments[1].authorId).toBe('senior');
      expect((comments[1] as any).isWriter).toBe(false);
    });
  });
});
