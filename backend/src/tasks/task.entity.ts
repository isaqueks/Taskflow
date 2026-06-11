import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
  ValueTransformer,
} from 'typeorm';
import { Company } from '../companies/company.entity';
import { Observation } from '../observations/observation.entity';

export enum TaskPriority {
  LOW = 'LOW',
  MEDIUM = 'MEDIUM',
  HIGH = 'HIGH',
}

export const TASK_PRIORITY_RANK_SQL = `CASE task.priority WHEN 'HIGH' THEN 0 WHEN 'MEDIUM' THEN 1 ELSE 2 END`;

// Defesa em profundidade: mesmo com o type parser do pg configurado no main.ts,
// garante que a coluna DATE sempre trafegue como string plana 'YYYY-MM-DD'.
const dateStringTransformer: ValueTransformer = {
  from: (value: Date | string | null): string | null => {
    if (value == null) return null;
    if (value instanceof Date) {
      return `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, '0')}-${String(
        value.getDate(),
      ).padStart(2, '0')}`;
    }
    return String(value).slice(0, 10);
  },
  to: (value: string | null | undefined): string | null => (value === '' || value === undefined ? null : value),
};

@Entity('tasks')
export class Task {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  name: string;

  @Column({ type: 'text', default: '' })
  description: string;

  @Column({ type: 'enum', enum: TaskPriority, default: TaskPriority.MEDIUM })
  priority: TaskPriority;

  @Column({ type: 'date', nullable: true, transformer: dateStringTransformer })
  date: string | null;

  @Column({ default: false })
  completed: boolean;

  @Column({ type: 'timestamptz', nullable: true })
  completedAt: Date | null;

  @Column()
  companyId: string;

  @ManyToOne(() => Company, (company) => company.tasks, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'companyId' })
  company: Company;

  @OneToMany(() => Observation, (observation) => observation.task)
  observations: Observation[];

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
