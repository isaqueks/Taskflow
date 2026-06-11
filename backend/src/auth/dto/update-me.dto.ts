import { IsBoolean, IsOptional, IsString, MinLength } from 'class-validator';

export class UpdateMeDto {
  @IsOptional()
  @IsString({ message: 'O nome deve ser um texto' })
  @MinLength(2, { message: 'O nome deve ter pelo menos 2 caracteres' })
  name?: string;

  @IsOptional()
  @IsBoolean({ message: 'digestEnabled deve ser verdadeiro ou falso' })
  digestEnabled?: boolean;

  @IsOptional()
  @IsString({ message: 'A senha atual deve ser um texto' })
  currentPassword?: string;

  @IsOptional()
  @IsString({ message: 'A nova senha deve ser um texto' })
  @MinLength(6, { message: 'A nova senha deve ter pelo menos 6 caracteres' })
  newPassword?: string;
}
