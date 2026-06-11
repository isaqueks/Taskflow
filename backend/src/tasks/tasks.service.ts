import { Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { addDaysToYmd, mondayOfWeek, ymdInTz } from '../common/utils/date.utils';
import { Company } from '../companies/company.entity';
import { CreateTaskDto } from './dto/create-task.dto';
import { QueryTasksDto } from './dto/query-tasks.dto';
import { UpdateTaskDto } from './dto/update-task.dto';
import { Task, TASK_PRIORITY_RANK_SQL, TaskPriority } from './task.entity';

const DAY_KEYS = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'] as const;

type DayKey = (typeof DAY_KEYS)[number];

interface WeeklyCompanyRow {
  company: {
    id: string;
    name: string;
    color: string;
    cnpj: string | null;
  };
  tasks: Record<DayKey | 'backlog', Task[]>;
}

export interface WeeklyResponse {
  startDate: string;
  endDate: string;
  days: string[];
  data: WeeklyCompanyRow[];
}

export interface TasksStats {
  today: { total: number; completed: number };
  overdue: number;
  backlog: number;
  week: { total: number; completed: number };
}

interface StatsRaw {
  todayTotal: string;
  todayCompleted: string;
  overdue: string;
  backlog: string;
  weekTotal: string;
  weekCompleted: string;
}

@Injectable()
export class TasksService {
  private readonly tz: string;

  constructor(
    @InjectRepository(Task) private readonly tasksRepository: Repository<Task>,
    @InjectRepository(Company) private readonly companiesRepository: Repository<Company>,
    configService: ConfigService,
  ) {
    this.tz = configService.get<string>('APP_TZ') ?? 'America/Sao_Paulo';
  }

  async findAll(userId: string, query: QueryTasksDto): Promise<Task[]> {
    const qb = this.tasksRepository
      .createQueryBuilder('task')
      .innerJoinAndSelect('task.company', 'company')
      .leftJoinAndSelect('task.observations', 'observation')
      .where('company."userId" = :userId', { userId });

    if (query.companyId) {
      qb.andWhere('task."companyId" = :companyId', { companyId: query.companyId });
    }
    if (query.priority) {
      qb.andWhere('task.priority = :priority', { priority: query.priority });
    }
    if (query.completed !== undefined) {
      qb.andWhere('task.completed = :completed', { completed: query.completed === 'true' });
    }
    if (query.date) {
      qb.andWhere('task.date = :date', { date: query.date });
    }
    if (query.from) {
      qb.andWhere('task.date >= :from', { from: query.from });
    }
    if (query.to) {
      qb.andWhere('task.date <= :to', { to: query.to });
    }
    if (query.backlog === 'true') {
      qb.andWhere('task.date IS NULL');
    } else if (query.backlog === 'false') {
      qb.andWhere('task.date IS NOT NULL');
    }
    if (query.overdue === 'true') {
      qb.andWhere('task.date < :today', { today: this.todayYmd() }).andWhere('task.completed = false');
    } else if (query.overdue === 'false') {
      qb.andWhere('NOT (task.date < :today AND task.completed = false)', { today: this.todayYmd() });
    }
    if (query.search) {
      const escaped = query.search.replace(/[\\%_]/g, (c) => `\\${c}`);
      qb.andWhere('(task.name ILIKE :search OR task.description ILIKE :search)', {
        search: `%${escaped}%`,
      });
    }

    return qb
      .addSelect(TASK_PRIORITY_RANK_SQL, 'priority_rank')
      .orderBy('task.date', 'ASC', 'NULLS LAST')
      .addOrderBy('priority_rank', 'ASC')
      .addOrderBy('task.createdAt', 'ASC')
      .addOrderBy('observation.createdAt', 'DESC')
      .getMany();
  }

  async getWeekly(userId: string, startDate?: string): Promise<WeeklyResponse> {
    const monday = mondayOfWeek(startDate ?? this.todayYmd());
    const days = DAY_KEYS.map((_, index) => addDaysToYmd(monday, index));
    const endDate = days[6];

    const companies = await this.companiesRepository.find({
      where: { userId },
      order: { name: 'ASC' },
    });

    const tasks = await this.tasksRepository
      .createQueryBuilder('task')
      .innerJoinAndSelect('task.company', 'company')
      .leftJoinAndSelect('task.observations', 'observation')
      .where('company."userId" = :userId', { userId })
      .andWhere('(task.date IS NULL OR task.date BETWEEN :startDate AND :endDate)', {
        startDate: monday,
        endDate,
      })
      .addSelect(TASK_PRIORITY_RANK_SQL, 'priority_rank')
      .orderBy('task.date', 'ASC', 'NULLS LAST')
      .addOrderBy('priority_rank', 'ASC')
      .addOrderBy('task.createdAt', 'ASC')
      .getMany();

    const tasksByCompany = new Map<string, Task[]>();
    for (const task of tasks) {
      const list = tasksByCompany.get(task.companyId);
      if (list) {
        list.push(task);
      } else {
        tasksByCompany.set(task.companyId, [task]);
      }
    }

    const data: WeeklyCompanyRow[] = companies.map((company) => {
      const buckets: Record<DayKey | 'backlog', Task[]> = {
        monday: [],
        tuesday: [],
        wednesday: [],
        thursday: [],
        friday: [],
        saturday: [],
        sunday: [],
        backlog: [],
      };

      for (const task of tasksByCompany.get(company.id) ?? []) {
        if (task.date === null) {
          buckets.backlog.push(task);
          continue;
        }
        const index = days.indexOf(task.date);
        if (index >= 0) {
          buckets[DAY_KEYS[index]].push(task);
        }
      }

      return {
        company: { id: company.id, name: company.name, color: company.color, cnpj: company.cnpj },
        tasks: buckets,
      };
    });

    return { startDate: monday, endDate, days, data };
  }

  async getStats(userId: string): Promise<TasksStats> {
    const today = this.todayYmd();
    const monday = mondayOfWeek(today);
    const sunday = addDaysToYmd(monday, 6);

    const raw = await this.tasksRepository
      .createQueryBuilder('task')
      .innerJoin('task.company', 'company')
      .select('COUNT(*) FILTER (WHERE task.date = :today)', 'todayTotal')
      .addSelect('COUNT(*) FILTER (WHERE task.date = :today AND task.completed = true)', 'todayCompleted')
      .addSelect('COUNT(*) FILTER (WHERE task.date < :today AND task.completed = false)', 'overdue')
      .addSelect('COUNT(*) FILTER (WHERE task.date IS NULL AND task.completed = false)', 'backlog')
      .addSelect('COUNT(*) FILTER (WHERE task.date BETWEEN :monday AND :sunday)', 'weekTotal')
      .addSelect(
        'COUNT(*) FILTER (WHERE task.date BETWEEN :monday AND :sunday AND task.completed = true)',
        'weekCompleted',
      )
      .where('company."userId" = :userId')
      .setParameters({ userId, today, monday, sunday })
      .getRawOne<StatsRaw>();

    return {
      today: {
        total: Number(raw?.todayTotal ?? 0),
        completed: Number(raw?.todayCompleted ?? 0),
      },
      overdue: Number(raw?.overdue ?? 0),
      backlog: Number(raw?.backlog ?? 0),
      week: {
        total: Number(raw?.weekTotal ?? 0),
        completed: Number(raw?.weekCompleted ?? 0),
      },
    };
  }

  async findOne(id: string, userId: string): Promise<Task> {
    await this.findOwnedTask(id, userId);
    return this.findOneWithRelations(id);
  }

  async create(dto: CreateTaskDto, userId: string): Promise<Task> {
    await this.findOwnedCompany(dto.companyId, userId);

    const task = await this.tasksRepository.save(
      this.tasksRepository.create({
        name: dto.name,
        description: dto.description ?? '',
        priority: dto.priority ?? TaskPriority.MEDIUM,
        date: dto.date === '' || dto.date === undefined ? null : dto.date,
        companyId: dto.companyId,
      }),
    );

    return this.findOneWithRelations(task.id);
  }

  async update(id: string, dto: UpdateTaskDto, userId: string): Promise<Task> {
    const task = await this.findOwnedTask(id, userId);

    if (dto.companyId !== undefined && dto.companyId !== task.companyId) {
      await this.findOwnedCompany(dto.companyId, userId);
      task.companyId = dto.companyId;
    }
    if (dto.name !== undefined) task.name = dto.name;
    if (dto.description !== undefined) task.description = dto.description;
    if (dto.priority !== undefined) task.priority = dto.priority;
    if (dto.date !== undefined) task.date = dto.date === '' ? null : dto.date;
    if (dto.completed !== undefined && dto.completed !== task.completed) {
      task.completed = dto.completed;
      task.completedAt = dto.completed ? new Date() : null;
    }

    await this.tasksRepository.save(task);
    return this.findOneWithRelations(task.id);
  }

  async remove(id: string, userId: string): Promise<{ message: string }> {
    const task = await this.findOwnedTask(id, userId);
    await this.tasksRepository.remove(task);
    return { message: 'Tarefa excluída com sucesso' };
  }

  private todayYmd(): string {
    return ymdInTz(new Date(), this.tz);
  }

  private async findOwnedCompany(companyId: string, userId: string): Promise<Company> {
    const company = await this.companiesRepository.findOne({ where: { id: companyId, userId } });
    if (!company) {
      throw new NotFoundException('Empresa não encontrada');
    }
    return company;
  }

  private async findOwnedTask(id: string, userId: string): Promise<Task> {
    const task = await this.tasksRepository
      .createQueryBuilder('task')
      .innerJoin('task.company', 'company')
      .where('task.id = :id', { id })
      .andWhere('company."userId" = :userId', { userId })
      .getOne();
    if (!task) {
      throw new NotFoundException('Tarefa não encontrada');
    }
    return task;
  }

  private async findOneWithRelations(id: string): Promise<Task> {
    const task = await this.tasksRepository.findOne({
      where: { id },
      relations: { company: true, observations: true },
      order: { observations: { createdAt: 'DESC' } },
    });
    if (!task) {
      throw new NotFoundException('Tarefa não encontrada');
    }
    return task;
  }
}
