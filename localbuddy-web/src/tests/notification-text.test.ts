import { describe, expect, it } from 'vitest';
import { notificationText, renderNotificationText } from '../utils/notificationText';

describe('stored notification text', () => {
  it('keeps existing plain-text notifications readable', () => {
    expect(renderNotificationText('Thông báo cũ', () => 'unused')).toBe('Thông báo cũ');
  });

  it('formats saved arguments at render time and preserves user-entered text', () => {
    const stored = notificationText('Cọc {{v0}} cho ngày {{v1}}. Lý do: {{v2}}', {
      vnd: 150000,
    }, { date: '2026-11-29' }, 'Lý do {{v0}}');
    const translated = renderNotificationText(stored, (source, values) =>
      source.replace(/\{\{v(\d+)\}\}/g, (_, index: string) => String(values?.[Number(index)])),
    );
    expect(translated).toBe('Cọc 150.000 ₫ cho ngày 29/11/2026. Lý do: Lý do {{v0}}');
  });
});
