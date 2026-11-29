import { Timer, Bell, Calendar, Users, MapPin } from 'lucide-react';
// components/common/BookingCard.tsx
import React from 'react';
import { Booking } from '../../types';
import { StatusBadge, PaymentBadge } from './StatusBadge';
import { formatMoney, formatHourlyRate } from '../../utils/money';
import { formatDate, formatTimeRange } from '../../utils/time';

interface BookingCardProps {
  booking: Booking;
  guideName?: string;
  guideAvatar?: string;
  touristName?: string;
  onClick?: () => void;
  actionButton?: React.ReactNode;
}

export const BookingCard: React.FC<BookingCardProps> = ({
  booking,
  guideName,
  guideAvatar,
  touristName,
  onClick,
  actionButton,
}) => {
  return (
    <div
      onClick={onClick}
      className="bg-surface border border-line rounded-[20px] p-5 shadow-card hover:border-primary hover:shadow-md transition-all cursor-pointer flex flex-col justify-between gap-4"
    >
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-3">
          {guideAvatar && (
            <img
              src={guideAvatar}
              alt={guideName || 'HDV'}
              className="w-12 h-12 rounded-full object-cover border-2 border-primary shrink-0"
            />
          )}
          <div>
            <div className="flex items-center gap-2">
              <span className="text-label font-extrabold text-ink bg-bg px-2.5 py-0.5 rounded-md tracking-wider">
                {booking.id}
              </span>
              {booking.hourlyRateSnapshot && (
                <span className="text-label text-muted font-medium">
                  ({formatHourlyRate(booking.hourlyRateSnapshot)})
                </span>
              )}
            </div>
            <h4 className="text-body-sm font-bold text-ink mt-1">
              {guideName
                ? `HDV: ${guideName}`
                : touristName
                ? `Du khách: ${touristName}`
                : 'Đơn đặt lịch theo giờ'}
            </h4>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <StatusBadge status={booking.bookingStatus} />
          <PaymentBadge status={booking.paymentStatus} />
        </div>
      </div>

      {/* Banner cảnh báo nếu đang chờ cọc 15p hoặc chờ xác nhận hoàn thành 24h */}
      {booking.bookingStatus === 'WAITING_PAYMENT' && (
        <div className="bg-warning-bg border border-warning-line text-warning px-3.5 py-2 rounded-[10px] text-caption font-semibold flex items-center justify-between">
          <span><Timer size={20} aria-hidden="true" className="inline-block align-middle shrink-0" /> Đang giữ chỗ nguyên tử  15 phút — Chờ đặt cọc 30% ({formatMoney(booking.depositAmount)})</span>
        </div>
      )}

      {booking.bookingStatus === 'CONFIRMED' && booking.guideRequestedCompletion && (
        <div className="bg-surface-soft border border-primary text-ink px-3.5 py-2 rounded-[10px] text-caption font-semibold">
          <Bell size={20} aria-hidden="true" className="inline-block align-middle shrink-0" /> HDV đã yêu cầu xác nhận hoàn thành tour — Cửa sổ 24 giờ để xác nhận  hoặc khiếu nại
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-caption text-ink bg-surface-soft p-3.5 rounded-[10px] border border-line/60">
        <div className="flex items-center gap-2">
          <span><Calendar size={20} aria-hidden="true" className="inline-block align-middle shrink-0" /></span>
          <span className="font-semibold">
            {formatDate(booking.date)} ({formatTimeRange(booking.startTime, booking.endTime)})
          </span>
        </div>
        <div className="flex items-center gap-2">
          <span><Users size={20} aria-hidden="true" className="inline-block align-middle shrink-0" /></span>
          <span>
            <strong>{booking.guestCount}</strong> khách • <strong>{booking.hours}</strong> giờ
          </span>
        </div>
        {booking.meetingLocation && (
          <div className="flex items-center gap-2 truncate" title={booking.meetingLocation}>
            <span><MapPin size={20} aria-hidden="true" className="inline-block align-middle shrink-0" /></span>
            <span className="truncate">{booking.meetingLocation}</span>
          </div>
        )}
      </div>

      <div className="flex items-center justify-between border-t border-line pt-3.5 flex-wrap gap-3">
        <div className="flex items-center gap-4 flex-wrap">
          <div>
            <span className="text-label text-muted">Tổng dịch vụ: </span>
            <span className="text-body-sm font-extrabold text-ink tabular-nums">
              {formatMoney(booking.totalAmount)}
            </span>
          </div>
          <div className="text-label text-muted">
            Cọc 30%: <strong className="text-ink">{formatMoney(booking.depositAmount)}</strong> • Còn 70%:{' '}
            <strong className="text-ink">{formatMoney(booking.remainingAmount)}</strong>
          </div>
        </div>
        {actionButton && (
          <div onClick={(e) => e.stopPropagation()}>{actionButton}</div>
        )}
      </div>
    </div>
  );
};
