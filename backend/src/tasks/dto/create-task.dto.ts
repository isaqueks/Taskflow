import {
  IsEnum,
  IsISO8601,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MinLength,
  ValidateIf,
} from 'class-validator';
import { TaskPriority } from '../task.entity';

export class CreateTaskDto {
  @IsString({ message: 'O nome da tarefa deve ser um texto' })
  @MinLength(1, { message: 'O nome da tarefa é obrigatório' })
  name: string;

  @IsOptional()
  @IsString({ message: 'A descrição deve ser um texto' })
  description?: string;

  @IsOptional()
  @IsEnum(TaskPriority, { message: 'A prioridade deve ser LOW, MEDIUM ou HIGH' })
  priority?: TaskPriority;

  @ValidateIf((dto: CreateTaskDto) => dto.date !== null && dto.date !== '' && dto.date !== undefined)
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'A data deve estar no formato YYYY-MM-DD' })
  @IsISO8601({ strict: true }, { message: 'Data inválida' })
  date?: string | null;

  @IsUUID(undefined, { message: 'Empresa inválida' })
  companyId: string;
}
