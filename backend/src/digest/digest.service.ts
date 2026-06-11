import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleInit,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SchedulerRegistry } from '@nestjs/schedule';
import { CronJob } from 'cron';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, SelectQueryBuilder } from 'typeorm';
import { addDaysToYmd, ymdInTz } from '../common/utils/date.utils';
import { Task, TASK_PRIORITY_RANK_SQL } from '../tasks/task.entity';
import { User } from '../users/user.entity';
import {
  buildAgendaEmail,
  buildSummaryEmail,
  DigestCompanyGroup,
  RenderedEmail,
} from './digest.templates';
import { MailService } from './mail.service';

export interface SendNowResult {
  sent: string[];
  skipped: string | null;
  message: string;
}

@Injectable()
export class DigestService implements OnModuleInit {
  private readonly logger = new Logger(DigestService.name);
  private readonly tz: string;
  private readonly frontendUrl: string;

  constructor(
    @InjectRepository(User) private readonly usersRepository: Repository<User>,
    @InjectRepository(Task) private readonly tasksRepository: Repository<Task>,
    private readonly mailService: MailService,
    private readonly schedulerRegistry: SchedulerRegistry,
    configService: ConfigService,
  ) {
    this.tz = configService.get<string>('APP_TZ') ?? 'America/Sao_Paulo';
    this.frontendUrl = configService.get<string>('FRONTEND_URL') ?? 'http://localhost:5173';
  }

  // Registrado em runtime (e não via @Cron) para o timezone vir do ConfigService:
  // o decorator avaliaria process.env.APP_TZ antes do .env ser carregado.
  onModuleInit(): void {
    const job = new CronJob('0 0 7 * * *', () => void this.sendDailyDigests(), null, true, this.tz);
    this.schedulerRegistry.addCronJob('daily-digest', job);
    this.logger.log(`Digest diário agendado para 07:00 (${this.tz})`);
  }

  async sendDailyDigests(): Promise<void> {
    if (!this.mailService.isConfigured) {
      this.logger.warn('Digest diário ignorado: SMTP não configurado');
      return;
    }

    const users = await this.usersRepository.find({ where: { digestEnabled: true } });
    this.logger.log(`Enviando digest diário para ${users.length} usuário(s)`);

    for (const user of users) {
      try {
        const agenda = await this.buildAgenda(user);
        await this.mailService.sendMail(user.email, agenda.subject, agenda.html);

        const { email: summary, completedCount } = await this.buildSummary(user);
        if (completedCount > 0) {
          await this.mailService.sendMail(user.email, summary.subject, summary.html);
        }
      } catch (error) {
        this.logger.error(
          `Falha ao enviar digest para ${user.email}`,
          error instanceof Error ? error.stack : String(error),
        );
      }
    }
  }

  async preview(userId: string, type?: string): Promise<RenderedEmail> {
    if (type !== undefined && type !== 'agenda' && type !== 'summary') {
      throw new BadRequestException("Tipo de preview inválido. Use 'agenda' ou 'summary'");
    }
    const user = await this.findUserOrFail(userId);
    if (type === 'summary') {
      return (await this.buildSummary(user)).email;
    }
    return this.buildAgenda(user);
  }

  async sendNow(userId: string): Promise<SendNowResult> {
    const user = await this.findUserOrFail(userId);

    if (!this.mailService.isConfigured) {
      return {
        sent: [],
        skipped: 'smtp_not_configured',
        message:
          'O envio de e-mails não está configurado. Preencha as variáveis SMTP_* no arquivo .env para habilitar',
      };
    }

    const sent: string[] = [];

    const agenda = await this.buildAgenda(user);
    if (await this.mailService.sendMail(user.email, agenda.subject, agenda.html)) {
      sent.push('agenda');
    }

    const { email: summary } = await this.buildSummary(user);
    if (await this.mailService.sendMail(user.email, summary.subject, summary.html)) {
      sent.push('summary');
    }

    return {
      sent,
      skipped: null,
      message:
        sent.length > 0
          ? `${sent.length === 1 ? '1 e-mail enviado' : `${sent.length} e-mails enviados`} para ${user.email}`
          : 'Não foi possível enviar os e-mails. Verifique os logs do servidor',
    };
  }

  private async buildAgenda(user: User): Promise<RenderedEmail> {
    const today = ymdInTz(new Date(), this.tz);

    const todayTasks = await this.ownedTasksQuery(user.id)
      .andWhere('task.date = :today', { today })
      .getMany();

    const overdueTasks = await this.ownedTasksQuery(user.id)
      .andWhere('task.date < :today', { today })
      .andWhere('task.completed = false')
      .getMany();

    const backlogCount = await this.tasksRepository
      .createQueryBuilder('task')
      .innerJoin('task.company', 'company')
      .where('company."userId" = :userId', { userId: user.id })
      .andWhere('task.date IS NULL')
      .andWhere('task.completed = false')
      .getCount();

    return buildAgendaEmail({
      firstName: this.firstNameOf(user),
      todayYmd: today,
      todayGroups: this.groupByCompany(todayTasks),
      overdueGroups: this.groupByCompany(overdueTasks),
      backlogCount,
      frontendUrl: this.frontendUrl,
    });
  }

  private async buildSummary(user: User): Promise<{ email: RenderedEmail; completedCount: number }> {
    const today = ymdInTz(new Date(), this.tz);
    const yesterday = addDaysToYmd(today, -1);

    const completedTasks = await this.ownedTasksQuery(user.id)
      .andWhere('task."completedAt" IS NOT NULL')
      .andWhere(`to_char(task."completedAt" AT TIME ZONE :tz, 'YYYY-MM-DD') = :yesterday`, {
        tz: this.tz,
        yesterday,
      })
      .getMany();

    const email = buildSummaryEmail({
      firstName: this.firstNameOf(user),
      todayYmd: today,
      yesterdayYmd: yesterday,
      groups: this.groupByCompany(completedTasks),
      frontendUrl: this.frontendUrl,
    });

    return { email, completedCount: completedTasks.length };
  }

  private ownedTasksQuery(userId: string): SelectQueryBuilder<Task> {
    return this.tasksRepository
      .createQueryBuilder('task')
      .innerJoinAndSelect('task.company', 'company')
      .where('company."userId" = :userId', { userId })
      .addSelect(TASK_PRIORITY_RANK_SQL, 'priority_rank')
      .orderBy('company.name', 'ASC')
      .addOrderBy('priority_rank', 'ASC')
      .addOrderBy('task.createdAt', 'ASC');
  }

  private groupByCompany(tasks: Task[]): DigestCompanyGroup[] {
    const groups = new Map<string, DigestCompanyGroup>();
    for (const task of tasks) {
      let group = groups.get(task.companyId);
      if (!group) {
        group = {
          company: { id: task.company.id, name: task.company.name, color: task.company.color },
          tasks: [],
        };
        groups.set(task.companyId, group);
      }
      group.tasks.push({
        id: task.id,
        name: task.name,
        description: task.description,
        priority: task.priority,
        completed: task.completed,
        date: task.date,
      });
    }
    return [...groups.values()];
  }

  private firstNameOf(user: User): string {
    return user.name.trim().split(/\s+/)[0] || user.name;
  }

  private async findUserOrFail(userId: string): Promise<User> {
    const user = await this.usersRepository.findOne({ where: { id: userId } });
    if (!user) {
      throw new NotFoundException('Usuário não encontrado');
    }
    return user;
  }
}
