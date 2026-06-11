import { IsOptional, Matches } from 'class-validator';

export class WeeklyQueryDto {
  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'startDate deve estar no formato YYYY-MM-DD' })
  startDate?: string;
}
