import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Task } from '../tasks/task.entity';
import { User } from '../users/user.entity';
import { DigestController } from './digest.controller';
import { DigestService } from './digest.service';
import { MailService } from './mail.service';

@Module({
  imports: [TypeOrmModule.forFeature([User, Task])],
  controllers: [DigestController],
  providers: [DigestService, MailService],
})
export class DigestModule {}
