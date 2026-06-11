import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { types } from 'pg';
import { AppModule } from './app.module';

// DATE (oid 1082) deve chegar como string 'YYYY-MM-DD', nunca como Date (evita off-by-one de timezone)
types.setTypeParser(1082, (value: string) => value);

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule);

  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));

  app.enableCors({
    origin: ['http://localhost:5173', 'http://localhost:5174', process.env.FRONTEND_URL].filter(
      (origin): origin is string => Boolean(origin),
    ),
    credentials: true,
  });

  await app.listen(Number(process.env.PORT) || 3001);
}

void bootstrap();
