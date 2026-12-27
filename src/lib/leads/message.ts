import type { IssueId } from './schema.ts';
import type { Lead } from './types.ts';

export const issueLabels: Record<IssueId, string> = {
  'ne-slivaet-vodu': 'Не сливает воду',
  'ne-greet-vodu': 'Не греет воду',
  'ne-otzhimaet': 'Не отжимает',
  'ne-krutit-baraban': 'Не крутит барабан',
  techet: 'Течёт',
  shumit: 'Шумит и вибрирует',
  'ne-otkryvaetsya-dverca': 'Не открывается дверца',
  'ne-vklyuchaetsya': 'Не включается',
  other: 'Другое',
};

export function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

/** Заявка для мастера: пары «подпись, значение» без пустых строк. */
export function leadRows(lead: Lead): [string, string][] {
  const rows: [string, string][] = [
    ['Телефон', lead.phone],
    ['Имя', lead.name],
    ['Поломка', lead.issue ? issueLabels[lead.issue] : ''],
    ['Комментарий', lead.comment],
    ['Язык', lead.lang === 'ky' ? 'кыргызский' : 'русский'],
    ['Страница', lead.page],
    ...Object.entries(lead.attribution),
    [
      'Время',
      lead.receivedAt.toLocaleString('ru-RU', {
        timeZone: 'Asia/Bishkek',
        dateStyle: 'short',
        timeStyle: 'short',
      }),
    ],
    ['Номер', lead.id],
  ];
  return rows.filter(([, value]) => value !== '');
}
