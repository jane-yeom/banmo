import { Type } from 'class-transformer';
import {
  ArrayMaxSize, IsArray, IsBoolean, IsInt, IsNotEmpty, IsOptional, IsString, IsUrl, Matches, Max, MaxLength, Min, ValidateIf,
} from 'class-validator';

const DATE = /^\d{4}-\d{2}-\d{2}$/;

export class CreateAuditionDto {
  @IsString() @IsNotEmpty() @MaxLength(60)
  org: string;

  @IsString() @IsNotEmpty() @MaxLength(80)
  title: string;

  @IsOptional() @IsString() @MaxLength(20)
  region?: string;

  @IsOptional() @IsString() @MaxLength(60)
  venue?: string;

  @Matches(DATE, { message: '오디션 날짜 형식이 올바르지 않습니다.' })
  auditionDate: string;

  @ValidateIf((o) => !!o.applyDeadline) @Matches(DATE, { message: '접수 마감 형식이 올바르지 않습니다.' })
  applyDeadline?: string;

  @IsOptional() @IsString() @MaxLength(80)
  parts?: string;

  @IsOptional() @IsString() @MaxLength(500)
  repertoire?: string;

  @ValidateIf((o) => !!o.officialUrl) @IsUrl({ require_protocol: true }, { message: '공식 공고 주소는 http로 시작해야 합니다.' })
  officialUrl?: string;

  @IsOptional() @IsBoolean()
  isPublic?: boolean;
}

export class UpdateAuditionDto {
  @IsOptional() @IsString() @IsNotEmpty() @MaxLength(60)
  org?: string;

  @IsOptional() @IsString() @IsNotEmpty() @MaxLength(80)
  title?: string;

  @IsOptional() @IsString() @MaxLength(20)
  region?: string;

  @IsOptional() @IsString() @MaxLength(60)
  venue?: string;

  @IsOptional() @Matches(DATE)
  auditionDate?: string;

  @ValidateIf((o) => !!o.applyDeadline) @Matches(DATE)
  applyDeadline?: string;

  @IsOptional() @IsString() @MaxLength(80)
  parts?: string;

  @IsOptional() @IsString() @MaxLength(500)
  repertoire?: string;

  @ValidateIf((o) => !!o.officialUrl) @IsUrl({ require_protocol: true }, { message: '공식 공고 주소는 http로 시작해야 합니다.' })
  officialUrl?: string;

  @IsOptional() @IsBoolean()
  isPublic?: boolean;
}

/** 공고 글쓴이가 "반주자 찾기 열기" */
export class OpenFromPostDto {
  @IsString() @IsNotEmpty() @MaxLength(60)
  org: string;

  @Matches(DATE, { message: '오디션 날짜 형식이 올바르지 않습니다.' })
  auditionDate: string;
}

export class SaveEntryDto {
  @Type(() => Number) @IsInt() @Min(0) @Max(10_000_000)
  fee: number;

  @IsOptional() @IsString() @MaxLength(40)
  feeNote?: string;

  @IsArray() @ArrayMaxSize(31) @Matches(DATE, { each: true })
  rehearsalDates: string[];

  @IsOptional() @IsString() @MaxLength(100)
  message?: string;

  @IsOptional() @IsBoolean()
  playedBefore?: boolean;
}
