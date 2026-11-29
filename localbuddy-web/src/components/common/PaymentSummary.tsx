// components/common/PaymentSummary.tsx
// Bảng chi tiết tài chính minh bạch theo từng vai trò
// Quy tắc bất biến: Du khách KHÔNG BAO GIỜ nhìn thấy Phí hoa hồng nền tảng (Fee_Rate).

import React from 'react';
import { formatMoney, formatHourlyRate } from '../../utils/money';

interface PaymentSummaryProps {
  hourlyRate?: number;
  hours?: number;
  total: number;         // G = Hourly_Rate * Hours
  deposit: number;       // D = 30% G
  remaining: number;     // B = 70% G
  feeRate?: number;      // Tỷ lệ phí sàn snapshot
  platformFee?: number;  // F = G * Fee_Rate (Chỉ hiển thị cho Guide & Admin)
  guideReceives?: number;// G - F (Khi khách trả Online 70%)
  paymentMethod?: 'ONLINE' | 'CASH';
  mode: 'tourist' | 'guide' | 'admin';
}

export const PaymentSummary: React.FC<PaymentSummaryProps> = ({
  hourlyRate,
  hours,
  total,
  deposit,
  remaining,
  feeRate,
  platformFee,
  guideReceives,
  paymentMethod,
  mode,
}) => {
  const computedFee =
    platformFee !== undefined
      ? platformFee
      : feeRate !== undefined
      ? Math.round(total * feeRate)
      : undefined;
  const computedGuideOnline =
    guideReceives !== undefined
      ? guideReceives
      : computedFee !== undefined
      ? total - computedFee
      : undefined;
  const computedGuideCashDelta =
    computedFee !== undefined ? deposit - computedFee : undefined;

  return (
    <div className="bg-surface-soft border border-line rounded-[12px] p-5 space-y-3">
      <div className="flex items-center justify-between border-b border-line pb-2.5">
        <h4 className="text-body-sm font-bold text-ink">
          Chi tiết thanh toán & Đặt cọc
        </h4>
        {hourlyRate && hours && (
          <span className="text-label font-semibold text-muted">
            {formatHourlyRate(hourlyRate)} × {hours} giờ
          </span>
        )}
      </div>

      <div className="flex justify-between text-caption">
        <span className="text-muted">Tổng giá trị dịch vụ (G = 100%):</span>
        <span className="font-extrabold tabular-nums text-ink">
          {formatMoney(total)}
        </span>
      </div>

      <div className="flex justify-between text-caption bg-surface p-2.5 rounded-[10px] border border-primary/60">
        <div>
          <span className="font-bold text-ink">1. Đặt cọc giữ lịch 30%:</span>
          <p className="text-label text-muted">
            Thanh toán Online trong 15 phút sau khi HDV chấp nhận
          </p>
        </div>
        <span className="font-extrabold tabular-nums text-ink self-center">
          {formatMoney(deposit)}
        </span>
      </div>

      <div className="flex justify-between text-caption bg-surface p-2.5 rounded-[10px] border border-line">
        <div>
          <span className="font-bold text-ink">2. Tất toán 70% còn lại:</span>
          <p className="text-label text-muted">
            Thanh toán sau khi kết thúc tour (Online hoặc Tiền mặt)
          </p>
        </div>
        <span className="font-bold tabular-nums text-ink self-center">
          {formatMoney(remaining)}
        </span>
      </div>

      {/* Chỉ HDV và Admin mới nhìn thấy Phí hoa hồng nền tảng và Công thức quyết toán Ví  */}
      {mode !== 'tourist' && computedFee !== undefined && (
        <div className="border-t border-line pt-3 mt-2 space-y-2">
          <p className="text-label font-bold uppercase tracking-wider text-ink">
            Đối soát doanh thu Hướng dẫn viên
          </p>
          <div className="flex justify-between text-caption">
            <span className="text-muted">
              Phí hoa hồng nền tảng ({feeRate ? `${(feeRate * 100).toFixed(0)}%` : 'Snapshot'} trên tổng G):
            </span>
            <span className="text-danger tabular-nums font-bold">
              −{formatMoney(computedFee)}
            </span>
          </div>

          {computedGuideOnline !== undefined && (
            <div className="flex justify-between text-caption font-bold text-success">
              <span>Tổng thu nhập thực nhận của HDV:</span>
              <span className="tabular-nums">{formatMoney(computedGuideOnline)}</span>
            </div>
          )}

          {computedGuideCashDelta !== undefined && (
            <div className="text-label bg-bg/70 p-2.5 rounded-[8px] text-ink space-y-1">
              <div>
                • <strong>Nếu khách trả 70% Online:</strong> Ví HDV cộng{' '}
                <strong className="text-success">+{formatMoney(computedGuideOnline || 0)}</strong>
              </div>
              <div>
                • <strong>Nếu khách trả 70% Tiền mặt ({formatMoney(remaining)}):</strong> HDV đã cầm trực tiếp 70%, sàn khấu trừ phí vào cọc 30% và cộng phần dư{' '}
                <strong className="text-success">
                  +{formatMoney(computedGuideCashDelta)}
                </strong>{' '}
                vào ví HDV.
              </div>
              {paymentMethod && (
                <div className="pt-1 font-semibold text-ink">
                  Phương thức khách chọn: {paymentMethod === 'ONLINE' ? 'Thanh toán Online' : 'Tiền mặt trực tiếp'}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
