import { IsISO8601, IsOptional, Matches } from 'class-validator';

export class WeeklyQueryDto {
  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'startDate deve estar no formato YYYY-MM-DD' })
  @IsISO8601({ strict: true }, { message: 'startDate inválida' })
  startDate?: string;
}
