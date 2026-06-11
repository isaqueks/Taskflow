import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as nodemailer from 'nodemailer';

@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);
  private readonly transporter: nodemailer.Transporter | null = null;
  private readonly from: string;

  constructor(configService: ConfigService) {
    this.from = configService.get<string>('MAIL_FROM') ?? 'TaskFlow <no-reply@taskflow.local>';

    const host = configService.get<string>('SMTP_HOST');
    if (!host) {
      this.logger.warn('SMTP_HOST não definido — envio de e-mails desabilitado');
      return;
    }

    const user = configService.get<string>('SMTP_USER');
    const pass = configService.get<string>('SMTP_PASS');

    this.transporter = nodemailer.createTransport({
      host,
      port: parseInt(configService.get<string>('SMTP_PORT') ?? '587', 10),
      secure: configService.get<string>('SMTP_SECURE') === 'true',
      auth: user && pass ? { user, pass } : undefined,
    });
  }

  get isConfigured(): boolean {
    return this.transporter !== null;
  }

  async sendMail(to: string, subject: string, html: string): Promise<boolean> {
    if (!this.transporter) {
      this.logger.warn(`SMTP não configurado — e-mail "${subject}" para ${to} não foi enviado`);
      return false;
    }
    try {
      await this.transporter.sendMail({ from: this.from, to, subject, html });
      return true;
    } catch (error) {
      this.logger.error(
        `Falha ao enviar e-mail "${subject}" para ${to}`,
        error instanceof Error ? error.stack : String(error),
      );
      return false;
    }
  }
}
