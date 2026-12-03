'use client';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import apiClient from '@/lib/axios';

export interface BoardPost {
  id: string;
  type: 'FREE' | 'ANONYMOUS' | 'NOTICE';
  title: string;
  content: string;
  /** 익명 글이면 서버가 숨겨서 null */
  authorId: string | null;
  isAnonymous: boolean;
  viewCount: number;
  commentCount: number;
  tags: string[];
  createdAt: string;
  updatedAt: string;
  /** 라운지 주제방 (자유 글만) */
  topic?: BoardTopic | null;
  /** 공감 수 */
  likeCount?: number;
  /** 고민상담소: 해결 여부 / 도움된 답변 */
  isSolved?: boolean;
  acceptedCommentId?: string | null;
  /** 상세에서만: 내 글인지, 내가 공감했는지 */
  isMine?: boolean;
  likedByMe?: boolean;
  author: {
    id: string | null;
    nickname: string | null;
    profileImage: string | null;
    noteGrade: string | null;
    trustScore: number | null;
  } | null;
}

export type BoardTopic = 'ACCOMPANIST' | 'LESSON' | 'REVIEW' | 'INFO' | 'TALK';

export const BOARD_TOPICS: { value: BoardTopic; label: string }[] = [
  { value: 'ACCOMPANIST', label: '반주자 라운지' },
  { value: 'LESSON',      label: '레슨 이야기' },
  { value: 'REVIEW',      label: '연주 후기' },
  { value: 'INFO',        label: '정보 공유' },
  { value: 'TALK',        label: '잡담' },
];

export type CounselStatus = 'waiting' | 'answered' | 'solved';

export interface BoardComment {
  id: string;
  boardId: string;
  authorId: string;
  content: string;
  isAnonymous: boolean;
  createdAt: string;
  /** 답글이면 원 댓글 id */
  parentId: string | null;
  /** 답글이 남아 있어 자리만 남은 지운 댓글 */
  isDeleted: boolean;
  /** 서버가 알려 줌: 내 댓글인지, 글쓴이 댓글인지 (익명이라 authorId가 없어도) */
  isMine?: boolean;
  isWriter?: boolean;
  author: {
    id: string;
    nickname: string | null;
    profileImage: string | null;
    noteGrade?: string | null;
    trustScore?: number | null;
  } | null;
}

export function useBoardPosts(params?: {
  type?: string;
  tag?: string;
  sort?: string;
  topic?: string;
  status?: CounselStatus;
  page?: number;
  limit?: number;
}) {
  return useQuery<{ data: BoardPost[]; total: number; page: number; limit: number }>({
    queryKey: ['board', params],
    queryFn: async () => {
      const p = new URLSearchParams();
      if (params?.type) p.set('type', params.type);
      if (params?.tag) p.set('tag', params.tag);
      if (params?.sort) p.set('sort', params.sort);
      if (params?.topic) p.set('topic', params.topic);
      if (params?.status) p.set('status', params.status);
      if (params?.page) p.set('page', String(params.page));
      if (params?.limit) p.set('limit', String(params.limit));
      const res = await apiClient.get(`/board?${p.toString()}`);
      return res.data;
    },
  });
}

export function useBoardPost(id: string) {
  return useQuery<{ board: BoardPost; comments: BoardComment[] }>({
    queryKey: ['board', id],
    queryFn: async () => {
      const res = await apiClient.get(`/board/${id}`);
      return res.data;
    },
    enabled: !!id,
  });
}

export function useCreateBoardPost() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: {
      type: string;
      title: string;
      content: string;
      isAnonymous?: boolean;
      tags?: string[];
      topic?: BoardTopic;
    }) => apiClient.post('/board', data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['board'] }),
  });
}

export function useDeleteBoardPost() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiClient.delete(`/board/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['board'] }),
  });
}

export function useAddComment() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ boardId, content, parentId }: { boardId: string; content: string; parentId?: string }) =>
      apiClient.post(`/board/${boardId}/comments`, { content, ...(parentId ? { parentId } : {}) }),
    onSuccess: (_data, vars) => qc.invalidateQueries({ queryKey: ['board', vars.boardId] }),
  });
}

export function useDeleteComment() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ boardId, commentId }: { boardId: string; commentId: string }) =>
      apiClient.delete(`/board/${boardId}/comments/${commentId}`),
    onSuccess: (_data, vars) => qc.invalidateQueries({ queryKey: ['board', vars.boardId] }),
  });
}

/** 라운지 주제방별 최근 7일 새 글 수 */
export function useTopicSummary() {
  return useQuery<{ topic: BoardTopic; recent: number }[]>({
    queryKey: ['board', 'topics', 'summary'],
    queryFn: async () => (await apiClient.get('/board/topics/summary')).data,
    staleTime: 60_000,
  });
}

/** 공감 누르기/취소 (한 사람 한 번) */
export function useToggleLike() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (boardId: string) =>
      apiClient.post<{ likeCount: number; liked: boolean }>(`/board/${boardId}/like`).then((r) => r.data),
    onSuccess: (_d, boardId) => qc.invalidateQueries({ queryKey: ['board', boardId] }),
  });
}

/** 고민상담소: 글쓴이가 도움된 답변 고르기 (한 번만) */
export function useAcceptAnswer() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ boardId, commentId }: { boardId: string; commentId: string }) =>
      apiClient.post(`/board/${boardId}/comments/${commentId}/accept`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['board'] }),
  });
}
