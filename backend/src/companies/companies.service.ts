import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Task } from '../tasks/task.entity';
import { Company } from './company.entity';
import { CreateCompanyDto } from './dto/create-company.dto';
import { UpdateCompanyDto } from './dto/update-company.dto';

export interface CompanyTaskStats {
  total: number;
  pending: number;
  completed: number;
}

interface TaskStatsRow {
  companyId: string;
  total: string;
  completed: string;
}

@Injectable()
export class CompaniesService {
  constructor(
    @InjectRepository(Company) private readonly companiesRepository: Repository<Company>,
    @InjectRepository(Task) private readonly tasksRepository: Repository<Task>,
  ) {}

  async findAll(userId: string): Promise<Array<Company & { taskStats: CompanyTaskStats }>> {
    const companies = await this.companiesRepository.find({
      where: { userId },
      order: { name: 'ASC' },
    });
    if (companies.length === 0) return [];

    const rows = await this.tasksRepository
      .createQueryBuilder('task')
      .select('task."companyId"', 'companyId')
      .addSelect('COUNT(*)', 'total')
      .addSelect('COUNT(*) FILTER (WHERE task.completed = true)', 'completed')
      .where('task."companyId" IN (:...companyIds)', { companyIds: companies.map((company) => company.id) })
      .groupBy('task."companyId"')
      .getRawMany<TaskStatsRow>();

    const statsByCompany = new Map(rows.map((row) => [row.companyId, row]));

    return companies.map((company) => {
      const row = statsByCompany.get(company.id);
      const total = row ? Number(row.total) : 0;
      const completed = row ? Number(row.completed) : 0;
      return { ...company, taskStats: { total, pending: total - completed, completed } };
    });
  }

  async create(dto: CreateCompanyDto, userId: string): Promise<Company> {
    return this.companiesRepository.save(
      this.companiesRepository.create({
        name: dto.name,
        cnpj: dto.cnpj ?? null,
        color: dto.color ?? '#6366f1',
        userId,
      }),
    );
  }

  async findOne(id: string, userId: string): Promise<Company> {
    const company = await this.companiesRepository.findOne({ where: { id, userId } });
    if (!company) {
      throw new NotFoundException('Empresa não encontrada');
    }
    return company;
  }

  async update(id: string, dto: UpdateCompanyDto, userId: string): Promise<Company> {
    const company = await this.findOne(id, userId);
    if (dto.name !== undefined) company.name = dto.name;
    if (dto.cnpj !== undefined) company.cnpj = dto.cnpj;
    if (dto.color !== undefined) company.color = dto.color;
    return this.companiesRepository.save(company);
  }

  async remove(id: string, userId: string): Promise<{ message: string; deletedTasks: number }> {
    const company = await this.findOne(id, userId);
    const deletedTasks = await this.tasksRepository.count({ where: { companyId: company.id } });
    await this.companiesRepository.remove(company);
    return { message: 'Empresa excluída com sucesso', deletedTasks };
  }
}
