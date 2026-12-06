import { displayLocale } from '../i18n/languages';
import type { TimeSlotData } from '../types';

const displayTimeZone = 'Asia/Ho_Chi_Minh';
const dateOptions = { year: 'numeric', month: '2-digit', day: '2-digit', timeZone: displayTimeZone } as const;

/**
 * Định dạng ngày: "2026-11-15" → "15/11/2026"
 */
export function formatDate(dateStr: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return dateStr;
  const date = new Date(`${dateStr}T00:00:00+07:00`);
  return Number.isNaN(date.getTime()) ? dateStr : new Intl.DateTimeFormat(displayLocale(), dateOptions).format(date);
}

export const formatDateVN = formatDate;

/**
 * Định dạng ngày giờ ISO: "2026-11-08T10:30:00Z" → "08/11/2026 • 17:30"
 */
export function formatDateTime(isoStr?: string): string {
  if (!isoStr) return '—';
  const d = new Date(isoStr);
  if (Number.isNaN(d.getTime())) return isoStr;
  return new Intl.DateTimeFormat(displayLocale(), {
    ...dateOptions, hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).format(d);
}

export const formatDateTimeVN = formatDateTime;

/**
 * Định dạng khoảng giờ: "09:00", "12:00" → "09:00 – 12:00"
 */
export function formatTimeRange(start: string, end: string): string {
  return `${start} – ${end}`;
}

/**
 * Tính ΔT (giờ) từ thời điểm hiện tại đến giờ khởi hành (Start_Time - Cancel_Time)
 */
export function calcDeltaHours(date: string, startTime: string): number {
  const startMs = new Date(`${date}T${startTime}:00+07:00`).getTime();
  return (startMs - Date.now()) / 3_600_000;
}

export function slotHours(slot: TimeSlotData): number {
  const hours = (time: string) => {
    const [hour, minute] = time.split(':').map(Number);
    return hour + minute / 60;
  };
  return hours(slot.endTime) - hours(slot.startTime);
}

export function isBookableSlot(slot: TimeSlotData): boolean {
  const hours = slotHours(slot);
  const operatingHour = /^(0[6-9]|1[0-9]|2[0-2]):00$/;
  return slot.status === 'AVAILABLE' && Number.isInteger(hours) && hours >= 1 && hours <= 8 &&
    operatingHour.test(slot.startTime) && operatingHour.test(slot.endTime) &&
    calcDeltaHours(slot.date, slot.startTime) >= 26;
}

/**
 * Kiểm tra giờ bắt đầu có cách hiện tại ≥ 24 giờ không
 */
export function isAtLeast24HoursAway(date: string, startTime: string): boolean {
  return calcDeltaHours(date, startTime) >= 24;
}

/**
 * Tính số giây còn lại đến mốc ISO datetime
 */
export function getSecondsUntil(isoTarget?: string, fallbackSeconds = 900): number {
  if (!isoTarget) return fallbackSeconds;
  const targetMs = new Date(isoTarget).getTime();
  if (Number.isNaN(targetMs)) return fallbackSeconds;
  const diffSec = Math.floor((targetMs - Date.now()) / 1000);
  return Math.max(0, diffSec);
}
