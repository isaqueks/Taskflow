import { IsString, MinLength } from 'class-validator';

export class CreateObservationDto {
  @IsString({ message: 'O conteúdo da observação deve ser um texto' })
  @MinLength(1, { message: 'O conteúdo da observação é obrigatório' })
  content: string;
}
