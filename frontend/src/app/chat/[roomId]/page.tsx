'use client';

import { useEffect, useRef, useState, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Image from 'next/image';
import Link from 'next/link';
import { ChevronLeft, User, MoreVertical, Image as ImageIcon, Plus, CalendarCheck, Send, Ban, LockOpen, ChevronDown, Music, ShieldCheck, ClipboardList, Star, SlidersHorizontal } from 'lucide-react';
import ReviewModal from '@/components/common/ReviewModal';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { useChatMessages } from '@/hooks/useChat';
import { useAuthStore } from '@/store/auth.store';
import { useChatStore } from '@/store/chat.store';
import { useNotificationStore } from '@/store/notification.store';
import { getSocket } from '@/lib/socket';
import apiClient from '@/lib/axios';
import { uploadImage } from '@/lib/upload';
import { ChatMessage, ChatRoom } from '@/types';
import { GradeIcon, formatScore, DefaultAvatar } from '@/components/common/Icons';
import ImageEditor from '@/components/chat/ImageEditor';
import { StaffBadge, GradeText } from '@/components/common/GradeStaff';
import BookingSheet, { BookingPrefill } from '@/components/chat/BookingSheet';
import { BookingCard, AfterPerformanceCard, BookingPin } from '@/components/chat/BookingCard';
import { Booking, bookingApi, pinnedBooking } from '@/components/chat/booking';

interface RoomInfo {
  id: string;
  postId: string | null;
  post: { id: string; title: string; category?: string; authorId?: string; region?: string | null; payMin?: number | null } | null;
  /** 합창단 오디션 카드에서 시작한 채팅 (채팅을 건 사람 = 지원자, 받은 사람 = 반주자) */
  auditionId?: string | null;
  audition?: { id: string; org: string; title: string; venue: string | null; auditionDate: string } | null;
  senderId?: string;
  receiverId?: string;
  sender: { id: string; nickname: string | null; profileImage: string | null; noteGrade: string };
  receiver: { id: string; nickname: string | null; profileImage: string | null; noteGrade: string };
}

function formatTime(dateStr: string): string {
  return new Date(dateStr).toLocaleTimeString('ko-KR', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

function Avatar({ grade, score }: { src?: string | null; nickname?: string | null; grade?: string | null; score?: number | null }) {
  return <StaffBadge grade={grade} score={score} size={32} />;
}

export default function ChatRoomPage() {
  const { roomId } = useParams<{ roomId: string }>();
  const router = useRouter();
  const { user, accessToken, isRestoring } = useAuthStore();
  const { unreadCount, decrementUnread, setUnreadCount } = useChatStore();
  const { notifications, markAsRead: markNotifAsRead } = useNotificationStore();
  const qc = useQueryClient();

  const { data: initialMessages } = useChatMessages(roomId);
  const [room, setRoom] = useState<RoomInfo | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [connected, setConnected] = useState(false);
  const [showMenu, setShowMenu] = useState(false);
  const [imageUploading, setImageUploading] = useState(false);
  const [imagePreview, setImagePreview] = useState<{ file: File; url: string } | null>(null);
  const [imageEditing, setImageEditing] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [opponent, setOpponent] = useState<any>(null);
  const [showReviewModal, setShowReviewModal] = useState(false);
  // 반주 약속
  const [plusOpen, setPlusOpen] = useState(false);
  const [bookingSheet, setBookingSheet] = useState<{ open: boolean; revising: Booking | null }>({ open: false, revising: null });
  const containerRef = useRef<HTMLDivElement>(null);
  const messagesRef = useRef<HTMLDivElement>(null);
  const inputBarRef = useRef<HTMLDivElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const imageRef = useRef<HTMLInputElement>(null);
  const initialScrollDone = useRef(false);

  // 상대방 정보 (room에서 파생)
  const otherId = room
    ? room.sender.id === user?.id ? room.receiver.id : room.sender.id
    : null;

  // 차단 목록 조회
  const { data: blockList } = useQuery({
    queryKey: ['blockList'],
    queryFn: () => apiClient.get<{ id: string; blocked: { id: string } }[]>('/users/block/list').then(r => r.data),
    enabled: !!user,
  });
  const isBlocked = blockList?.some(b => b.blocked?.id === otherId) ?? false;

  // 이 채팅방의 반주 약속들 (카드·상단 바)
  const { data: bookings } = useQuery({
    queryKey: ['chatBookings', roomId],
    queryFn: () => bookingApi.list(roomId),
    enabled: !!user && !!roomId,
  });
  const bookingMap = new Map((bookings ?? []).map((b) => [b.id, b]));

  // 이 상대에게 (이 공고로) 이미 후기를 남겼는지
  const { data: myReviews } = useQuery({
    queryKey: ['myReviewsTo', otherId],
    queryFn: () => apiClient.get<{ postId: string | null }[]>(`/reviews/mine/${otherId}`).then((r) => r.data),
    enabled: !!user && !!otherId,
  });
  const reviewed = !!myReviews?.some((r) => r.postId === (room?.postId ?? null));
  const pinned = pinnedBooking(bookings);
  const upsertBooking = useCallback((b: Booking) => {
    qc.setQueryData<Booking[]>(['chatBookings', roomId], (prev = []) =>
      prev.some((x) => x.id === b.id) ? prev.map((x) => (x.id === b.id ? b : x)) : [...prev, b]);
  }, [qc, roomId]);

  const blockMutation = useMutation({
    mutationFn: (userId: string) => apiClient.post(`/users/block/${userId}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['blockList'] });
      toast.success('차단되었습니다');
      setShowMenu(false);
    },
    onError: () => toast.error('오류가 발생했습니다'),
  });

  const unblockMutation = useMutation({
    mutationFn: (userId: string) => apiClient.delete(`/users/block/${userId}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['blockList'] });
      toast.success('차단이 해제되었습니다');
      setShowMenu(false);
    },
    onError: () => toast.error('오류가 발생했습니다'),
  });

  const [mounted, setMounted] = useState(false);
  useEffect(() => { setMounted(true); }, []);

  // 키보드가 올라오면 화면 전체를 "보이는 영역"(visualViewport)에 딱 맞춤 (카톡처럼)
  //  - 높이 = 보이는 높이 → 입력창이 키보드 바로 위에 붙음
  //  - iOS가 페이지를 위로 밀어도(offsetTop) 같은 만큼 내려 → 상단 헤더가 그대로 보임
  const [keyboardOpen, setKeyboardOpen] = useState(false);
  useEffect(() => {
    const el = containerRef.current;
    const vv = window.visualViewport;
    if (!el || !vv) return;
    // 키보드가 열렸는지: window.innerHeight와 비교하면 안 됨
    //  (홈 화면 앱에서는 키보드가 뜰 때 innerHeight도 같이 줄어 "닫힘"으로 잘못 판단 →
    //   홈 인디케이터 여백(약 34pt)이 남아 입력창이 키보드 위에 떠 있었음)
    //  → 키보드 없을 때 가장 컸던 높이와 비교 + 입력칸에 포커스가 있는지로 판단
    let fullHeight = vv.height;
    let typing = false;
    const update = () => {
      fullHeight = Math.max(fullHeight, vv.height);
      el.style.height = `${vv.height}px`;
      el.style.transform = `translateY(${vv.offsetTop}px)`;
      setKeyboardOpen(typing || fullHeight - vv.height > 120);
    };
    const isField = (t: EventTarget | null) => t instanceof HTMLElement && (t.tagName === 'TEXTAREA' || t.tagName === 'INPUT');
    const onFocusIn = (e: FocusEvent) => { if (isField(e.target)) { typing = true; update(); } };
    const onFocusOut = (e: FocusEvent) => { if (isField(e.target)) { typing = false; setTimeout(update, 50); } };
    const onRotate = () => { fullHeight = 0; setTimeout(update, 300); }; // 가로·세로 바뀌면 기준 다시
    update();
    vv.addEventListener('resize', update);
    vv.addEventListener('scroll', update);
    window.addEventListener('resize', update);
    window.addEventListener('orientationchange', onRotate);
    el.addEventListener('focusin', onFocusIn);
    el.addEventListener('focusout', onFocusOut);
    // 채팅방에서는 문서 자체가 스크롤되지 않게 (iOS 바운스로 화면이 들뜨는 것 방지)
    const html = document.documentElement;
    const prev = [html.style.overflow, document.body.style.overflow];
    html.style.overflow = 'hidden';
    document.body.style.overflow = 'hidden';
    return () => {
      vv.removeEventListener('resize', update);
      vv.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
      window.removeEventListener('orientationchange', onRotate);
      el.removeEventListener('focusin', onFocusIn);
      el.removeEventListener('focusout', onFocusOut);
      [html.style.overflow, document.body.style.overflow] = prev;
    };
  }, []);

  // 뒤로가기: 앱 안에서 들어왔으면 직전 화면, 알림 등으로 바로 들어왔으면 채팅 목록
  const goBack = () => {
    if (window.history.length > 1) router.back();
    else router.push('/chat');
  };

  useEffect(() => {
    if (!mounted || isRestoring) return;
    if (!user) { router.push('/login'); return; }
  }, [mounted, isRestoring, user, router]);

  // 채팅방 입장 시 해당 방의 채팅 알림 자동 읽음 처리
  useEffect(() => {
    if (!roomId) return;
    const chatLink = `/chat/${roomId}`;
    const unreadChatNotifs = notifications.filter(
      n => n.type === 'CHAT_MESSAGE' && n.link === chatLink && !n.isRead
    );
    unreadChatNotifs.forEach(n => {
      markNotifAsRead(n.id);
      apiClient.patch(`/notifications/${n.id}/read`).catch(() => {});
    });
  }, [roomId, notifications, markNotifAsRead]);

  // 채팅방 정보 로드
  useEffect(() => {
    if (!roomId || !user) return;
    apiClient.get<RoomInfo>(`/chat/rooms/${roomId}`).then(({ data }) => {
      setRoom(data);
      const opponentId = data.sender.id === user.id ? data.receiver.id : data.sender.id;
      const hasApplied = data.post !== null;
      const profileEndpoint = hasApplied ? `/users/${opponentId}/full` : `/users/${opponentId}`;
      apiClient.get(profileEndpoint)
        .catch(() => apiClient.get(`/users/${opponentId}`))
        .then((res) => setOpponent(res.data?.data || res.data))
        .catch(() => {});
    });
  }, [roomId, user]);

  // 초기 메시지 세팅
  useEffect(() => {
    if (initialMessages) setMessages(initialMessages);
  }, [initialMessages]);

  // 스크롤 하단 이동 - scrollTop 방식이 scrollIntoView보다 신뢰성 높음
  const scrollToBottom = useCallback((smooth = true) => {
    const el = messagesRef.current;
    if (!el) return;
    if (smooth) {
      el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
    } else {
      el.scrollTop = el.scrollHeight;
    }
  }, []);

  // 키보드 열릴 때 메시지 목록 최하단 유지
  useEffect(() => {
    const onResize = () => { scrollToBottom(false); };
    window.visualViewport?.addEventListener('resize', onResize);
    return () => { window.visualViewport?.removeEventListener('resize', onResize); };
  }, [scrollToBottom]);

  useEffect(() => {
    if (messages.length === 0) return;
    // 초기 로드는 즉시 스크롤, 이후 새 메시지는 smooth
    const smooth = initialScrollDone.current;
    if (!initialScrollDone.current) initialScrollDone.current = true;
    scrollToBottom(smooth);
  }, [messages, scrollToBottom]);

  // Socket.io 연결
  useEffect(() => {
    if (!accessToken || !roomId) return;

    const socket = getSocket(accessToken);

    const onConnect = () => {
      setConnected(true);
      socket.emit('joinRoom', roomId);
      socket.emit('markAsRead', roomId);
      qc.invalidateQueries({ queryKey: ['chatRooms'] });
      // 채팅방 진입 즉시 unreadCount 갱신
      apiClient.get<ChatRoom[]>('/chat/rooms').then(({ data }) => {
        const { setUnreadCount } = useChatStore.getState();
        const userId = useAuthStore.getState().user?.id;
        const count = data.filter((r) => !r.isRead && r.lastSenderId !== userId).length;
        setUnreadCount(count);
      }).catch(() => {});
    };

    const onDisconnect = () => setConnected(false);

    const onNewMessage = (msg: ChatMessage) => {
      setMessages((prev) => {
        // 중복 방지
        if (prev.some((m) => m.id === msg.id)) return prev;
        return [...prev, msg];
      });
      // 저장해 둔 메시지 목록에도 넣어 둠 → 다시 들어왔을 때 서버 응답 전에도 방금 온 채팅이 보임
      qc.setQueryData<ChatMessage[]>(['chatMessages', roomId], (old) =>
        old && !old.some((m) => m.id === msg.id) ? [...old, msg] : old,
      );
      // 상대방 메시지면 즉시 읽음 처리
      if (msg.sender.id !== user?.id) {
        socket.emit('markAsRead', roomId);
      }
    };

    const onMessagesRead = ({ userId }: { roomId: string; userId: string }) => {
      if (userId !== user?.id) {
        // 상대방이 읽음 → 내가 보낸 메시지들의 isRead를 true로 갱신
        setMessages((prev) =>
          prev.map((m) =>
            m.sender.id === user?.id ? { ...m, isRead: true } : m,
          ),
        );
      }
    };

    const onRoomUpdated = () => {
      qc.invalidateQueries({ queryKey: ['chatRooms'] });
    };

    const onBookingUpdated = (b: Booking) => {
      if (b.roomId === roomId) upsertBooking(b);
    };

    // 욕설이 들어가 서버가 거절한 메시지: 알리고, 고칠 수 있게 입력창에 되돌려 둠
    const onMessageRejected = (data: { roomId: string; content: string; message: string }) => {
      if (data.roomId !== roomId) return;
      toast.error(data.message, { id: 'chat-rejected' });
      setInput((prev) => (prev ? prev : data.content));
    };

    if (socket.connected) {
      onConnect();
    }

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('newMessage', onNewMessage);
    socket.on('messagesRead', onMessagesRead);
    socket.on('roomUpdated', onRoomUpdated);
    socket.on('messageRejected', onMessageRejected);
    socket.on('bookingUpdated', onBookingUpdated);

    return () => {
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off('newMessage', onNewMessage);
      socket.off('messagesRead', onMessagesRead);
      socket.off('roomUpdated', onRoomUpdated);
      socket.off('messageRejected', onMessageRejected);
      socket.off('bookingUpdated', onBookingUpdated);
    };
  }, [accessToken, roomId, user?.id, qc, setUnreadCount, upsertBooking]);

  const sendMessage = useCallback(() => {
    const content = input.trim();
    if (!content || !accessToken) return;
    const socket = getSocket(accessToken);
    socket.emit('sendMessage', { roomId, content });
    setInput('');
    inputRef.current?.focus();
  }, [input, accessToken, roomId]);

  // 파일 선택 시 미리보기만 열기 (아직 업로드 안 함)
  const handleImageSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const url = URL.createObjectURL(file);
    setImagePreview({ file, url });
    if (imageRef.current) imageRef.current.value = '';
  };

  // 미리보기에서 확인 후 실제 전송
  const confirmImageSend = async () => {
    if (!imagePreview) return;
    const { file, url: previewUrl } = imagePreview;
    setImagePreview(null);
    URL.revokeObjectURL(previewUrl);
    setImageUploading(true);
    try {
      const url = await uploadImage(file);
      const socket = getSocket(accessToken!);
      socket.emit('sendImage', { roomId, imageUrl: url });
    } catch {
      toast.error('이미지 전송 실패');
    } finally {
      setImageUploading(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  // 상대방 정보
  const other = room
    ? room.sender.id === user?.id
      ? room.receiver
      : room.sender
    : null;

  // 약속 잡기 기본값: 공고에서 시작한 채팅이면 공고 내용으로 채움
  //  - 구직 글(반주자가 올린 글)이면 글쓴이가 반주자, 그 밖의 공고는 글쓴이가 구인자
  const bookingPrefill: BookingPrefill | undefined = room && otherId ? (() => {
    const post = room.post;
    const au = room.audition;
    if (!post && au) {
      return { title: `${au.org} 오디션 반주`, location: au.venue ?? undefined, accompanistId: room.receiver.id };
    }
    if (!post) return { accompanistId: otherId };
    const authorIsAccompanist = post.category === 'JOB_SEEK';
    const author = post.authorId;
    const accompanistId = author
      ? authorIsAccompanist ? author : (author === user?.id ? otherId : user!.id)
      : otherId;
    return { title: post.title, location: post.region ?? undefined, pay: post.payMin || undefined, accompanistId };
  })() : undefined;

  const scrollToBooking = (id: string) => {
    document.getElementById(`booking-${id}`)?.scrollIntoView({ block: 'center', behavior: 'smooth' });
  };

  const isPlain = (m?: ChatMessage) => !!m && (!(m as any).kind || (m as any).kind === 'TEXT');


  return (
    <div ref={containerRef} style={{ position: 'fixed', top: 0, left: 0, right: 0, height: '100dvh', display: 'flex', flexDirection: 'column', background: '#F9FAFB', overflow: 'hidden' }} onClick={() => showMenu && setShowMenu(false)}>
      {showReviewModal && otherId && (
        <ReviewModal
          revieweeId={otherId}
          revieweeName={other?.nickname ?? ''}
          postId={room?.postId ?? undefined}
          onSuccess={() => qc.invalidateQueries({ queryKey: ['myReviewsTo', otherId] })}
          onClose={() => setShowReviewModal(false)}
        />
      )}

      {user && otherId && (
        <BookingSheet
          open={bookingSheet.open}
          roomId={roomId}
          myId={user.id}
          otherId={otherId}
          otherName={other?.nickname ?? '상대'}
          prefill={bookingPrefill}
          revising={bookingSheet.revising}
          onClose={() => setBookingSheet({ open: false, revising: null })}
          onSent={(b) => { upsertBooking(b); qc.invalidateQueries({ queryKey: ['chatBookings', roomId] }); }}
        />
      )}

      {/* 사진 편집기 (자르기 · 모자이크 · 회전) */}
      {imagePreview && imageEditing && (
        <ImageEditor
          src={imagePreview.url}
          fileName={imagePreview.file.name}
          onCancel={() => setImageEditing(false)}
          onDone={(file, url) => {
            URL.revokeObjectURL(imagePreview.url);
            setImagePreview({ file, url });
            setImageEditing(false);
          }}
        />
      )}

      {/* 이미지 미리보기 모달 */}
      {imagePreview && !imageEditing && (
        <div
          onClick={() => { URL.revokeObjectURL(imagePreview.url); setImagePreview(null); }}
          style={{
            position: 'fixed', inset: 0, zIndex: 200,
            background: 'rgba(0,0,0,0.85)',
            display: 'flex', flexDirection: 'column',
            alignItems: 'center', justifyContent: 'center',
          }}
        >
          <div onClick={e => e.stopPropagation()} style={{ width: '100%', maxWidth: 480, padding: '0 20px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 20 }}>
            {/* 미리보기 이미지 */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={imagePreview.url}
              alt="미리보기"
              style={{ maxWidth: '100%', maxHeight: '60vh', borderRadius: 16, objectFit: 'contain' }}
            />
            <button
              onClick={() => setImageEditing(true)}
              style={{
                display: 'flex', alignItems: 'center', gap: 6,
                padding: '9px 16px', borderRadius: 99,
                background: 'rgba(255,255,255,0.14)', color: 'white',
                border: 'none', fontSize: 13, fontWeight: 600, cursor: 'pointer',
              }}
            >
              <SlidersHorizontal size={15} /> 편집 (자르기 · 모자이크)
            </button>
            <p style={{ color: 'rgba(255,255,255,0.7)', fontSize: 13 }}>이 사진을 전송하시겠습니까?</p>
            {/* 버튼 */}
            <div style={{ display: 'flex', gap: 12, width: '100%' }}>
              <button
                onClick={() => { URL.revokeObjectURL(imagePreview.url); setImagePreview(null); }}
                style={{
                  flex: 1, padding: '14px',
                  background: 'rgba(255,255,255,0.15)', color: 'white',
                  border: 'none', borderRadius: 14,
                  fontSize: 15, fontWeight: 600, cursor: 'pointer',
                }}
              >
                취소
              </button>
              <button
                onClick={confirmImageSend}
                style={{
                  flex: 1, padding: '14px',
                  background: '#37383C', color: '#FFFFFF',
                  border: 'none', borderRadius: 14,
                  fontSize: 15, fontWeight: 700, cursor: 'pointer',
                }}
              >
                전송
              </button>
            </div>
          </div>
        </div>
      )}
      {/* 채팅방 헤더 — 카톡처럼 왼쪽 뒤로가기 알약, 가운데 이름, 오른쪽 메뉴 알약 */}
      <div style={{
        flexShrink: 0, zIndex: 10,
        background: 'rgba(249, 250, 251, 0.92)',
        WebkitBackdropFilter: 'blur(16px)', backdropFilter: 'blur(16px)',
        padding: 'calc(env(safe-area-inset-top) + 8px) 12px 8px',
        display: 'grid', gridTemplateColumns: '1fr auto 1fr', alignItems: 'center', gap: 8,
      }}>
        <div style={{ display: 'flex' }}>
          <button
            type="button"
            onClick={goBack}
            aria-label={unreadCount > 0 ? `뒤로 가기, 안 읽은 채팅 ${unreadCount}개` : '뒤로 가기'}
            className="glass-light"
            style={{
              height: 44, minWidth: 44, borderRadius: 22, padding: unreadCount > 0 ? '0 14px 0 8px' : 0,
              display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 2, cursor: 'pointer',
            }}
          >
            <ChevronLeft size={26} color="#171719" strokeWidth={2} />
            {unreadCount > 0 && (
              <span style={{ fontSize: 16, fontWeight: 600, color: '#171719' }}>{unreadCount > 99 ? '99+' : unreadCount}</span>
            )}
          </button>
        </div>

        <div style={{ minWidth: 0, maxWidth: '46vw', textAlign: 'center' }}>
          <div style={{ fontSize: 17, fontWeight: 700, color: '#171719', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {other?.nickname ?? (other ? '익명' : '')}
          </div>
          {other && (
            <div style={{ display: 'flex', justifyContent: 'center' }}>
              <GradeText grade={other.noteGrade} score={opponent?.trustScore} style={{ fontSize: 11 }} />
            </div>
          )}
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
          {other && (
            <div className="glass-light" style={{ position: 'relative', height: 44, borderRadius: 22, display: 'flex', alignItems: 'center', padding: '0 4px' }}>
              <Link href={`/profile/${other.id}`} aria-label="상대 프로필" style={{ width: 40, height: 40, display: 'grid', placeItems: 'center' }}>
                <User size={21} color="#171719" strokeWidth={1.9} />
              </Link>
              <button
                type="button"
                onClick={(e) => { e.stopPropagation(); setShowMenu(v => !v); }}
                aria-label="더보기"
                style={{ width: 40, height: 40, display: 'grid', placeItems: 'center', background: 'none', border: 'none', cursor: 'pointer' }}
              >
                <MoreVertical size={21} color="#171719" strokeWidth={1.9} />
              </button>
              {showMenu && (
                <div style={{
                  position: 'absolute', top: 'calc(100% + 6px)', right: 0, zIndex: 20,
                  background: 'white', border: '1px solid #E5E7EB',
                  borderRadius: 10, boxShadow: '0 4px 12px rgba(0,0,0,0.1)',
                  minWidth: 130, overflow: 'hidden',
                }}>
                  <button
                    onClick={() => {
                      if (!otherId) return;
                      if (isBlocked) {
                        unblockMutation.mutate(otherId);
                      } else {
                        if (confirm(`${other.nickname ?? '상대방'}을 차단하시겠습니까?\n차단하면 이 사용자의 메시지를 받지 않습니다.`)) {
                          blockMutation.mutate(otherId);
                        }
                      }
                    }}
                    style={{
                      width: '100%', padding: '12px 16px',
                      background: 'none', border: 'none',
                      textAlign: 'left', fontSize: 14,
                      color: isBlocked ? '#5AAB7A' : '#EF4444',
                      cursor: 'pointer',
                    }}
                  >
                    {isBlocked
                      ? <><LockOpen size={14} strokeWidth={1.8} style={{ display: 'inline', marginRight: 4 }} />차단 해제</>
                      : <><Ban size={14} strokeWidth={1.8} style={{ display: 'inline', marginRight: 4 }} />차단하기</>
                    }
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
      {/* 진행 중인 반주 약속 — 대화가 길어져도 묻히지 않게 위에 고정 */}
      {pinned && user && (
        <div style={{ flexShrink: 0, background: 'rgba(249, 250, 251, 0.92)', paddingTop: 2 }}>
          <BookingPin booking={pinned} myId={user.id} otherName={other?.nickname ?? '상대'} onView={() => scrollToBooking(pinned.id)} />
        </div>
      )}

      {/* 연결 상태 */}
      {!connected && (
        <div className="text-center text-xs text-amber-600 py-1 bg-amber-50">
          연결 중...
        </div>
      )}

      {/* 프로필 미니 배너 */}
      {other && (
        <>
          <div
            onClick={() => setProfileOpen(!profileOpen)}
            style={{
              background: '#F7F7F8',
              borderBottom: '0.5px solid #EAEBEC',
              padding: '10px 16px', cursor: 'pointer',
              display: 'flex', alignItems: 'center',
              justifyContent: 'space-between',
            }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <div style={{
                width: 36, height: 36, borderRadius: '50%',
                background: '#F4F4F5', overflow: 'hidden',
                display: 'flex', alignItems: 'center',
                justifyContent: 'center', flexShrink: 0,
              }}>
                <StaffBadge grade={other.noteGrade} score={opponent?.trustScore} size={36} />
              </div>
              <div>
                <div style={{ fontSize: 13, fontWeight: 700 }}>
                  {opponent?.nickname || other.nickname}
                </div>
                <div style={{
                  fontSize: 11, color: '#1C1C1C',
                  display: 'flex', alignItems: 'center', gap: 4,
                }}>
                  <Music size={10} />
                  {opponent?.instruments?.join(', ') || '악기 미설정'}
                  {(opponent?.region) && ` · ${opponent.region}`}
                </div>
              </div>
            </div>
            <ChevronDown
              size={16} color="#9CA3AF"
              style={{
                transform: profileOpen ? 'rotate(180deg)' : 'rotate(0deg)',
                transition: 'transform 0.2s',
              }}
            />
          </div>

          {/* 펼쳐지는 프로필 상세 */}
          {profileOpen && opponent && (
            <div style={{
              background: 'white',
              borderBottom: '0.5px solid #EAEBEC',
              padding: '16px',
            }}>
              {/* 음표 등급 */}
              <div style={{
                display: 'flex', alignItems: 'center',
                gap: 8, marginBottom: 12,
              }}>
                <div style={{
                  background: '#F4F4F5', borderRadius: 99,
                  padding: '4px 12px', fontSize: 12,
                  color: '#000000', fontWeight: 600,
                  display: 'inline-flex', alignItems: 'center', gap: 4,
                }}>
                  <GradeText grade={opponent.noteGrade} score={opponent.trustScore} style={{ fontSize: 12, color: '#171719', fontWeight: 600 }} />
                </div>
                {opponent.isVerified && (
                  <div style={{
                    background: '#EAF6EF', color: '#5AAB7A',
                    fontSize: 11, fontWeight: 600,
                    padding: '4px 10px', borderRadius: 99,
                    display: 'flex', alignItems: 'center', gap: 3,
                  }}>
                    <ShieldCheck size={11} /> 인증
                  </div>
                )}
              </div>

              {/* 자기소개 */}
              {opponent.bio && opponent.isBioPublic && (
                <p style={{
                  fontSize: 13, color: '#444',
                  lineHeight: 1.6, marginBottom: 12,
                  background: '#F7F7F8', borderRadius: 8,
                  padding: '8px 12px',
                }}>
                  {opponent.bio}
                </p>
              )}

              {/* 악기 태그 */}
              {opponent.instruments?.length > 0 && (
                <div style={{
                  display: 'flex', flexWrap: 'wrap',
                  gap: 6, marginBottom: 12,
                }}>
                  {opponent.instruments.map((inst: string) => (
                    <span key={inst} style={{
                      background: '#F4F4F5', color: '#000000',
                      fontSize: 12, padding: '4px 10px',
                      borderRadius: 99, fontWeight: 500,
                    }}>
                      {inst}
                    </span>
                  ))}
                </div>
              )}

              {/* 버튼 */}
              <div style={{ display: 'flex', gap: 8 }}>
                <button
                  onClick={() => router.push(`/profile/${opponent.id}`)}
                  style={{
                    flex: 1, padding: '10px',
                    background: '#F4F4F5', color: '#000000',
                    border: 'none', borderRadius: 10,
                    fontSize: 13, fontWeight: 600,
                    cursor: 'pointer',
                    display: 'flex', alignItems: 'center',
                    justifyContent: 'center', gap: 5,
                  }}>
                  <User size={14} /> 전체 프로필 보기
                </button>
                {room?.post && (
                  <button
                    onClick={() => router.push(`/jobs/${room.post!.id}`)}
                    style={{
                      flex: 1, padding: '10px',
                      background: '#F7F7F8', color: '#6B7280',
                      border: 'none', borderRadius: 10,
                      fontSize: 13, fontWeight: 600,
                      cursor: 'pointer',
                      display: 'flex', alignItems: 'center',
                      justifyContent: 'center', gap: 5,
                    }}>
                    <ClipboardList size={14} /> 공고 보기
                  </button>
                )}
                {!room?.post && room?.audition && (
                  <button
                    onClick={() => router.push(`/auditions/${room.audition!.id}`)}
                    style={{
                      flex: 1, padding: '10px',
                      background: '#F7F7F8', color: '#6B7280',
                      border: 'none', borderRadius: 10,
                      fontSize: 13, fontWeight: 600,
                      cursor: 'pointer',
                      display: 'flex', alignItems: 'center',
                      justifyContent: 'center', gap: 5,
                    }}>
                    <ClipboardList size={14} /> 오디션 보기
                  </button>
                )}
              </div>
              {(room?.post || room?.audition) && otherId && !reviewed && (
                <button
                  onClick={() => setShowReviewModal(true)}
                  style={{
                    width: '100%', marginTop: 8, padding: '10px',
                    background: '#37383C', color: '#FFFFFF',
                    border: 'none', borderRadius: 10,
                    fontSize: 13, fontWeight: 600,
                    cursor: 'pointer',
                    display: 'flex', alignItems: 'center',
                    justifyContent: 'center', gap: 6,
                  }}>
                  <Star size={14} fill="white" strokeWidth={0} /> 후기 남기기
                </button>
              )}
            </div>
          )}
        </>
      )}

      {/* 메시지 목록 */}
      <div ref={messagesRef} className="flex-1 overflow-y-auto px-4 py-4 space-y-4">
        <div className="mx-auto max-w-3xl space-y-4">
          {messages.length === 0 && (
            <div className="flex justify-center py-8">
              <p className="text-sm text-gray-400">
                {other ? `${other.nickname ?? '상대방'}와 대화를 시작해보세요.` : '대화를 시작해보세요.'}
              </p>
            </div>
          )}

          {messages.map((msg, idx) => {
            const isMine = msg.sender.id === user?.id;
            const isLast = idx === messages.length - 1;
            const kind = (msg as any).kind as string | undefined;

            // 가운데 안내 문구 (약속 확정·예약금·완료 등)
            if (kind === 'SYSTEM') {
              return (
                <p key={msg.id} style={{ textAlign: 'center', fontSize: 12, color: '#70737C', lineHeight: 1.55, margin: '4px 24px', wordBreak: 'keep-all' }}>
                  {msg.content}
                </p>
              );
            }
            // 반주 약속 카드
            if (kind === 'BOOKING') {
              const bk = bookingMap.get((msg as any).bookingId);
              return (
                <div key={msg.id} className={`flex flex-col gap-1 ${isMine ? 'items-end' : 'items-start'}`}>
                  {bk && user ? (
                    <BookingCard
                      booking={bk}
                      myId={user.id}
                      otherName={other?.nickname ?? '상대'}
                      onChanged={upsertBooking}
                      onRevise={(b) => setBookingSheet({ open: true, revising: b })}
                      onReview={() => setShowReviewModal(true)}
                      reviewed={reviewed}
                    />
                  ) : (
                    <div style={{ fontSize: 13, color: '#989BA2' }}>{msg.content}</div>
                  )}
                  <p className="text-xs text-gray-400 px-1">{formatTime(msg.createdAt)}</p>
                </div>
              );
            }

            const showTime = isLast || !isPlain(messages[idx + 1]) || messages[idx + 1]?.sender.id !== msg.sender.id;
            const firstOfGroup = idx === 0 || !isPlain(messages[idx - 1]) || messages[idx - 1]?.sender.id !== msg.sender.id;

            return (
              <div
                key={msg.id}
                className={`flex items-end gap-2 ${isMine ? 'flex-row-reverse' : 'flex-row'}`}
              >
                {/* 상대방 아바타 (첫 메시지 또는 발신자 변경 시) */}
                {!isMine ? (
                  firstOfGroup ? (
                    <Avatar grade={(msg.sender as any).noteGrade ?? (msg.sender.id === other?.id ? other?.noteGrade : undefined)} score={msg.sender.id === other?.id ? opponent?.trustScore : undefined} />
                  ) : (
                    <div className="w-8 flex-shrink-0" />
                  )
                ) : null}

                <div className={`max-w-[72%] flex flex-col gap-0.5 ${isMine ? 'items-end' : 'items-start'}`}>
                  {/* 발신자 이름 (상대방, 첫 메시지) */}
                  {!isMine && firstOfGroup && (
                    <p className="text-xs text-gray-500 ml-1 mb-0.5">{msg.sender.nickname ?? '익명'}</p>
                  )}

                  {/* 말풍선 */}
                  {msg.imageUrl ? (
                    <div
                      style={{ maxWidth: 200, borderRadius: 12, overflow: 'hidden', cursor: 'pointer' }}
                      onClick={() => window.open(msg.imageUrl, '_blank')}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={msg.imageUrl}
                        alt="이미지"
                        style={{ width: '100%', display: 'block', borderRadius: 12 }}
                      />
                    </div>
                  ) : (
                    <div
                      className={`rounded-2xl px-4 py-2.5 text-sm leading-relaxed break-words ${
                        isMine
                          ? 'text-white rounded-br-sm'
                          : 'bg-white text-gray-800 border border-gray-100 shadow-sm rounded-bl-sm'
                      }`}
                      style={isMine ? { background: 'linear-gradient(135deg, #1C1C1C, #000000)' } : undefined}
                    >
                      {msg.content}
                    </div>
                  )}

                  {/* 시간 + 읽음 표시 */}
                  {showTime && (
                    <div className={`flex items-center gap-1 px-1 ${isMine ? 'flex-row-reverse' : 'flex-row'}`}>
                      {/* 내 메시지: 안읽음이면 "1" 배지, 읽었으면 "읽음" */}
                      {isMine && (
                        <span
                          style={{
                            fontSize: 10,
                            fontWeight: 700,
                            lineHeight: 1,
                            color: msg.isRead ? '#9CA3AF' : '#F59E0B',
                            minWidth: 14,
                            textAlign: 'center',
                          }}
                        >
                          {msg.isRead ? '읽음' : '1'}
                        </span>
                      )}
                      <p className="text-xs text-gray-400">{formatTime(msg.createdAt)}</p>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
          {/* 약속 시간 3시간 뒤: "연주는 잘 마쳤나요?" */}
          {pinned && user && (
            <div className="flex justify-start">
              <AfterPerformanceCard booking={pinned} myId={user.id} onChanged={upsertBooking} />
            </div>
          )}
          <div ref={bottomRef} />
        </div>
      </div>

      {/* 입력창 — 화면 맨 아래(키보드가 열리면 키보드 바로 위)에 붙음 */}
      <div
        ref={inputBarRef}
        className="flex-shrink-0 border-t border-gray-100 bg-white px-3"
        style={{
          paddingTop: 8,
          // 키보드가 열려 있으면 홈 인디케이터 여백이 필요 없어 바짝 붙임
          paddingBottom: keyboardOpen ? 8 : 'calc(env(safe-area-inset-bottom) + 8px)',
        }}
      >
        {/* + 메뉴: 사진 · 반주 약속 */}
        {plusOpen && (
          <div className="mx-auto max-w-3xl" style={{ display: 'flex', gap: 22, padding: '6px 6px 12px' }}>
            <PlusItem
              label="사진"
              icon={<ImageIcon size={22} color="#37383C" strokeWidth={1.8} />}
              onClick={() => { setPlusOpen(false); imageRef.current?.click(); }}
            />
            <PlusItem
              label="반주 약속"
              dark
              icon={<CalendarCheck size={22} color="#fff" strokeWidth={1.8} />}
              onClick={() => {
                setPlusOpen(false);
                if (pinned?.status === 'CONFIRMED') {
                  toast('이미 확정된 약속이 있어요. 바꾸려면 먼저 취소해 주세요.', { id: 'booking-exists' });
                  scrollToBooking(pinned.id);
                  return;
                }
                setBookingSheet({ open: true, revising: null });
              }}
            />
          </div>
        )}
        <div className="mx-auto flex items-end gap-2 max-w-3xl">
          <button
            type="button"
            onClick={() => setPlusOpen((v) => !v)}
            disabled={imageUploading}
            aria-label={plusOpen ? '메뉴 닫기' : '사진 · 반주 약속'}
            aria-expanded={plusOpen}
            style={{
              width: 40, height: 40, borderRadius: 20,
              background: plusOpen ? '#171719' : '#F1F2F4', border: 'none',
              cursor: 'pointer', flexShrink: 0,
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              transition: 'background .15s',
            }}
          >
            {imageUploading
              ? <span style={{ fontSize: 11, color: '#9CA3AF' }}>...</span>
              : <Plus size={20} color={plusOpen ? '#fff' : '#37383C'} strokeWidth={2} style={{ transform: plusOpen ? 'rotate(45deg)' : 'none', transition: 'transform .15s' }} />
            }
          </button>
          <input
            ref={imageRef}
            type="file"
            accept="image/*"
            onChange={handleImageSelect}
            style={{ display: 'none' }}
          />
          <textarea
            ref={inputRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="메시지를 입력하세요..."
            rows={1}
            className="flex-1 resize-none rounded-2xl border border-gray-200 px-4 py-2.5 text-sm focus:outline-none max-h-32 transition-colors"
            style={{ overflowY: 'auto' }}
          />
          <button
            onClick={sendMessage}
            disabled={!input.trim()}
            style={{
              width: 40, height: 40, borderRadius: 10,
              background: input.trim() ? '#37383C' : '#F4F4F5',
              border: 'none', cursor: input.trim() ? 'pointer' : 'default',
              flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center',
              transition: 'background 0.15s',
            }}
            aria-label="전송"
          >
            <Send size={18} color={input.trim() ? '#FFFFFF' : '#C2C4C8'} strokeWidth={2} />
          </button>
        </div>
        {/* 키보드 단축키 안내는 PC에서만 (휴대폰에는 Shift+Enter가 없음) */}
        <p className="chat-key-hint mt-1.5 text-center text-xs text-gray-400">Enter 전송 · Shift+Enter 줄바꿈</p>
        <style jsx>{`
          @media (hover: none), (max-width: 767px) { .chat-key-hint { display: none; } }
        `}</style>
      </div>
    </div>
  );
}

function PlusItem({ label, icon, dark, onClick }: { label: string; icon: React.ReactNode; dark?: boolean; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, background: 'none', border: 'none', cursor: 'pointer', padding: 0 }}>
      <span style={{ width: 52, height: 52, borderRadius: 16, display: 'grid', placeItems: 'center', background: dark ? '#171719' : '#F1F2F4' }}>{icon}</span>
      <span style={{ fontSize: 12, fontWeight: 600, color: dark ? '#171719' : '#37383C' }}>{label}</span>
    </button>
  );
}
