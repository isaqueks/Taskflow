import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Task } from '../tasks/task.entity';
import { CreateObservationDto } from './dto/create-observation.dto';
import { UpdateObservationDto } from './dto/update-observation.dto';
import { Observation } from './observation.entity';

@Injectable()
export class ObservationsService {
  constructor(
    @InjectRepository(Observation) private readonly observationsRepository: Repository<Observation>,
    @InjectRepository(Task) private readonly tasksRepository: Repository<Task>,
  ) {}

  async findAll(taskId: string, userId: string): Promise<Observation[]> {
    await this.assertTaskOwnership(taskId, userId);
    return this.observationsRepository.find({
      where: { taskId },
      order: { createdAt: 'DESC' },
    });
  }

  async create(taskId: string, dto: CreateObservationDto, userId: string): Promise<Observation> {
    await this.assertTaskOwnership(taskId, userId);
    return this.observationsRepository.save(
      this.observationsRepository.create({ taskId, content: dto.content }),
    );
  }

  async update(
    taskId: string,
    id: string,
    dto: UpdateObservationDto,
    userId: string,
  ): Promise<Observation> {
    await this.assertTaskOwnership(taskId, userId);
    const observation = await this.findOwnedObservation(id, taskId);
    if (dto.content !== undefined) observation.content = dto.content;
    return this.observationsRepository.save(observation);
  }

  async remove(taskId: string, id: string, userId: string): Promise<{ message: string }> {
    await this.assertTaskOwnership(taskId, userId);
    const observation = await this.findOwnedObservation(id, taskId);
    await this.observationsRepository.remove(observation);
    return { message: 'Observação excluída com sucesso' };
  }

  private async assertTaskOwnership(taskId: string, userId: string): Promise<void> {
    const task = await this.tasksRepository
      .createQueryBuilder('task')
      .innerJoin('task.company', 'company')
      .where('task.id = :taskId', { taskId })
      .andWhere('company."userId" = :userId', { userId })
      .getOne();
    if (!task) {
      throw new NotFoundException('Tarefa não encontrada');
    }
  }

  private async findOwnedObservation(id: string, taskId: string): Promise<Observation> {
    const observation = await this.observationsRepository.findOne({ where: { id, taskId } });
    if (!observation) {
      throw new NotFoundException('Observação não encontrada');
    }
    return observation;
  }
}
