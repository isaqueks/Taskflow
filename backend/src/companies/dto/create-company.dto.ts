import { IsOptional, IsString, Matches, MinLength } from 'class-validator';

export class CreateCompanyDto {
  @IsString({ message: 'O nome da empresa deve ser um texto' })
  @MinLength(1, { message: 'O nome da empresa é obrigatório' })
  name: string;

  @IsOptional()
  @IsString({ message: 'O CNPJ deve ser um texto' })
  cnpj?: string | null;

  @IsOptional()
  @Matches(/^#([0-9a-fA-F]{6}|[0-9a-fA-F]{3})$/, {
    message: 'A cor deve ser um código hexadecimal válido (ex.: #6366f1)',
  })
  color?: string;
}
