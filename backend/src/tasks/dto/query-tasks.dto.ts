import { IsEnum, IsIn, IsISO8601, IsOptional, IsString, IsUUID, Matches } from 'class-validator';
import { TaskPriority } from '../task.entity';

const YMD_REGEX = /^\d{4}-\d{2}-\d{2}$/;

export class QueryTasksDto {
  @IsOptional()
  @IsUUID(undefined, { message: 'companyId inválido' })
  companyId?: string;

  @IsOptional()
  @IsEnum(TaskPriority, { message: 'A prioridade deve ser LOW, MEDIUM ou HIGH' })
  priority?: TaskPriority;

  @IsOptional()
  @IsIn(['true', 'false'], { message: 'completed deve ser true ou false' })
  completed?: string;

  @IsOptional()
  @Matches(YMD_REGEX, { message: 'date deve estar no formato YYYY-MM-DD' })
  @IsISO8601({ strict: true }, { message: 'date inválida' })
  date?: string;

  @IsOptional()
  @Matches(YMD_REGEX, { message: 'from deve estar no formato YYYY-MM-DD' })
  @IsISO8601({ strict: true }, { message: 'from inválida' })
  from?: string;

  @IsOptional()
  @Matches(YMD_REGEX, { message: 'to deve estar no formato YYYY-MM-DD' })
  @IsISO8601({ strict: true }, { message: 'to inválida' })
  to?: string;

  @IsOptional()
  @IsIn(['true', 'false'], { message: 'backlog deve ser true ou false' })
  backlog?: string;

  @IsOptional()
  @IsIn(['true', 'false'], { message: 'overdue deve ser true ou false' })
  overdue?: string;

  @IsOptional()
  @IsString()
  search?: string;
}
