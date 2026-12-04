import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  OnGatewayConnection,
  OnGatewayDisconnect,
  ConnectedSocket,
  MessageBody,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { ChatService } from './chat.service';
import { NotificationsService } from '../notifications/notifications.service';
import { CHAT_PROFANITY_MESSAGE, findProfanity } from '../common/word-filter';
import type { BookingResult } from './bookings.service';

interface AuthSocket extends Socket {
  userId?: string;
}

@WebSocketGateway({
  cors: {
    origin: [
      'http://localhost:3000',
      'https://banmo.kr',
      'https://www.banmo.kr',
      'https://frontend-production-9843d.up.railway.app',
      process.env.FRONTEND_URL,
    ].filter(Boolean),
    credentials: true,
  },
  transports: ['websocket', 'polling'],
})
export class ChatGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server: Server;

  constructor(
    private readonly chatService: ChatService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    private readonly notificationsService: NotificationsService,
  ) {}

  afterInit(server: Server) {
    this.notificationsService.setSocketServer(server);
  }

  async handleConnection(client: AuthSocket) {
    try {
      const token =
        client.handshake.auth?.token ||
        client.handshake.headers?.authorization?.replace('Bearer ', '');

      if (!token) {
        client.disconnect();
        return;
      }

      const payload = this.jwtService.verify(token, {
        secret: this.configService.get<string>('JWT_SECRET'),
      });

      client.userId = payload.sub;
      client.join(`user:${payload.sub}`);
    } catch (e: any) {
      client.disconnect();
    }
  }

  handleDisconnect(client: AuthSocket) {
  }

  @SubscribeMessage('joinRoom')
  async handleJoinRoom(
    @ConnectedSocket() client: AuthSocket,
    @MessageBody() roomId: string,
  ) {
    if (!client.userId) return client.disconnect();
    client.join(`room:${roomId}`);
    return { event: 'joinedRoom', data: { roomId } };
  }

  @SubscribeMessage('sendMessage')
  async handleSendMessage(
    @ConnectedSocket() client: AuthSocket,
    @MessageBody() body: { roomId: string; content: string },
  ) {
    if (!client.userId) return client.disconnect();
    const { roomId, content } = body;

    // 욕설이 들어간 메시지는 저장·전송하지 않고 보낸 사람에게만 알림
    if (typeof content === 'string' && findProfanity(content)) {
      return { event: 'messageRejected', data: { roomId, content, message: CHAT_PROFANITY_MESSAGE } };
    }

    const message = await this.chatService.saveMessage(client.userId, roomId, content);
    const receiverId = await this.chatService.getReceiverId(roomId, client.userId);

    // 채팅방 전체에 브로드캐스트
    this.server.to(`room:${roomId}`).emit('newMessage', message);
    // 상대방이 채팅방 밖에 있을 때 알림
    this.server.to(`user:${receiverId}`).emit('roomUpdated', { roomId, lastMessage: content });

    // 채팅 알림 전송 (비동기, 실패해도 무시)
    this.notificationsService
      .sendChatNotification(client.userId, receiverId, roomId, content)
      .catch(() => {});

    return { event: 'messageSent', data: message };
  }

  /** 반주 약속이 바뀌면 채팅방에 카드·안내를 뿌리고 상대에게 알림 */
  broadcastBooking(actorId: string, result: BookingResult) {
    const { booking, messages, updated } = result;
    const roomId = booking.roomId;
    const otherId = actorId === booking.payerId ? booking.accompanistId : booking.payerId;
    for (const b of updated ?? []) this.server.to(`room:${roomId}`).emit('bookingUpdated', b);
    this.server.to(`room:${roomId}`).emit('bookingUpdated', booking);
    for (const m of messages) this.server.to(`room:${roomId}`).emit('newMessage', m);
    const last = messages[messages.length - 1];
    if (!last) return;
    this.server.to(`user:${otherId}`).emit('roomUpdated', { roomId, lastMessage: last.content });
    this.notificationsService.sendChatNotification(actorId, otherId, roomId, last.content).catch(() => {});
  }

  @SubscribeMessage('sendImage')
  async handleSendImage(
    @ConnectedSocket() client: AuthSocket,
    @MessageBody() data: { roomId: string; imageUrl: string },
  ) {
    if (!client.userId) return client.disconnect();
    const { roomId, imageUrl } = data;

    const message = await this.chatService.saveMessage(client.userId, roomId, '[이미지]', imageUrl);
    const receiverId = await this.chatService.getReceiverId(roomId, client.userId);

    this.server.to(`room:${roomId}`).emit('newMessage', message);
    this.server.to(`user:${receiverId}`).emit('roomUpdated', { roomId, lastMessage: '[이미지]' });

    this.notificationsService
      .sendChatNotification(client.userId, receiverId, roomId, '[이미지]')
      .catch(() => {});

    return { event: 'imageSent', data: message };
  }

  @SubscribeMessage('markAsRead')
  async handleMarkAsRead(
    @ConnectedSocket() client: AuthSocket,
    @MessageBody() roomId: string,
  ) {
    if (!client.userId) return client.disconnect();
    await this.chatService.markAsRead(client.userId, roomId);
    this.server.to(`room:${roomId}`).emit('messagesRead', { roomId, userId: client.userId });
    return { event: 'markedAsRead', data: { roomId } };
  }
}
