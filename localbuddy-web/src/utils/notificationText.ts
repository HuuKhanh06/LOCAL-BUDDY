import type { NotificationTemplate, NotificationTextValue } from '../types';
import { formatMoney } from './money';
import { formatDate } from './time';

export function notificationText(template: string, ...values: NotificationTextValue[]): NotificationTemplate {
  return { template, values };
}

export function renderNotificationText(
  message: string | NotificationTemplate,
  translate: (source: string, values?: unknown[]) => string,
): string {
  if (typeof message === 'string') return message;

  const values = message.values.map(value => {
    if (typeof value !== 'object') return value;
    return 'vnd' in value ? formatMoney(value.vnd) : formatDate(value.date);
  });
  return translate(message.template, values);
}
