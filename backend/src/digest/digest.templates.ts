import { weekdayIndexOfYmd } from '../common/utils/date.utils';

export interface DigestTaskView {
  id: string;
  name: string;
  description: string;
  priority: string;
  completed: boolean;
  date: string | null;
}

export interface DigestCompanyGroup {
  company: { id: string; name: string; color: string };
  tasks: DigestTaskView[];
}

export interface RenderedEmail {
  subject: string;
  html: string;
}

export interface AgendaEmailParams {
  firstName: string;
  todayYmd: string;
  todayGroups: DigestCompanyGroup[];
  overdueGroups: DigestCompanyGroup[];
  backlogCount: number;
  frontendUrl: string;
}

export interface SummaryEmailParams {
  firstName: string;
  todayYmd: string;
  yesterdayYmd: string;
  groups: DigestCompanyGroup[];
  frontendUrl: string;
}

const MONTHS_PT = [
  'janeiro',
  'fevereiro',
  'março',
  'abril',
  'maio',
  'junho',
  'julho',
  'agosto',
  'setembro',
  'outubro',
  'novembro',
  'dezembro',
];

const WEEKDAYS_PT = [
  'domingo',
  'segunda-feira',
  'terça-feira',
  'quarta-feira',
  'quinta-feira',
  'sexta-feira',
  'sábado',
];

const PRIORITY_COLORS: Record<string, string> = {
  HIGH: '#f43f5e',
  MEDIUM: '#f59e0b',
  LOW: '#10b981',
};

const FONT = "font-family:-apple-system,'Segoe UI',Roboto,Arial,sans-serif;";
const GRADIENT = 'background:linear-gradient(135deg,#6366f1 0%,#8b5cf6 100%);background-color:#6366f1;';

const escapeHtml = (value: string): string =>
  value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const truncate = (value: string, max: number): string =>
  value.length <= max ? value : `${value.slice(0, max - 1).trimEnd()}…`;

const plural = (count: number, singular: string, pluralForm: string): string =>
  count === 1 ? singular : pluralForm;

const parseYmd = (ymd: string): { year: number; month: number; day: number } => {
  const [year, month, day] = ymd.split('-').map(Number);
  return { year, month, day };
};

export const formatMediumDatePt = (ymd: string): string => {
  const { month, day } = parseYmd(ymd);
  return `${WEEKDAYS_PT[weekdayIndexOfYmd(ymd)]}, ${day} de ${MONTHS_PT[month - 1]}`;
};

export const formatLongDatePt = (ymd: string): string => `${formatMediumDatePt(ymd)} de ${parseYmd(ymd).year}`;

const formatShortDatePt = (ymd: string): string => {
  const { month, day } = parseYmd(ymd);
  return `${day} de ${MONTHS_PT[month - 1]}`;
};

const taskRow = (task: DigestTaskView, frontendUrl: string, dateLabel?: string): string => {
  const dotColor = PRIORITY_COLORS[task.priority] ?? PRIORITY_COLORS.MEDIUM;
  const description = task.description ? truncate(task.description, 100) : '';
  const nameStyle = task.completed
    ? 'color:#94a3b8;text-decoration:line-through;'
    : 'color:#1e293b;';
  const check = task.completed
    ? '<span style="color:#10b981;font-weight:700;text-decoration:none;">✓&nbsp;</span>'
    : '';

  return `
            <tr>
              <td width="20" valign="top" style="padding:8px 0 0 2px;">
                <span style="display:inline-block;width:10px;height:10px;border-radius:50%;background-color:${dotColor};"></span>
              </td>
              <td valign="top" style="padding:6px 0;${FONT}">
                <a href="${frontendUrl}/tasks?task=${task.id}" style="text-decoration:none;">
                  <span style="font-size:14px;font-weight:700;${nameStyle}">${check}${escapeHtml(task.name)}</span>
                </a>${dateLabel ? `<span style="font-size:12px;color:#e11d48;">&nbsp;· ${dateLabel}</span>` : ''}
                ${description ? `<div style="font-size:12px;color:#64748b;padding-top:2px;">${escapeHtml(description)}</div>` : ''}
              </td>
            </tr>`;
};

const companySection = (group: DigestCompanyGroup, frontendUrl: string, withDates = false): string => `
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 18px;">
          <tr>
            <td style="padding-bottom:6px;border-bottom:1px solid #e2e8f0;">
              <span style="display:inline-block;width:12px;height:12px;border-radius:50%;background-color:${group.company.color};vertical-align:middle;"></span>
              <span style="${FONT}font-size:15px;font-weight:700;color:#334155;vertical-align:middle;">&nbsp;${escapeHtml(group.company.name)}</span>
            </td>
          </tr>
          <tr>
            <td style="padding-top:4px;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                ${group.tasks
                  .map((task) =>
                    taskRow(task, frontendUrl, withDates && task.date ? formatShortDatePt(task.date) : undefined),
                  )
                  .join('')}
              </table>
            </td>
          </tr>
        </table>`;

const layout = (
  headerDateLabel: string,
  body: string,
  frontendUrl: string,
  title: string,
  preheader: string,
): string => `<!DOCTYPE html>
<html lang="pt-BR">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${escapeHtml(title)}</title>
  </head>
  <body style="margin:0;padding:0;background-color:#f4f5fb;">
    <span style="display:none;max-height:0;overflow:hidden;mso-hide:all;">${escapeHtml(preheader)}</span>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#f4f5fb;">
      <tr>
        <td align="center" style="padding:32px 12px;">
          <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background-color:#ffffff;border-radius:16px;overflow:hidden;box-shadow:0 2px 8px rgba(15,23,42,0.06);">
            <tr>
              <td style="${GRADIENT}padding:26px 32px;">
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                  <tr>
                    <td style="${FONT}font-size:22px;font-weight:800;color:#ffffff;letter-spacing:-0.5px;">TaskFlow</td>
                    <td align="right" style="${FONT}font-size:13px;color:rgba(255,255,255,0.9);">${headerDateLabel}</td>
                  </tr>
                </table>
              </td>
            </tr>
            <tr>
              <td style="padding:28px 32px 8px;">${body}
              </td>
            </tr>
            <tr>
              <td align="center" style="padding:8px 32px 30px;">
                <a href="${frontendUrl}" style="display:inline-block;${GRADIENT}color:#ffffff;${FONT}font-size:14px;font-weight:700;text-decoration:none;padding:12px 30px;border-radius:10px;">Abrir TaskFlow</a>
              </td>
            </tr>
          </table>
          <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;">
            <tr>
              <td align="center" style="${FONT}font-size:12px;color:#94a3b8;padding:18px 16px;">
                Você recebe este e-mail todos os dias às 7:00 ·
                <a href="${frontendUrl}/settings" style="color:#6366f1;text-decoration:none;">Gerenciar preferências</a>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;

const greetingBlock = (firstName: string): string => `
        <h1 style="${FONT}font-size:20px;font-weight:800;color:#1e293b;margin:0 0 6px;">Bom dia, ${escapeHtml(firstName)}!</h1>`;

export const buildAgendaEmail = (params: AgendaEmailParams): RenderedEmail => {
  const { firstName, todayYmd, todayGroups, overdueGroups, backlogCount, frontendUrl } = params;
  const subject = `☀️ Sua agenda de hoje — ${formatMediumDatePt(todayYmd)}`;
  const totalToday = todayGroups.reduce((sum, group) => sum + group.tasks.length, 0);
  const totalOverdue = overdueGroups.reduce((sum, group) => sum + group.tasks.length, 0);

  let body = greetingBlock(firstName);

  if (totalToday === 0) {
    const backlogNote =
      backlogCount > 0
        ? `Há <strong>${backlogCount}</strong> ${plural(
            backlogCount,
            'tarefa no backlog esperando por uma data — que tal agendá-la para hoje?',
            'tarefas no backlog esperando por uma data — que tal agendar uma delas para hoje?',
          )}`
        : 'Seu backlog também está vazio. Aproveite o descanso!';
    const headline =
      totalOverdue > 0
        ? 'Você não tem tarefas agendadas para hoje, mas há pendências atrasadas abaixo.'
        : 'Você não tem tarefas agendadas para hoje. Dia livre! 🎉';
    body += `
        <p style="${FONT}font-size:14px;color:#64748b;margin:0 0 16px;">${headline}</p>
        <p style="${FONT}font-size:14px;color:#64748b;margin:0 0 20px;">${backlogNote}</p>`;
  } else {
    body += `
        <p style="${FONT}font-size:14px;color:#64748b;margin:0 0 22px;">Você tem <strong style="color:#1e293b;">${totalToday}</strong> ${plural(
          totalToday,
          'tarefa',
          'tarefas',
        )} para hoje.</p>
        ${todayGroups.map((group) => companySection(group, frontendUrl)).join('')}`;
  }

  if (totalOverdue > 0) {
    body += `
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:8px 0 20px;">
          <tr>
            <td style="background-color:#fff1f2;border:1px solid #fecdd3;border-radius:12px;padding:16px 18px;">
              <div style="${FONT}font-size:14px;font-weight:800;color:#e11d48;padding-bottom:8px;">⚠️ Atrasadas (${totalOverdue})</div>
              ${overdueGroups.map((group) => companySection(group, frontendUrl, true)).join('')}
            </td>
          </tr>
        </table>`;
  }

  const preheader =
    totalToday > 0
      ? `Você tem ${totalToday} ${plural(totalToday, 'tarefa', 'tarefas')} para hoje${
          totalOverdue > 0 ? ` e ${totalOverdue} ${plural(totalOverdue, 'atrasada', 'atrasadas')}` : ''
        }.`
      : totalOverdue > 0
        ? `Nenhuma tarefa para hoje, mas ${totalOverdue} ${plural(totalOverdue, 'atrasada precisa', 'atrasadas precisam')} de atenção.`
        : 'Nenhuma tarefa agendada para hoje.';
  return { subject, html: layout(formatLongDatePt(todayYmd), body, frontendUrl, subject, preheader) };
};

export const buildSummaryEmail = (params: SummaryEmailParams): RenderedEmail => {
  const { firstName, todayYmd, yesterdayYmd, groups, frontendUrl } = params;
  const total = groups.reduce((sum, group) => sum + group.tasks.length, 0);
  const subject =
    total > 0
      ? `✅ Resumo de ontem — ${total} ${plural(total, 'tarefa concluída', 'tarefas concluídas')}`
      : '✅ Resumo de ontem — nenhuma tarefa concluída';

  let body = greetingBlock(firstName);

  if (total === 0) {
    body += `
        <p style="${FONT}font-size:14px;color:#64748b;margin:0 0 20px;">Nenhuma tarefa foi concluída ontem (${formatMediumDatePt(
          yesterdayYmd,
        )}). Hoje é um novo dia — bora lá! 💪</p>`;
  } else {
    body += `
        <p style="${FONT}font-size:14px;color:#64748b;margin:0 0 22px;">Ontem, ${formatMediumDatePt(
          yesterdayYmd,
        )}, você concluiu <strong style="color:#1e293b;">${total}</strong> ${plural(
          total,
          'tarefa',
          'tarefas',
        )}. Excelente trabalho! 🎉</p>
        ${groups.map((group) => companySection(group, frontendUrl)).join('')}`;
  }

  const preheader =
    total > 0
      ? `Ontem você concluiu ${total} ${plural(total, 'tarefa', 'tarefas')}. Excelente trabalho!`
      : 'Nenhuma tarefa concluída ontem. Hoje é um novo dia!';
  return { subject, html: layout(formatLongDatePt(todayYmd), body, frontendUrl, subject, preheader) };
};
