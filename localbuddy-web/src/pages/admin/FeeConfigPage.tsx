// pages/admin/FeeConfigPage.tsx
// Chuẩn thiết kế tokens: var(--primary), var(--ink), var(--line), var(--primary)

import React, { useState } from 'react';
import { Percent, CheckCircle2, History, Info, AlertCircle, Calculator } from 'lucide-react';
import { useBookingContext } from '../../context/BookingContext';
import { formatMoney } from '../../utils/money';
import { formatDateTimeVN } from '../../utils/time';
import { Button } from '../../components/ui/Button';
import { useToast } from '../../components/ui/Toast';

export const FeeConfigPage: React.FC = () => {
  const {
    feeRate,
    feeHistory,
    updateFeeRate,
    getUserById,
    cancellations,
    disputes,
    withdrawals,
    kycRecords,
  } = useBookingContext();
  const { showToast } = useToast();

  const [percentValue, setPercentValue] = useState<number>(Math.round(feeRate * 100));
  const [effectiveNote, setEffectiveNote] = useState(
    'Điều chỉnh tỷ lệ phí dịch vụ nền tảng áp dụng cho các đơn đặt lịch mới tại Đà Nẵng.'
  );
  const [error, setError] = useState('');

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (percentValue < 10 || percentValue > 15) {
      setError('Tỷ lệ phí sàn bắt buộc nằm trong khoảng từ 10% đến 15%.');
      return;
    }

    const res = updateFeeRate(percentValue / 100, effectiveNote.trim());
    if (res.ok) {
      showToast(res.message, 'success');
    } else {
      setError(res.message);
      showToast(res.message, 'error');
    }
  };

  // Sample calculation for 1.000.000 VND booking
  const sampleG = 1000000;
  const sampleD = 300000;
  const sampleF = Math.round(sampleG * (percentValue / 100));

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 text-label font-bold uppercase tracking-wider text-primary-dark bg-surface-soft border border-line px-3 py-1 rounded-full mb-2">
            <Percent className="w-5 h-5" aria-hidden="true" /> Cấu hình Tham số Tài chính
          </span>
          <h1 className=" font-extrabold text-ink text-page">
            Cấu hình Tỷ lệ Phí dịch vụ Nền tảng (10% – 15%)
          </h1>
          <p className="text-body text-muted mt-0.5">
            Thiết lập mức phí hoa hồng nền tảng. Mức phí mới chỉ áp dụng cho đơn tạo mới, các đơn cũ giữ nguyên tỷ lệ phí đã lưu khi đặt lịch.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Form Card */}
        <form
          onSubmit={handleSave}
          className="lg:col-span-2 bg-surface rounded-2xl border border-line p-6 shadow-xs space-y-6"
        >
          <div className="flex items-center justify-between bg-bg text-ink border border-line p-5 rounded-2xl">
            <div>
              <div className="text-label uppercase tracking-wider text-muted font-bold">
                Tỷ lệ phí dịch vụ hiện hành
              </div>
              <div className="text-3xl font-extrabold text-primary-dark mt-1">
                {Math.round(feeRate * 100)}% / đơn hoàn thành
              </div>
            </div>
            <div className="text-right">
              <span className="px-3 py-1 rounded-full bg-surface text-primary-dark border border-line text-label font-bold shadow-xs">
                Khung chuẩn 10% – 15%
              </span>
            </div>
          </div>

          {/* Quick Select Buttons 10%..15% */}
          <div className="space-y-2.5">
            <label className="block text-caption font-extrabold text-ink">
              Chọn mức phí dịch vụ nền tảng mới (Từ 10% đến 15%) *
            </label>
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5">
              {[10, 11, 12, 13, 14, 15].map((pct) => (
                <button
                  key={pct}
                  type="button"
                  onClick={() => {
                    setPercentValue(pct);
                    setError('');
                  }}
                  className={`py-3 rounded-xl font-extrabold text-base transition-all cursor-pointer border-2 ${
                    percentValue === pct
                      ? 'bg-primary text-surface border-primary shadow-sm'
                      : 'bg-surface text-ink border-line hover:bg-surface-soft'
                  }`}
                >
                  {pct}%
                </button>
              ))}
            </div>
          </div>

          {/* Note Input */}
          <div>
            <label className="block text-label font-bold text-ink mb-1.5">
              Lý do điều chỉnh / Ghi chú nghị quyết vận hành *
            </label>
            <textarea
              rows={3}
              value={effectiveNote}
              onChange={(e) => setEffectiveNote(e.target.value)}
              placeholder="Nhập ghi chú lý do thay đổi tỷ lệ phí dịch vụ..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-line text-caption text-ink focus:outline-none focus:ring-2 focus:ring-primary"
              required
            />
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-danger-bg border border-danger-line text-label font-semibold text-danger flex items-center gap-2">
              <AlertCircle className="w-5 h-5 shrink-0" aria-hidden="true" /> {error}
            </div>
          )}

          <div className="bg-surface-soft border border-line rounded-xl p-4 text-label text-muted flex items-start gap-2.5">
            <Info className="w-5 h-5 text-primary-dark shrink-0 mt-0.5" aria-hidden="true" />
            <span>
              <strong>Bảo toàn dữ liệu lịch sử :</strong> Mọi đơn đặt lịch đã khởi tạo trước thời điểm cập nhật sẽ tiếp tục được quyết toán theo tỷ lệ phí đã lưu cứng trên đơn đó.
            </span>
          </div>

          <div className="flex justify-end">
            <Button
              type="submit"
              variant="primary"
              icon={<CheckCircle2 className="w-5 h-5" aria-hidden="true" />}
            >
              Lưu cấu hình Phí nền tảng ({percentValue}%)
            </Button>
          </div>
        </form>

        {/* Preview Impact Card */}
        <div className="bg-surface rounded-2xl border border-line p-6 shadow-xs space-y-4">
          <div className="flex items-center gap-2 border-b border-line pb-3">
            <Calculator className="w-5 h-5 text-primary-dark" aria-hidden="true" />
            <h2 className=" font-extrabold text-ink text-section">
              Mô phỏng tác động với mức phí {percentValue}%
            </h2>
          </div>

          <p className="text-label text-muted">
            Ví dụ đơn đặt lịch 4 giờ tại Đà Nẵng có tổng giá trị <strong>G = 1.000.000 ₫</strong> (Cọc 30%{' '}
            <strong>D = 300.000 ₫</strong>):
          </p>

          <div className="space-y-3 text-label">
            <div className="p-3.5 rounded-xl bg-surface-soft space-y-1.5">
              <div className="font-bold text-ink">Phí nền tảng thu về:</div>
              <div className="text-lg font-extrabold text-primary-dark">
                {formatMoney(sampleF)} ({percentValue}% × G)
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-success-bg border border-success-line space-y-1">
              <div className="font-bold text-success">
                Nếu khách trả 70% cuối ONLINE :
              </div>
              <div className="text-ink">
                Cộng vào Ví HDV {' '}
                <strong className="text-caption">{formatMoney(sampleG - sampleF)}</strong>
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-surface-soft border border-line space-y-1">
              <div className="font-bold text-primary-dark">
                Nếu khách trả 70% cuối TIỀN MẶT :
              </div>
              <div className="text-ink">
                HDV cầm 700.000 ₫ tiền mặt + Cộng thêm vào Ví HDV {' '}
                <strong className="text-caption">{formatMoney(sampleD - sampleF)}</strong>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* History Table */}
      <div className="bg-surface rounded-2xl border border-line p-6 shadow-xs space-y-4">
        <h2 className=" font-extrabold text-ink flex items-center gap-2 text-section">
          <History className="w-5 h-5 text-ink" aria-hidden="true" /> Lịch sử điều chỉnh Tỷ lệ Phí dịch vụ
        </h2>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-surface-soft border-b border-line text-label font-bold uppercase tracking-wider text-muted">
                <th className="py-3 px-4">Mã phiên bản</th>
                <th className="py-3 px-4">Tỷ lệ phí</th>
                <th className="py-3 px-4">Ghi chú áp dụng</th>
                <th className="py-3 px-4">Người cập nhật</th>
                <th className="py-3 px-4">Thời gian hiệu lực</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--line)] text-caption">
              {feeHistory.map((item) => {
                const admin = getUserById(item.updatedByAdminId);
                return (
                  <tr key={item.id} className="hover:bg-surface-soft/50">
                    <td className="py-3.5 px-4 font-mono font-bold text-ink">{item.id}</td>
                    <td className="py-3.5 px-4">
                      <span className="px-2.5 py-1 rounded-full text-label font-extrabold bg-surface-soft text-primary-dark border border-line">
                        {Math.round(item.feeRate * 100)}%
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-label text-ink">{item.effectiveNote}</td>
                    <td className="py-3.5 px-4 text-label font-semibold text-muted">
                      {admin?.fullName || item.updatedByAdminId}
                    </td>
                    <td className="py-3.5 px-4 text-label text-muted">
                      {formatDateTimeVN(item.updatedAt)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Bảng Quy tắc Đặt cọc & Chính sách Hủy/Hoàn cọc theo thời gian hủy */}
      <div className="bg-surface rounded-2xl border border-line p-6 shadow-xs space-y-4">
        <h2 className=" font-extrabold text-ink text-section">
          Chính sách Đặt cọc, Giữ khung giờ & Bậc Phạt/Hoàn theo thời gian hủy
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-label">
          <div className="p-4 rounded-xl bg-surface-soft border border-line space-y-1">
            <span className="font-bold uppercase tracking-wider text-muted block">
              Tỷ lệ Đặt cọc & Tất toán
            </span>
            <strong className="text-base text-ink block">30% Cọc • 70% Sau tour</strong>
            <p className="text-muted">Giữ khung giờ nguyên tử  đúng 15 phút khi thanh toán cọc.</p>
          </div>
          <div className="p-4 rounded-xl bg-success-bg border border-success-line space-y-1">
            <span className="font-bold uppercase tracking-wider text-success block">
              Bậc 1: Hủy trước 48 giờ
            </span>
            <strong className="text-base text-success block">Phạt 0% • Hoàn 100% cọc</strong>
            <p className="text-ink">Hủy sớm trước hơn 48 giờ so với giờ hẹn khởi hành.</p>
          </div>
          <div className="p-4 rounded-xl bg-warning-bg border border-warning-line space-y-1">
            <span className="font-bold uppercase tracking-wider text-warning block">
              Từ 24h đến 48h
            </span>
            <strong className="text-base text-warning block">Phạt 50% • Hoàn 50% cọc</strong>
            <p className="text-ink">Phần phạt 50% khấu trừ phí sàn rồi cộng bồi thường ví HDV.</p>
          </div>
          <div className="p-4 rounded-xl bg-danger-bg border border-danger-line space-y-1">
            <span className="font-bold uppercase tracking-wider text-danger block">
              Bậc 3: Hủy dưới 24 giờ
            </span>
            <strong className="text-base text-danger block">Phạt 100% • Hoàn 0% cọc</strong>
            <p className="text-ink">Nếu lỗi hủy từ phía HDV: Khách luôn được hoàn 100% cọc + HDV bị +1 vi phạm.</p>
          </div>
        </div>
      </div>

      {/* Nhật ký hoạt động quản trị & kiểm toán hệ thống (System Activity Audit Log) */}
      <div className="bg-surface rounded-2xl border border-line p-6 shadow-xs space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <h2 className=" font-extrabold text-ink text-section">
            Nhật ký Hoạt động & Truy vết Hệ thống (Audit Log)
          </h2>
          <span className="text-label font-bold text-primary-dark bg-surface-soft border border-line px-2.5 py-1 rounded-full">
            Tự động ghi nhận mọi thay đổi trạng thái nhạy cảm
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-surface-soft border-b border-line text-label font-bold uppercase tracking-wider text-muted">
                <th className="py-3 px-4">Thời gian</th>
                <th className="py-3 px-4">Phân loại</th>
                <th className="py-3 px-4">Đối tượng</th>
                <th className="py-3 px-4">Chi tiết sự kiện kiểm toán</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--line)] text-label">
              {[
                ...feeHistory.map((f) => ({
                  id: `audit-fee-${f.id}`,
                  time: f.updatedAt,
                  category: 'CẤU HÌNH PHÍ',
                  ref: f.id,
                  detail: `Cập nhật tỷ lệ phí nền tảng thành ${Math.round(f.feeRate * 100)}% — ${f.effectiveNote}`,
                })),
                ...kycRecords
                  .filter((k) => k.reviewedAt)
                  .map((k) => ({
                    id: `audit-kyc-${k.id}`,
                    time: k.reviewedAt || k.submittedAt,
                    category: 'THẨM ĐỊNH KYC',
                    ref: k.id,
                    detail: `Hồ sơ KYC của ${getUserById(k.guideId)?.fullName || k.guideId}: ${k.status} (${k.reviewNote || 'Đã duyệt'})`,
                  })),
                ...disputes
                  .filter((d) => d.resolvedAt)
                  .map((d) => ({
                    id: `audit-dsp-${d.id}`,
                    time: d.resolvedAt || d.createdAt,
                    category: 'PHÁN QUYẾT TRANH CHẤP',
                    ref: d.bookingId,
                    detail: `Xử lý khiếu nại ${d.id} (${d.decision || 'RESOLVED'}): ${d.resolutionNote || d.reasonCategory}`,
                  })),
                ...withdrawals
                  .filter((w) => w.processedAt)
                  .map((w) => ({
                    id: `audit-wd-${w.id}`,
                    time: w.processedAt || w.createdAt,
                    category: 'DUYỆT RÚT TIỀN',
                    ref: w.id,
                    detail: `Lệnh rút ${formatMoney(w.amount)} của ${getUserById(w.guideId)?.fullName || w.guideId}: ${w.status} (${w.transactionRef || w.adminNote || ''})`,
                  })),
                ...cancellations.slice(0, 6).map((c) => ({
                  id: `audit-can-${c.id}`,
                  time: c.cancelledAt,
                  category: 'HỦY & HOÀN CỌC',
                  ref: c.bookingId,
                  detail: `${c.cancellationType} (${c.deltaHours} giờ trước hẹn, phạt ${Math.round(c.penaltyRate * 100)}%, hoàn khách ${formatMoney(c.refundToTourist)})`,
                })),
              ]
                .sort((a, b) => b.time.localeCompare(a.time))
                .slice(0, 12)
                .map((log) => (
                  <tr key={log.id} className="hover:bg-surface-soft/50">
                    <td className="py-3 px-4 font-mono text-muted whitespace-nowrap">
                      {formatDateTimeVN(log.time)}
                    </td>
                    <td className="py-3 px-4">
                      <span className="px-2 py-0.5 rounded bg-bg text-ink border border-line font-bold text-label">
                        {log.category}
                      </span>
                    </td>
                    <td className="py-3 px-4 font-bold text-ink">{log.ref}</td>
                    <td className="py-3 px-4 text-ink">{log.detail}</td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
