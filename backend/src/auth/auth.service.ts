import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcrypt';
import { QueryFailedError, Repository } from 'typeorm';
import { User } from '../users/user.entity';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';
import { UpdateMeDto } from './dto/update-me.dto';
import { JwtPayload } from './jwt.strategy';

const BCRYPT_ROUNDS = 10;

export interface AuthResponse {
  access_token: string;
  user: {
    id: string;
    name: string;
    email: string;
    digestEnabled: boolean;
  };
}

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  digestEnabled: boolean;
  createdAt: Date;
}

@Injectable()
export class AuthService {
  constructor(
    @InjectRepository(User) private readonly usersRepository: Repository<User>,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {}

  async register(dto: RegisterDto): Promise<AuthResponse> {
    if (this.configService.get<string>('ALLOW_REGISTRATION') === 'false') {
      throw new ForbiddenException('O cadastro de novos usuários está desativado');
    }

    const email = dto.email.trim().toLowerCase();
    const existing = await this.usersRepository.findOne({ where: { email } });
    if (existing) {
      throw new ConflictException('Este e-mail já está em uso');
    }

    try {
      const user = await this.usersRepository.save(
        this.usersRepository.create({
          name: dto.name.trim(),
          email,
          password: await bcrypt.hash(dto.password, BCRYPT_ROUNDS),
        }),
      );
      return this.buildAuthResponse(user);
    } catch (error) {
      // Corrida entre a checagem acima e o INSERT: índice único do e-mail (23505)
      if (error instanceof QueryFailedError && (error.driverError as { code?: string }).code === '23505') {
        throw new ConflictException('Este e-mail já está em uso');
      }
      throw error;
    }
  }

  async login(dto: LoginDto): Promise<AuthResponse> {
    const user = await this.usersRepository.findOne({
      where: { email: dto.email.trim().toLowerCase() },
    });
    if (!user || !(await bcrypt.compare(dto.password, user.password))) {
      throw new UnauthorizedException('E-mail ou senha incorretos');
    }
    return this.buildAuthResponse(user);
  }

  async getProfile(userId: string): Promise<UserProfile> {
    const user = await this.findUserOrFail(userId);
    return this.toProfile(user);
  }

  async updateProfile(userId: string, dto: UpdateMeDto): Promise<UserProfile> {
    const user = await this.findUserOrFail(userId);

    if (dto.newPassword !== undefined) {
      if (!dto.currentPassword) {
        throw new BadRequestException('Informe a senha atual para alterar a senha');
      }
      const matches = await bcrypt.compare(dto.currentPassword, user.password);
      if (!matches) {
        throw new BadRequestException('Senha atual incorreta');
      }
      user.password = await bcrypt.hash(dto.newPassword, BCRYPT_ROUNDS);
    }

    if (dto.name !== undefined) user.name = dto.name.trim();
    if (dto.digestEnabled !== undefined) user.digestEnabled = dto.digestEnabled;

    const saved = await this.usersRepository.save(user);
    return this.toProfile(saved);
  }

  private async findUserOrFail(userId: string): Promise<User> {
    const user = await this.usersRepository.findOne({ where: { id: userId } });
    if (!user) {
      throw new NotFoundException('Usuário não encontrado');
    }
    return user;
  }

  private buildAuthResponse(user: User): AuthResponse {
    const payload: JwtPayload = { sub: user.id, email: user.email };
    return {
      access_token: this.jwtService.sign(payload),
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        digestEnabled: user.digestEnabled,
      },
    };
  }

  private toProfile(user: User): UserProfile {
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      digestEnabled: user.digestEnabled,
      createdAt: user.createdAt,
    };
  }
}
