import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { ScheduleModule } from '@nestjs/schedule';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from './auth/auth.module';
import { CompaniesModule } from './companies/companies.module';
import { DigestModule } from './digest/digest.module';
import { ObservationsModule } from './observations/observations.module';
import { TasksModule } from './tasks/tasks.module';
import { UsersModule } from './users/users.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        type: 'postgres' as const,
        host: configService.get<string>('DB_HOST') ?? 'localhost',
        port: parseInt(configService.get<string>('DB_PORT') ?? '5432', 10),
        username: configService.get<string>('DB_USERNAME') ?? 'postgres',
        password: configService.get<string>('DB_PASSWORD') ?? 'postgres',
        database: configService.get<string>('DB_DATABASE') ?? 'taskflow',
        autoLoadEntities: true,
        synchronize: configService.get<string>('NODE_ENV') !== 'production',
        // gen_random_uuid() é nativo no PostgreSQL 13+ — dispensa a extensão uuid-ossp
        uuidExtension: 'pgcrypto' as const,
        installExtensions: false,
      }),
    }),
    ScheduleModule.forRoot(),
    UsersModule,
    AuthModule,
    CompaniesModule,
    TasksModule,
    ObservationsModule,
    DigestModule,
  ],
})
export class AppModule {}
