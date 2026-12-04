import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Post } from './post.entity';
import { PostComment } from './post-comment.entity';
import { NotificationsService } from '../notifications/notifications.service';
import { UserRole } from '../users/user.entity';

export const POST_COMMENT_MAX = 1000;

@Injectable()
export class PostCommentsService {
  constructor(
    @InjectRepository(Post)
    private readonly postsRepository: Repository<Post>,
    @InjectRepository(PostComment)
    private readonly commentsRepository: Repository<PostComment>,
    private readonly notificationsService: NotificationsService,
  ) {}

  /** 공고 문의 목록 (누구나 볼 수 있음). 내 것/공고 작성자 여부는 서버가 알려 줌 */
  async list(postId: string, userId?: string) {
    const post = await this.postsRepository.findOne({ where: { id: postId } });
    if (!post) throw new NotFoundException('공고를 찾을 수 없습니다.');
    const comments = await this.commentsRepository.find({
      where: { postId },
      order: { createdAt: 'ASC' },
    });
    return comments.map((c) => this.toPublic(c, post.authorId, userId));
  }

  async add(postId: string, userId: string, content: string, parentId?: string) {
    const text = (content ?? '').trim();
    if (!text) throw new BadRequestException('문의 내용을 입력해주세요.');
    if (text.length > POST_COMMENT_MAX) throw new BadRequestException(`문의는 ${POST_COMMENT_MAX}자까지 쓸 수 있어요.`);

    const post = await this.postsRepository.findOne({ where: { id: postId } });
    if (!post) throw new NotFoundException('공고를 찾을 수 없습니다.');

    // 답글의 답글은 원 문의 아래에 붙임
    let parent: PostComment | null = null;
    if (parentId) {
      parent = await this.commentsRepository.findOne({ where: { id: parentId, postId } });
      if (!parent) throw new NotFoundException('답글을 달 문의를 찾을 수 없습니다.');
      if (parent.parentId) {
        parent = await this.commentsRepository.findOne({ where: { id: parent.parentId, postId } });
        if (!parent) throw new NotFoundException('답글을 달 문의를 찾을 수 없습니다.');
      }
    }

    const saved = await this.commentsRepository.save(
      this.commentsRepository.create({ postId, authorId: userId, content: text, parentId: parent?.id ?? null }),
    );

    const link = this.linkOf(post);
    // 공고 작성자에게 (본인 문의 제외)
    this.notificationsService
      .sendPostCommentNotification(userId, post.authorId, link, false, text)
      .catch(() => {});
    // 원 문의 작성자에게 답글 알림 (공고 작성자와 겹치면 위 알림으로 충분)
    if (parent && parent.authorId !== post.authorId) {
      this.notificationsService
        .sendPostCommentNotification(userId, parent.authorId, link, true, text)
        .catch(() => {});
    }

    const withAuthor = await this.commentsRepository.findOne({ where: { id: saved.id } });
    return this.toPublic(withAuthor ?? saved, post.authorId, userId);
  }

  async remove(postId: string, commentId: string, userId: string, userRole?: string) {
    const comment = await this.commentsRepository.findOne({ where: { id: commentId, postId } });
    if (!comment || comment.isDeleted) throw new NotFoundException('문의를 찾을 수 없습니다.');
    if (comment.authorId !== userId && userRole !== UserRole.ADMIN) {
      throw new ForbiddenException('내가 쓴 문의만 지울 수 있어요.');
    }

    const replyCount = comment.parentId
      ? 0
      : await this.commentsRepository.count({ where: { parentId: comment.id } });
    if (replyCount > 0) {
      // 답글이 있으면 자리만 남김
      await this.commentsRepository.update({ id: comment.id }, { isDeleted: true, content: '' });
    } else {
      await this.commentsRepository.remove(comment);
      // 지운 답글이 마지막이고 원 문의가 이미 지워진 자리라면 그것도 정리
      if (comment.parentId) {
        const parent = await this.commentsRepository.findOne({ where: { id: comment.parentId } });
        if (parent?.isDeleted) {
          const left = await this.commentsRepository.count({ where: { parentId: parent.id } });
          if (left === 0) await this.commentsRepository.remove(parent);
        }
      }
    }
    return { success: true };
  }

  private linkOf(post: Post) {
    const promo = String(post.category).startsWith('PROMO_') || String(post.category).startsWith('TRADE_');
    return promo ? `/promo/${post.id}` : `/jobs/${post.id}`;
  }

  /** 화면에 필요한 것만 (이메일·전화·토큰 등은 내보내지 않음) */
  private toPublic(c: PostComment, postAuthorId: string, userId?: string) {
    if (c.isDeleted) {
      return {
        id: c.id, postId: c.postId, parentId: c.parentId, content: '', isDeleted: true,
        createdAt: c.createdAt, author: null, isMine: false, isWriter: false,
      };
    }
    const a: any = c.author;
    return {
      id: c.id,
      postId: c.postId,
      parentId: c.parentId,
      content: c.content,
      isDeleted: false,
      createdAt: c.createdAt,
      author: a
        ? {
            id: a.id,
            nickname: a.nickname ?? null,
            profileImage: a.profileImage ?? null,
            noteGrade: a.noteGrade ?? null,
            trustScore: a.trustScore ?? null,
            isVerified: !!a.isVerified,
          }
        : null,
      isMine: !!userId && c.authorId === userId,
      isWriter: c.authorId === postAuthorId,
    };
  }
}
