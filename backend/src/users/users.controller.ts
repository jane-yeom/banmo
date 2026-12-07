import {
  Controller,
  Get,
  Patch,
  Post,
  HttpCode,
  Delete,
  Param,
  Body,
  UseGuards,
  Request,
  Req,
  Query,
} from '@nestjs/common';
import { IsString } from 'class-validator';
import { AuthGuard } from '@nestjs/passport';
import { UsersService, UpdateProfileDto } from './users.service';

class AddVideoDto {
  @IsString()
  videoUrl: string;
}

class RemoveVideoDto {
  @IsString()
  videoUrl: string;
}

class UpdateProfileImageDto {
  @IsString()
  imageUrl: string;
}

@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get('public')
  getPublicProfiles(@Query('limit') limit?: string) {
    // 홈은 20명, 프로필 목록(/profiles)은 더 많이 봄. 최대 100명
    const n = Math.min(Math.max(parseInt(limit ?? '', 10) || 20, 1), 100);
    return this.usersService.getPublicProfiles(n);
  }

  /** 가입·프로필 화면의 '다른 이름 추천' 버튼 */
  @Get('nickname/suggest')
  async suggestNickname() {
    return { nickname: await this.usersService.generateNickname() };
  }

  @Get(':id')
  getProfile(@Param('id') id: string) {
    return this.usersService.getPublicProfile(id, 'public');
  }

  @Get(':id/full')
  @UseGuards(AuthGuard('jwt'))
  getFullProfile(@Param('id') id: string) {
    return this.usersService.getFullProfile(id);
  }

  /** 이용약관·개인정보처리방침 동의 기록 (처음 동의한 시각만 남김) */
  @Post('me/agree-terms')
  @HttpCode(200)
  @UseGuards(AuthGuard('jwt'))
  agreeTerms(@Req() req: any) {
    return this.usersService.agreeTerms(req.user.id);
  }

  @Patch('me')
  @UseGuards(AuthGuard('jwt'))
  async updateProfile(@Req() req: any, @Body() dto: UpdateProfileDto) {
    console.log('[Users] 프로필 업데이트 요청 userId:', req.user.id);
    console.log('[Users] 요청 body:', JSON.stringify({
      ...dto,
      profileImage: dto.profileImage ? '이미지URL있음' : null,
      videoUrls: dto.videoUrls,
    }));
    const result = await this.usersService.updateProfile(req.user.id, dto);
    console.log('[Users] 저장 결과:', JSON.stringify({
      profileImage: result.profileImage ? '저장됨' : null,
      videoUrls: result.videoUrls,
      bio: result.bio,
    }));
    return result;
  }

  @Patch('me/profile-image')
  @UseGuards(AuthGuard('jwt'))
  updateProfileImage(@Request() req: any, @Body() dto: UpdateProfileImageDto) {
    return this.usersService.updateProfileImage(req.user.id, dto.imageUrl);
  }

  @Post('me/videos')
  @UseGuards(AuthGuard('jwt'))
  addVideo(@Request() req: any, @Body() dto: AddVideoDto) {
    return this.usersService.addVideo(req.user.id, dto.videoUrl);
  }

  @Delete('me/videos')
  @UseGuards(AuthGuard('jwt'))
  removeVideo(@Request() req: any, @Body() dto: RemoveVideoDto) {
    return this.usersService.removeVideo(req.user.id, dto.videoUrl);
  }

  @Delete('me')
  @UseGuards(AuthGuard('jwt'))
  async deleteAccount(@Request() req: any) {
    return this.usersService.deleteAccount(req.user.id);
  }

  @Post('block/:userId')
  @UseGuards(AuthGuard('jwt'))
  async blockUser(@Param('userId') userId: string, @Request() req: any) {
    return this.usersService.blockUser(req.user.id, userId);
  }

  @Delete('block/:userId')
  @UseGuards(AuthGuard('jwt'))
  async unblockUser(@Param('userId') userId: string, @Request() req: any) {
    return this.usersService.unblockUser(req.user.id, userId);
  }

  @Get('block/list')
  @UseGuards(AuthGuard('jwt'))
  async getBlockList(@Request() req: any) {
    return this.usersService.getBlockList(req.user.id);
  }
}
