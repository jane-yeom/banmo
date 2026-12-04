import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ChatRoom } from './chat-room.entity';
import { ChatMessage } from './chat-message.entity';

@Injectable()
export class ChatService {
  constructor(
    @InjectRepository(ChatRoom)
    private readonly roomsRepository: Repository<ChatRoom>,
    @InjectRepository(ChatMessage)
    private readonly messagesRepository: Repository<ChatMessage>,
  ) {}

  async createRoom(senderId: string, receiverId: string, postId?: string, auditionId?: string): Promise<ChatRoom> {
    if (senderId === receiverId) throw new BadRequestException('자신과 채팅할 수 없습니다.');

    // 이미 존재하는 채팅방 반환
    const where1: Record<string, unknown> = { senderId, receiverId };
    const where2: Record<string, unknown> = { senderId: receiverId, receiverId: senderId };
    if (postId) { where1.postId = postId; where2.postId = postId; }
    if (auditionId) { where1.auditionId = auditionId; where2.auditionId = auditionId; }

    const existing = await this.roomsRepository.findOne({
      where: [where1 as any, where2 as any],
      relations: ['post', 'audition'],
    });
    if (existing) return existing;

    const room = this.roomsRepository.create({ senderId, receiverId, postId, auditionId: auditionId ?? null });
    const saved = await this.roomsRepository.save(room);

    // eager relation이 save() 후 자동 로딩 안 될 수 있으므로 재조회
    const found = await this.roomsRepository.findOne({
      where: { id: saved.id },
      relations: ['post', 'audition'],
    });
    if (!found) throw new NotFoundException('채팅방 생성 후 조회에 실패했습니다.');
    return found;
  }

  async getMyRooms(userId: string): Promise<ChatRoom[]> {
    return this.roomsRepository.find({
      where: [{ senderId: userId }, { receiverId: userId }],
      relations: ['post', 'audition'],
      order: { lastMessageAt: 'DESC' },
    });
  }

  async getRoomById(userId: string, roomId: string): Promise<ChatRoom> {
    const room = await this.roomsRepository.findOne({
      where: { id: roomId },
      relations: ['post', 'audition'],
    });
    if (!room) throw new NotFoundException('채팅방을 찾을 수 없습니다.');
    if (room.senderId !== userId && room.receiverId !== userId) {
      throw new ForbiddenException('접근 권한이 없습니다.');
    }
    return room;
  }

  async getMessages(userId: string, roomId: string): Promise<ChatMessage[]> {
    const room = await this.roomsRepository.findOne({ where: { id: roomId } });
    if (!room) throw new NotFoundException('채팅방을 찾을 수 없습니다.');
    if (room.senderId !== userId && room.receiverId !== userId) {
      throw new ForbiddenException('접근 권한이 없습니다.');
    }
    return this.messagesRepository.find({
      where: { roomId },
      order: { createdAt: 'ASC' },
    });
  }

  async saveMessage(senderId: string, roomId: string, content: string, imageUrl?: string): Promise<ChatMessage> {
    const room = await this.roomsRepository.findOne({ where: { id: roomId } });
    if (!room) throw new NotFoundException('채팅방을 찾을 수 없습니다.');
    if (room.senderId !== senderId && room.receiverId !== senderId) {
      throw new ForbiddenException('접근 권한이 없습니다.');
    }

    const created = this.messagesRepository.create({ roomId, senderId, content });
    if (imageUrl) (created as any).imageUrl = imageUrl;
    const saved = await this.messagesRepository.save(created);

    // eager relation(sender)이 save() 후 미로딩될 수 있으므로 재조회
    const message = await this.messagesRepository.findOne({ where: { id: saved.id } });

    await this.roomsRepository.update(roomId, {
      lastMessage: imageUrl ? '[이미지]' : content,
      lastMessageAt: new Date(),
      lastSenderId: senderId,
      isRead: false,
    });

    return message!;
  }

  async markAsRead(userId: string, roomId: string): Promise<void> {
    const room = await this.roomsRepository.findOne({ where: { id: roomId } });
    if (!room) throw new NotFoundException('채팅방을 찾을 수 없습니다.');
    if (room.receiverId !== userId && room.senderId !== userId) {
      throw new ForbiddenException('접근 권한이 없습니다.');
    }

    // 상대방이 보낸 메시지만 읽음 처리 (내가 보낸 메시지는 건드리지 않음)
    const otherId = room.senderId === userId ? room.receiverId : room.senderId;
    await this.messagesRepository.update(
      { roomId, isRead: false, senderId: otherId },
      { isRead: true },
    );
    // sender/receiver 모두 채팅방 열면 isRead 초기화 (양방향 읽음 처리)
    await this.roomsRepository.update(roomId, { isRead: true });
  }

  async getReceiverId(roomId: string, senderId: string): Promise<string> {
    const room = await this.roomsRepository.findOne({ where: { id: roomId } });
    if (!room) throw new NotFoundException('채팅방을 찾을 수 없습니다.');
    return room.senderId === senderId ? room.receiverId : room.senderId;
  }
}
