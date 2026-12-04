import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post, Put, Req, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { AuditionsService } from './auditions.service';
import { CreateAuditionDto, SaveEntryDto, UpdateAuditionDto } from './auditions.dto';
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
