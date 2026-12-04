import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Like, MoreThanOrEqual, Repository } from 'typeorm';
import { Board, BoardTopic, BoardType } from './board.entity';
import { BoardLike } from './board-like.entity';
import { BoardTag } from './board-tag.entity';
import { BoardComment } from './board-comment.entity';
import { CreateBoardDto, CreateCommentDto } from './board.dto';
import { UserRole } from '../users/user.entity';
import { NotificationsService } from '../notifications/notifications.service';
import { UsersService } from '../users/users.service';

/** 도움된 답변으로 뽑히면 받는 신뢰 점수 */
export const ANSWER_ACCEPT_SCORE = 10;

@Injectable()
export class BoardService {
  constructor(
    @InjectRepository(Board)
    private readonly boardsRepository: Repository<Board>,
    @InjectRepository(BoardComment)
    private readonly commentsRepository: Repository<BoardComment>,
    @InjectRepository(BoardTag)
    private readonly boardTagRepository: Repository<BoardTag>,
    @InjectRepository(BoardLike)
    private readonly likesRepository: Repository<BoardLike>,
    private readonly notificationsService: NotificationsService,
    private readonly usersService: UsersService,
  ) {}

  async findAll(filter: {
    type?: BoardType;
    tag?: string;
    sort?: string;
    /** 라운지 주제방 */
    topic?: string;
    /** 고민상담소: waiting(답변 기다려요) · answered(답변 달렸어요) · solved(해결됐어요) */
    status?: string;
    page?: number;
    limit?: number;
  } = {}): Promise<{ data: Board[]; total: number; page: number; limit: number }> {
    const page = filter.page || 1;
    const limit = filter.limit || 20;

    const query = this.boardsRepository
      .createQueryBuilder('board')
      .leftJoinAndSelect('board.author', 'author')
      .where('1=1');

    if (filter.type) {
      query.andWhere('board.type = :type', { type: filter.type });
    }

    if (filter.tag) {
      query.andWhere('board.tags LIKE :tag', { tag: `%${filter.tag}%` });
    }

    if (filter.topic && (Object.values(BoardTopic) as string[]).includes(filter.topic)) {
      query.andWhere('board.topic = :topic', { topic: filter.topic });
    }

    // 답변 = 글쓴이가 아닌 사람이 단, 지워지지 않은 댓글
    const hasAnswer = `EXISTS (SELECT 1 FROM board_comments c WHERE c."boardId" = board.id AND c."authorId" <> board."authorId" AND c."isDeleted" = false)`;
    if (filter.status === 'waiting') {
      query.andWhere('board.isSolved = false').andWhere(`NOT ${hasAnswer}`);
    } else if (filter.status === 'answered') {
      query.andWhere('board.isSolved = false').andWhere(hasAnswer);
    } else if (filter.status === 'solved') {
      query.andWhere('board.isSolved = true');
    }

    switch (filter.sort) {
      case 'popular':
      case 'views':
        query.orderBy('board.viewCount', 'DESC').addOrderBy('board.createdAt', 'DESC');
        break;
      case 'likes':
        query.orderBy('board.likeCount', 'DESC').addOrderBy('board.createdAt', 'DESC');
        break;
      case 'comments':
        query.orderBy('board.commentCount', 'DESC');
        break;
      default:
        query.orderBy('board.createdAt', 'DESC');
    }

    const [data, total] = await query
      .skip((page - 1) * limit)
      .take(limit)
      .getManyAndCount();

    return { data: data.map((b) => this.sanitizeAnonymous(b)), total, page, limit };
  }

  async getHotBoards(limit = 3): Promise<Board[]> {
    const boards = await this.boardsRepository.find({
      where: [
        { type: BoardType.FREE, viewCount: MoreThanOrEqual(50) },
        { type: BoardType.FREE, commentCount: MoreThanOrEqual(5) },
      ],
      order: { viewCount: 'DESC', createdAt: 'DESC' },
      take: limit,
      relations: ['author'],
    });
    return boards.map((b) => this.sanitizeAnonymous(b));
  }

  async getRecentBoards(limit = 5): Promise<Board[]> {
    const boards = await this.boardsRepository.find({
      where: { type: BoardType.FREE },
      order: { createdAt: 'DESC' },
      take: limit,
      relations: ['author'],
    });
    return boards.map((b) => this.sanitizeAnonymous(b));
  }

  async getPopularTags(): Promise<BoardTag[]> {
    return this.boardTagRepository.find({
      order: { useCount: 'DESC' },
      take: 30,
    });
  }

  async searchTags(q: string): Promise<BoardTag[]> {
    if (!q || q.length < 1) return [];
    return this.boardTagRepository.find({
      where: { name: Like(`%${q}%`) },
      order: { useCount: 'DESC' },
      take: 10,
    });
  }

  async getBoardsByTag(
    tag: string,
    page: number,
    limit: number,
  ): Promise<{ data: Board[]; total: number; page: number; limit: number }> {
    const [data, total] = await this.boardsRepository
      .createQueryBuilder('board')
      .leftJoinAndSelect('board.author', 'author')
      .where('board.tags LIKE :tag', { tag: `%${tag}%` })
      .orderBy('board.createdAt', 'DESC')
      .skip((page - 1) * limit)
      .take(limit)
      .getManyAndCount();
    return { data: data.map((b) => this.sanitizeAnonymous(b)), total, page, limit };
  }

  async findOne(id: string, userId?: string): Promise<{ board: Board; comments: BoardComment[] }> {
    const board = await this.boardsRepository.findOne({
      where: { id },
      relations: ['author'],
    });
    if (!board) throw new NotFoundException('게시글을 찾을 수 없습니다.');

    if (!userId || userId !== board.authorId) {
      await this.boardsRepository.increment({ id }, 'viewCount', 1);
      board.viewCount += 1;
    }

    const comments = await this.commentsRepository.find({
      where: { boardId: id },
      order: { createdAt: 'ASC' },
    });

    const likedByMe = userId
      ? !!(await this.likesRepository.findOne({ where: { boardId: id, userId } }))
      : false;

    // 누가 썼는지는 서버가 판단해서 내 것/글쓴이 여부만 알려 줌 (익명이면 authorId를 내보내지 않음)
    const writerId = board.authorId;
    const sanitizedComments = comments.map((c) => {
      (c as any).isMine = !!userId && c.authorId === userId && !c.isDeleted;
      (c as any).isWriter = c.authorId === writerId && !c.isDeleted;
      return this.sanitizeAnonymousComment(c);
    });
    (board as any).isMine = !!userId && writerId === userId;
    (board as any).likedByMe = likedByMe;
    const sanitizedBoard = this.sanitizeAnonymous(board);

    return { board: sanitizedBoard, comments: sanitizedComments };
  }

  async create(userId: string, dto: CreateBoardDto): Promise<Board> {
    const isAnonymous = dto.type === BoardType.ANONYMOUS ? (dto.isAnonymous ?? true) : false;
    const tagsString = dto.tags && dto.tags.length > 0 ? dto.tags.join(',') : undefined;
    const board = this.boardsRepository.create({
      type: dto.type,
      title: dto.title,
      content: dto.content,
      isAnonymous,
      authorId: userId,
      tags: tagsString,
      // 주제방은 라운지(자유게시판) 글에만
      topic: dto.type === BoardType.FREE ? dto.topic ?? null : null,
    });
    const saved = await this.boardsRepository.save(board);

    if (dto.tags && dto.tags.length > 0) {
      await this.updateTagCounts(dto.tags);
    }

    return saved;
  }

  private async updateTagCounts(tags: string[]): Promise<void> {
    for (const tagName of tags) {
      const tag = await this.boardTagRepository.findOne({ where: { name: tagName } });
      if (tag) {
        await this.boardTagRepository.update(tag.id, { useCount: tag.useCount + 1 });
      } else {
        await this.boardTagRepository.save(
          this.boardTagRepository.create({ name: tagName, useCount: 1 }),
        );
      }
    }
  }

  async delete(userId: string, userRole: UserRole, id: string): Promise<void> {
    const board = await this.boardsRepository.findOne({ where: { id } });
    if (!board) throw new NotFoundException('게시글을 찾을 수 없습니다.');
    if (board.authorId !== userId && userRole !== UserRole.ADMIN) {
      throw new ForbiddenException('삭제 권한이 없습니다.');
    }
    await this.boardsRepository.remove(board);
  }

  async addComment(userId: string, boardId: string, dto: CreateCommentDto): Promise<BoardComment> {
    const board = await this.boardsRepository.findOne({ where: { id: boardId } });
    if (!board) throw new NotFoundException('게시글을 찾을 수 없습니다.');
    const content = dto.content?.trim();
    if (!content) throw new BadRequestException('댓글 내용을 입력해주세요.');

    // 답글: 같은 글의 댓글에만, 한 단계로 (답글에 답하면 원 댓글 아래로)
    let parent: BoardComment | null = null;
    if (dto.parentId) {
      parent = await this.commentsRepository.findOne({ where: { id: dto.parentId, boardId } });
      if (!parent) throw new NotFoundException('답글을 달 댓글을 찾을 수 없습니다.');
      if (parent.parentId) {
        parent = await this.commentsRepository.findOne({ where: { id: parent.parentId, boardId } });
        if (!parent) throw new NotFoundException('답글을 달 댓글을 찾을 수 없습니다.');
      }
    }

    // 고민상담소: 고민은 익명, 답변은 닉네임·등급 공개.
    // 단, 고민을 올린 사람이 자기 글에 다는 댓글은 익명 (화면에서 보내는 값에 기대지 않음)
    const isAnonymous = (board.isAnonymous || board.type === BoardType.ANONYMOUS) && userId === board.authorId;
    const comment = this.commentsRepository.create({
      boardId,
      authorId: userId,
      content,
      isAnonymous,
      parentId: parent?.id ?? null,
    });
    const saved = await this.commentsRepository.save(comment);

    await this.boardsRepository.increment({ id: boardId }, 'commentCount', 1);

    this.notificationsService
      .sendCommentNotification(userId, board.authorId, boardId, isAnonymous, content)
      .catch(() => {});
    // 원 댓글 작성자에게도 알림 (글쓴이와 같으면 위 알림으로 충분)
    if (parent && !parent.isDeleted && parent.authorId !== board.authorId) {
      this.notificationsService
        .sendReplyNotification(userId, parent.authorId, boardId, isAnonymous, content)
        .catch(() => {});
    }

    return saved;
  }

  async deleteComment(
    boardId: string,
    commentId: string,
    userId: string,
    userRole: UserRole,
  ): Promise<{ success: boolean }> {
    const comment = await this.commentsRepository.findOne({ where: { id: commentId, boardId } });
    if (!comment) throw new NotFoundException('댓글을 찾을 수 없습니다.');
    if (comment.authorId !== userId && userRole !== UserRole.ADMIN) {
      throw new ForbiddenException('삭제 권한이 없습니다.');
    }
    if (comment.isDeleted) throw new NotFoundException('댓글을 찾을 수 없습니다.');

    const replyCount = comment.parentId
      ? 0
      : await this.commentsRepository.count({ where: { boardId, parentId: comment.id } });
    const board = await this.boardsRepository.findOne({ where: { id: boardId } });
    const isAccepted = board?.acceptedCommentId === comment.id;

    if (replyCount > 0 || isAccepted) {
      // 답글이 있거나 "도움됐어요"로 뽑힌 답변이면 자리는 남김
      // 답글이 있으면 자리는 남기고 내용만 지움 (답글 흐름이 끊기지 않게)
      comment.isDeleted = true;
      comment.content = '';
      await this.commentsRepository.save(comment);
    } else {
      await this.commentsRepository.remove(comment);
      // 지운 답글이 마지막이었고 원 댓글이 이미 지워진 상태면 원 댓글 자리도 정리
      if (comment.parentId) {
        const parent = await this.commentsRepository.findOne({ where: { id: comment.parentId } });
        if (parent?.isDeleted) {
          const left = await this.commentsRepository.count({ where: { boardId, parentId: parent.id } });
          if (left === 0) await this.commentsRepository.remove(parent);
        }
      }
    }
    await this.boardsRepository.decrement({ id: boardId }, 'commentCount', 1);
    return { success: true };
  }

  /** 라운지 주제방별 최근 7일 새 글 수 */
  async getTopicSummary(): Promise<{ topic: BoardTopic; recent: number }[]> {
    const since = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    const rows: { topic: BoardTopic; recent: string }[] = await this.boardsRepository
      .createQueryBuilder('board')
      .select('board.topic', 'topic')
      .addSelect('COUNT(*)', 'recent')
      .where('board.type = :type', { type: BoardType.FREE })
      .andWhere('board.topic IS NOT NULL')
      .andWhere('board.createdAt >= :since', { since })
      .groupBy('board.topic')
      .getRawMany();
    const counts = new Map(rows.map((r) => [r.topic, Number(r.recent)]));
    return Object.values(BoardTopic).map((topic) => ({ topic, recent: counts.get(topic) ?? 0 }));
  }

  /**
   * 고민상담소: 글쓴이가 도움된 답변을 고름 → 해결됨, 답변자 신뢰 점수 +10.
   * 점수를 주는 일이라 한 번 고르면 바꿀 수 없음.
   */
  async acceptAnswer(boardId: string, commentId: string, userId: string): Promise<{ acceptedCommentId: string; isSolved: boolean }> {
    const board = await this.boardsRepository.findOne({ where: { id: boardId } });
    if (!board) throw new NotFoundException('게시글을 찾을 수 없습니다.');
    if (board.type !== BoardType.ANONYMOUS) throw new BadRequestException('고민상담소 글에서만 고를 수 있어요.');
    if (board.authorId !== userId) throw new ForbiddenException('고민을 올린 사람만 고를 수 있어요.');
    if (board.acceptedCommentId) throw new BadRequestException('이미 도움된 답변을 골랐어요.');

    const comment = await this.commentsRepository.findOne({ where: { id: commentId, boardId } });
    if (!comment || comment.isDeleted) throw new NotFoundException('답변을 찾을 수 없습니다.');
    if (comment.parentId) throw new BadRequestException('답글이 아닌 답변만 고를 수 있어요.');
    if (comment.authorId === userId) throw new BadRequestException('내 댓글은 고를 수 없어요.');

    board.acceptedCommentId = comment.id;
    board.isSolved = true;
    await this.boardsRepository.save(board);

    this.usersService.addTrustScore(comment.authorId, ANSWER_ACCEPT_SCORE, 'board_answer_accepted').catch(() => {});
    this.notificationsService.sendAnswerAcceptedNotification(comment.authorId, boardId).catch(() => {});

    return { acceptedCommentId: comment.id, isSolved: true };
  }

  /** 공감 누르기/취소 — 한 사람이 한 글에 한 번, 내 글에는 못 누름 */
  async toggleLike(boardId: string, userId: string): Promise<{ likeCount: number; liked: boolean }> {
    const board = await this.boardsRepository.findOne({ where: { id: boardId } });
    if (!board) throw new NotFoundException('게시글을 찾을 수 없습니다.');
    if (board.authorId === userId) throw new BadRequestException('내 글에는 공감할 수 없어요.');

    const existing = await this.likesRepository.findOne({ where: { boardId, userId } });
    if (existing) {
      await this.likesRepository.remove(existing);
    } else {
      await this.likesRepository.save(this.likesRepository.create({ boardId, userId }));
    }
    // 실제 누른 사람 수로 맞춰 둠 (예전 중복 공감 수도 여기서 바로잡힘)
    const likeCount = await this.likesRepository.count({ where: { boardId } });
    await this.boardsRepository.update({ id: boardId }, { likeCount });
    return { likeCount, liked: !existing };
  }

  /**
   * 공개 API로 나가는 작성자 정보는 화면에 필요한 것만 (이메일·전화·토큰 등은 절대 내보내지 않음).
   * 익명이면 누구인지 알 수 있는 값(id·등급·점수)도 지움.
   */
  private publicAuthor(author: any, anonymous: boolean) {
    if (!author) return null;
    if (anonymous) {
      return { id: null, nickname: '익명', profileImage: null, noteGrade: null, trustScore: null, isVerified: false };
    }
    return {
      id: author.id,
      nickname: author.nickname ?? null,
      profileImage: author.profileImage ?? null,
      noteGrade: author.noteGrade ?? null,
      trustScore: author.trustScore ?? null,
      isVerified: !!author.isVerified,
    };
  }

  private sanitizeAnonymous(board: Board): Board {
    (board as any).author = this.publicAuthor(board.author, board.isAnonymous);
    if (board.isAnonymous) (board as any).authorId = null;
    return board;
  }

  private sanitizeAnonymousComment(comment: BoardComment): BoardComment {
    if (comment.isDeleted) {
      // 지운 댓글은 누가 썼는지도 보이지 않게
      comment.content = '';
      comment.authorId = '';
      (comment as any).author = null;
      return comment;
    }
    (comment as any).author = this.publicAuthor(comment.author, comment.isAnonymous);
    if (comment.isAnonymous) (comment as any).authorId = null;
    return comment;
  }
}
