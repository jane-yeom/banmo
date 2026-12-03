import { IsArray, IsBoolean, IsEnum, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';
import { BoardTopic, BoardType } from './board.entity';

export class CreateBoardDto {
  @IsEnum(BoardType)
  type: BoardType;

  @IsString()
  @MaxLength(200)
  title: string;

  @IsString()
  content: string;

  @IsOptional()
  @IsBoolean()
  isAnonymous?: boolean;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  tags?: string[];

  /** 라운지 글의 주제방 */
  @IsOptional()
  @IsEnum(BoardTopic)
  topic?: BoardTopic;
}

export class CreateCommentDto {
  @IsString()
  content: string;

  @IsOptional()
  @IsBoolean()
  isAnonymous?: boolean;

  @IsOptional()
  @IsUUID()
  parentId?: string;
}
