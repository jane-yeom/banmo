'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import apiClient from '@/lib/axios';

/** 공고 공개 문의 (다른 지원자도 볼 수 있음) */
export interface PostComment {
  id: string;
  postId: string;
  parentId: string | null;
  content: string;
  isDeleted: boolean;
  createdAt: string;
  isMine: boolean;
  /** 공고 작성자가 단 글 */
  isWriter: boolean;
  author: {
    id: string;
    nickname: string | null;
    profileImage: string | null;
    noteGrade: string | null;
    trustScore: number | null;
  } | null;
}

const key = (postId: string) => ['postComments', postId];

export function usePostComments(postId: string) {
  return useQuery<PostComment[]>({
    queryKey: key(postId),
    queryFn: async () => (await apiClient.get(`/posts/${postId}/comments`)).data,
    enabled: !!postId,
  });
}

export function useAddPostComment(postId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ content, parentId }: { content: string; parentId?: string }) =>
      apiClient.post(`/posts/${postId}/comments`, { content, ...(parentId ? { parentId } : {}) }),
    onSuccess: () => qc.invalidateQueries({ queryKey: key(postId) }),
  });
}

export function useDeletePostComment(postId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (commentId: string) => apiClient.delete(`/posts/${postId}/comments/${commentId}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: key(postId) }),
  });
}
