import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post, Put, Req, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { AuditionsService } from './auditions.service';
import { CreateAuditionDto, OpenFromPostDto, SaveEntryDto, UpdateAuditionDto } from './auditions.dto';
import { OptionalJwtGuard } from '../auth/optional-jwt.guard';
import { AdminGuard } from '../admin/admin.guard';
import { CurrentUser } from '../auth/current-user.decorator';
import { User } from '../users/user.entity';

@Controller('auditions')
export class AuditionsController {
  constructor(private readonly service: AuditionsService) {}

  /** 접수 중인 오디션 (비어 있으면 앱에서 "오디션" 탭을 숨김) */
  @Get()
  list() {
    return this.service.listOpen();
  }

  /** 공고 상세의 "이 오디션 반주자" 카드. 연 적 없으면 { audition: null } */
  @Get('by-post/:postId')
  @UseGuards(OptionalJwtGuard)
  byPost(@Param('postId', ParseUUIDPipe) postId: string, @Req() req: any) {
    return this.service.byPost(postId, req.user?.id ?? null);
  }

  /** 외부 지원 링크 공고의 글쓴이가 "반주자 찾기 열기" */
  @Post('from-post/:postId')
  @UseGuards(AuthGuard('jwt'))
  openFromPost(@CurrentUser() user: User, @Param('postId', ParseUUIDPipe) postId: string, @Body() dto: OpenFromPostDto) {
    return this.service.openFromPost(user.id, postId, dto);
  }

  @Get(':id')
  @UseGuards(OptionalJwtGuard)
  detail(@Param('id', ParseUUIDPipe) id: string, @Req() req: any) {
    return this.service.detail(id, req.user ?? null);
  }

  /** "이 오디션 반주 가요" 등록·수정 */
  @Put(':id/entries/me')
  @UseGuards(AuthGuard('jwt'))
  saveEntry(@CurrentUser() user: User, @Param('id', ParseUUIDPipe) id: string, @Body() dto: SaveEntryDto) {
    return this.service.saveEntry(user.id, id, dto);
  }

  @Delete(':id/entries/me')
  @UseGuards(AuthGuard('jwt'))
  removeEntry(@CurrentUser() user: User, @Param('id', ParseUUIDPipe) id: string) {
    return this.service.removeEntry(user.id, id);
  }
}

@Controller('admin/auditions')
@UseGuards(AuthGuard('jwt'), AdminGuard)
export class AdminAuditionsController {
  constructor(private readonly service: AuditionsService) {}

  @Get()
  list() {
    return this.service.adminList();
  }

  @Post()
  create(@Body() dto: CreateAuditionDto) {
    return this.service.create(dto);
  }

  @Patch(':id')
  update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateAuditionDto) {
    return this.service.update(id, dto);
  }

  @Delete(':id')
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.service.remove(id);
  }
}
