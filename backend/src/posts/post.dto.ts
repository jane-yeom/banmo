import {
  IsEnum,
  IsString,
  IsInt,
  IsOptional,
  IsArray,
  IsBoolean,
  Min,
  MaxLength,
  IsUUID,
  IsUrl,
  ValidateIf,
  Matches,
} from 'class-validator';
import { Type, Transform } from 'class-transformer';
import { PostCategory, PayType, PostStatus } from './post.entity';

export class CreatePostDto {
  @IsString()
  @MaxLength(100)
  title: string;

  @IsString()
  content: string;

  @IsEnum(PostCategory)
  category: PostCategory;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  instruments?: string[];

  @IsOptional()
  @IsString()
  region?: string;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  payText?: string;

  @IsEnum(PayType)
  payType: PayType;

  @IsInt()
  @Min(0)
  payMin: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  payMax?: number;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  imageUrls?: string[];

  @IsOptional()
  @IsString()
  date?: string;

  @IsOptional()
  @IsString()
  venue?: string;

  /** 외부 지원 링크: 있으면 반모 안 지원·채팅 대신 이 주소에서 지원 (빈 글자는 null) */
  @IsOptional()
  @Transform(({ value }) => (typeof value === 'string' && value.trim() === '' ? null : typeof value === 'string' ? value.trim() : value))
  @ValidateIf((o) => o.applyUrl !== null && o.applyUrl !== undefined)
  @IsUrl({ protocols: ['http', 'https'], require_protocol: true })
  @MaxLength(500)
  applyUrl?: string | null;

  /** 외부 지원 공고의 원문 접수 마감 (YYYY-MM-DD, 비우면 null) */
  @IsOptional()
  @Transform(({ value }) => (typeof value === 'string' && value.trim() === '' ? null : value))
  @ValidateIf((o) => o.applyDeadline !== null && o.applyDeadline !== undefined)
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: '접수 마감 날짜 형식이 올바르지 않습니다.' })
  applyDeadline?: string | null;
}

export class UpdatePostDto {
  @IsOptional()
  @IsString()
  @MaxLength(100)
  title?: string;

  @IsOptional()
  @IsString()
  content?: string;

  @IsOptional()
  @IsEnum(PostCategory)
  category?: PostCategory;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  instruments?: string[];

  @IsOptional()
  @IsString()
  region?: string;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  payText?: string;

  @IsOptional()
  @IsEnum(PayType)
  payType?: PayType;

  @IsOptional()
  @IsInt()
  @Min(0)
  payMin?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  payMax?: number;

  @IsOptional()
  @IsEnum(PostStatus)
  status?: PostStatus;

  @IsOptional()
  @IsBoolean()
  isPremium?: boolean;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  imageUrls?: string[];

  @IsOptional()
  @IsString()
  date?: string;

  @IsOptional()
  @IsString()
  venue?: string;

  /** 외부 지원 링크: 있으면 반모 안 지원·채팅 대신 이 주소에서 지원 (빈 글자는 null) */
  @IsOptional()
  @Transform(({ value }) => (typeof value === 'string' && value.trim() === '' ? null : typeof value === 'string' ? value.trim() : value))
  @ValidateIf((o) => o.applyUrl !== null && o.applyUrl !== undefined)
  @IsUrl({ protocols: ['http', 'https'], require_protocol: true })
  @MaxLength(500)
  applyUrl?: string | null;

  /** 외부 지원 공고의 원문 접수 마감 (YYYY-MM-DD, 비우면 null) */
  @IsOptional()
  @Transform(({ value }) => (typeof value === 'string' && value.trim() === '' ? null : value))
  @ValidateIf((o) => o.applyDeadline !== null && o.applyDeadline !== undefined)
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: '접수 마감 날짜 형식이 올바르지 않습니다.' })
  applyDeadline?: string | null;
}

export class PostFilterDto {
  @IsOptional()
  @IsString()
  authorId?: string;

  @IsOptional()
  @IsEnum(PostCategory)
  category?: PostCategory;

  @IsOptional()
  @IsString()
  categories?: string;

  @IsOptional()
  @IsString()
  instrument?: string;

  @IsOptional()
  @IsString()
  region?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  payMin?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  payMax?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  limit?: number = 20;

  @IsOptional()
  @IsString()
  status?: string;

  @IsOptional()
  @IsString()
  search?: string;
}

/** 공고 공개 문의 */
export class CreatePostCommentDto {
  @IsString()
  @MaxLength(1000)
  content: string;

  @IsOptional()
  @IsUUID()
  parentId?: string;
}
