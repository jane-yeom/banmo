'use client';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import apiClient from '@/lib/axios';
import { ChatRoom, ChatMessage } from '@/types';

export function useChatRooms() {
  return useQuery({
    queryKey: ['chatRooms'],
    queryFn: async () => {
      const { data } = await apiClient.get<ChatRoom[]>('/chat/rooms');
      return data;
    },
  });
}

export function useChatMessages(roomId: string) {
  return useQuery({
    queryKey: ['chatMessages', roomId],
    queryFn: async () => {
      const { data } = await apiClient.get<ChatMessage[]>(`/chat/rooms/${roomId}/messages`);
      return data;
    },
    enabled: !!roomId,
    // 채팅은 늘 새로 받아 옴: 방을 나갔다 다시 들어와도 그사이 온 메시지가 빠지지 않게
    // (전체 기본값은 1분 동안 저장해 둔 걸 그대로 보여 줘서, 방금 온 채팅이 사라져 보였음)
    staleTime: 0,
    refetchOnMount: 'always',
  });
}

export function useCreateChatRoom() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (dto: { receiverId: string; postId?: string }) =>
      apiClient.post<ChatRoom>('/chat/rooms', dto).then((r) => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['chatRooms'] }),
  });
}
