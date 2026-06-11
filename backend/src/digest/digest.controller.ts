import { Controller, Get, HttpCode, HttpStatus, Post, Query, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { AuthUser, CurrentUser } from '../common/decorators/current-user.decorator';
import { DigestService } from './digest.service';

@UseGuards(JwtAuthGuard)
@Controller('digest')
export class DigestController {
  constructor(private readonly digestService: DigestService) {}

  @Get('preview')
  preview(@CurrentUser() user: AuthUser, @Query('type') type?: string) {
    return this.digestService.preview(user.userId, type);
  }

  @HttpCode(HttpStatus.OK)
  @Post('send-now')
  sendNow(@CurrentUser() user: AuthUser) {
    return this.digestService.sendNow(user.userId);
  }
}
