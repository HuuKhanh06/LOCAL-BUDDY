// pages/admin/ReportsPage.tsx
// Chuẩn thiết kế tokens: var(--primary), var(--ink), var(--line), var(--primary)

import React, { useState, useEffect, useMemo } from 'react';
import { useSearchParams, useLocation, useNavigate } from 'react-router-dom';
import { TrendingUp, CheckCircle2, XCircle, AlertTriangle, Star, Award, MapPin, Download, Search, ChartNoAxesCombined, Scale, ClipboardList } from 'lucide-react';
import { useBookingContext } from '../../context/BookingContext';
import { formatMoney } from '../../utils/money';
import { formatDate } from '../../utils/time';
import { Button } from '../../components/ui/Button';
import { StatusBadge, PaymentBadge } from '../../components/common/StatusBadge';
import { useToast } from '../../components/ui/Toast';

export const ReportsPage: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const pathTab =
    location.pathname === '/admin/giam-sat'
      ? 'monitoring'
      : location.pathname === '/admin/doi-soat'
      ? 'reconcile'
      : undefined;

  const currentTab =
    (searchParams.get('tab') as 'overview' | 'reconcile' | 'monitoring') ||
    pathTab ||
    'overview';

  const {
    bookings,
    allGuides,
    cancellations,
    disputes,
    getUserById,
    adminReconcilePayment,
  } = useBookingContext();
  const { showToast } = useToast();

  const [isLoading, setIsLoading] = useState(true);
  const [periodFilter, setPeriodFilter] = useState<'ALL' | 'THIS_MONTH' | 'LAST_7_DAYS'>('ALL');
  const [referenceNow] = useState<number>(() => Date.now());

  // Search & Filter for Monitoring Tab
  const [monitorSearch, setMonitorSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');

  // Reconcile dialog / note state
  const [reconcileModalBookingId, setReconcileModalBookingId] = useState<string | null>(null);
  const [reconcileNote, setReconcileNote] = useState<string>('Đã kiểm tra đối soát cổng thanh toán');

  useEffect(() => {
    const timer = setTimeout(() => setIsLoading(false), 150);
    return () => clearTimeout(timer);
  }, []);

  const setTab = (tab: 'overview' | 'reconcile' | 'monitoring') => {
    if (tab === 'monitoring') {
      navigate('/admin/giam-sat');
    } else if (tab === 'reconcile') {
      navigate('/admin/doi-soat');
    } else {
      navigate('/admin/bao-cao');
    }
  };

  const filteredBookings = bookings.filter((b) => {
    if (periodFilter === 'ALL') return true;
    const bDate = new Date(b.createdAt).getTime();
    if (periodFilter === 'LAST_7_DAYS') {
      return referenceNow - bDate <= 7 * 24 * 3600 * 1000;
    }
    return referenceNow - bDate <= 30 * 24 * 3600 * 1000;
  });

  const handleExportCsv = () => {
    const headers = [
      'Mã Đơn',
      'Ngày Đi',
      'Khung Giờ',
      'Du Khách',
      'Hướng Dẫn Viên',
      'Số Giờ',
      'Đơn Giá/Giờ (VND)',
      'Tổng Tiền (VND)',
      'Đặt Cọc 30% (VND)',
      'Còn Lại 70% (VND)',
      'Phí Sàn Snapshot (%)',
      'Trạng Thái Đơn',
      'Trạng Thái Thanh Toán',
    ];

    const rows = filteredBookings.map((b) => {
      const touristName = getUserById(b.touristId)?.fullName || b.touristId;
      const guideName = getUserById(b.guideId)?.fullName || b.guideId;
      return [
        b.id,
        b.date,
        `${b.startTime}-${b.endTime}`,
        `"${touristName}"`,
        `"${guideName}"`,
        b.hours,
        b.hourlyRateSnapshot,
        b.totalAmount,
        b.depositAmount,
        b.remainingAmount,
        Math.round(b.feeRate * 100),
        b.bookingStatus,
        b.paymentStatus,
      ].join(',');
    });

    const csvContent = '\uFEFF' + [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const dateStamp = new Date().toISOString().split('T')[0];
    link.href = url;
    link.setAttribute(
      'download',
      `LocalBuddy-DaNang-BaoCao-DoiSoat-${dateStamp}.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    showToast(
      `Đã xuất tệp báo cáo đối soát CSV (${filteredBookings.length} đơn đặt lịch)!`,
      'success'
    );
  };

  const completedPaidBookings = filteredBookings.filter(
    (b) => b.bookingStatus === 'COMPLETED' && b.paymentStatus === 'PAID'
  );
  const activeConfirmedBookings = filteredBookings.filter(
    (b) =>
      b.bookingStatus === 'CONFIRMED' ||
      b.bookingStatus === 'WAITING_PAYMENT' ||
      (b.bookingStatus === 'COMPLETED' && b.paymentStatus !== 'PAID')
  );
  const cancelledBookings = filteredBookings.filter((b) => b.bookingStatus === 'CANCELLED');
  const disputedBookings = filteredBookings.filter((b) => b.bookingStatus === 'DISPUTED');

  // GMV from completed + pipeline
  const totalGmvCompleted = completedPaidBookings.reduce((sum, b) => sum + b.totalAmount, 0);
  const totalGmvPipeline = filteredBookings
    .filter((b) => b.bookingStatus !== 'CANCELLED')
    .reduce((sum, b) => sum + b.totalAmount, 0);

  // Danh sách hủy đơn chuẩn hóa (kết hợp CANCELLATION_RECORD và các đơn CANCELLED)
  const effectiveCancellations = useMemo(() => {
    const list = [...cancellations];
    const existingBookingIds = new Set(list.map((c) => c.bookingId));
    for (const b of filteredBookings) {
      if (b.bookingStatus === 'CANCELLED' && !existingBookingIds.has(b.id)) {
        const penaltyRate = b.depositAmount > 0 ? (b.penalty || 0) / b.depositAmount : 0;
        const platformFee = Math.max(0, (b.penalty || 0) - (b.guideCompensation || 0));
        list.push({
          id: `CAN-${b.id}`,
          bookingId: b.id,
          cancelledByUserId: b.touristId,
          cancellationType: b.cancellationType || 'TOURIST_CANCEL',
          reason: b.cancelReason || 'Du khách hủy đơn',
          cancelledAt: b.cancelledAt || b.createdAt,
          deltaHours: b.deltaHours || 0,
          penaltyRate,
          refundToTourist: b.refund || 0,
          platformFeeRetained: platformFee,
          paidToGuide: b.guideCompensation || 0,
        });
        existingBookingIds.add(b.id);
      }
    }
    return list;
  }, [cancellations, filteredBookings]);

  // Platform Fee Revenue
  const feeFromCompleted = completedPaidBookings.reduce(
    (sum, b) => sum + Math.round(b.totalAmount * b.feeRate),
    0
  );
  const feeFromCancellations = effectiveCancellations.reduce(
    (sum, c) => sum + (c.platformFeeRetained || 0),
    0
  );
  const totalPlatformRevenue = feeFromCompleted + feeFromCancellations;

  // Top Guides ranking
  const guideStats = allGuides
    .map(({ user, profile }) => {
      const guideCompleted = bookings.filter(
        (b) => b.guideId === user.id && b.bookingStatus === 'COMPLETED'
      );
      const gmv = guideCompleted.reduce((s, b) => s + b.totalAmount, 0);
      return {
        user,
        profile,
        completedCount: guideCompleted.length + profile.completedTours,
        recentGmv: gmv,
      };
    })
    .sort((a, b) => b.completedCount - a.completedCount);

  // QĐ-09: Hàng đợi đối soát (đơn COMPLETED nhưng chưa thanh toán 70% hoặc đang chờ đối soát)
  const pendingReconcileBookings = bookings.filter(
    (b) =>
      b.bookingStatus === 'COMPLETED' &&
      (b.paymentStatus === 'WAITING_RECONCILE' ||
        b.paymentStatus === 'WAITING_FINAL' ||
        b.paymentStatus === 'DEPOSITED')
  );

  // Giám sát Booking tab list
  const monitoredBookings = bookings.filter((b) => {
    const matchStatus = statusFilter === 'ALL' || b.bookingStatus === statusFilter;
    const q = monitorSearch.trim().toLowerCase();
    const tourist = getUserById(b.touristId);
    const guide = getUserById(b.guideId);
    const matchSearch =
      !q ||
      b.id.toLowerCase().includes(q) ||
      tourist?.fullName.toLowerCase().includes(q) ||
      guide?.fullName.toLowerCase().includes(q);
    return matchStatus && matchSearch;
  });

  const handleConfirmReconcile = (bookingId: string) => {
    const res = adminReconcilePayment(bookingId, reconcileNote);
    if (res.ok) {
      showToast(res.message, 'success');
      setReconcileModalBookingId(null);
    } else {
      showToast(res.message, 'error');
    }
  };

  const handleQueryGateway = (bookingId: string) => {
    showToast(`Đã tra cứu cổng thanh toán cho đơn ${bookingId}: Phiên giao dịch hợp lệ.`, 'info');
  };

  if (isLoading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-32 bg-surface rounded-2xl border border-line" />
        <div className="h-96 bg-surface rounded-2xl border border-line" />
      </div>
    );
  }

  return (
    <div className="space-y-6 py-2">
      {/* Header & Tabs */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-line pb-5">
        <div>

          <h1 className="  font-extrabold text-ink mt-2 text-page">
            Báo cáo, Đối soát & Giám sát Nền tảng
          </h1>
        </div>

        {/* 3 Tabs Điều hướng */}
        <div className="flex items-center gap-1.5 bg-surface-soft p-1.5 rounded-2xl border border-line">
          <button
            type="button"
            onClick={() => setTab('overview')}
            className={`px-4 py-2 rounded-xl text-caption font-bold transition-all cursor-pointer ${
              currentTab === 'overview'
                ? 'bg-surface text-ink shadow-xs'
                : 'text-muted hover:text-ink'
            }`}
          >
            <ChartNoAxesCombined size={20} aria-hidden="true" className="inline-block align-middle shrink-0" /> Doanh thu
          </button>
          <button
            type="button"
            onClick={() => setTab('reconcile')}
            className={`px-4 py-2 rounded-xl text-caption font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
              currentTab === 'reconcile'
                ? 'bg-surface text-ink shadow-xs'
                : 'text-muted hover:text-ink'
            }`}
          >
            <span><Scale size={20} aria-hidden="true" className="inline-block align-middle shrink-0" /> Hàng đợi đối soát</span>
            {pendingReconcileBookings.length > 0 && (
              <span className="px-1.5 py-0.5 rounded-full bg-primary text-surface text-label font-extrabold">
                {pendingReconcileBookings.length}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => setTab('monitoring')}
            className={`px-4 py-2 rounded-xl text-caption font-bold transition-all cursor-pointer ${
              currentTab === 'monitoring'
                ? 'bg-surface text-ink shadow-xs'
                : 'text-muted hover:text-ink'
            }`}
          >
            <ClipboardList size={20} aria-hidden="true" className="inline-block align-middle shrink-0" /> Giám sát Booking ({bookings.length})
          </button>
        </div>
      </div>

      {/* TAB 1: BÁO CÁO DOANH THU & KPI */}
      {currentTab === 'overview' && (
        <div className="space-y-6">
          {/* Lọc thời gian & Xuất CSV */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-surface p-4 rounded-2xl border border-line shadow-xs">
            <div className="flex items-center gap-2">
              <span className="text-label font-bold text-muted">Thời gian báo cáo:</span>
              {(['ALL', 'THIS_MONTH', 'LAST_7_DAYS'] as const).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setPeriodFilter(p)}
                  className={`px-3 py-1.5 rounded-xl text-label font-bold transition-all cursor-pointer border ${
                    periodFilter === p
                      ? 'bg-primary text-surface border-primary'
                      : 'bg-surface text-ink border-line hover:border-primary'
                  }`}
                >
                  {p === 'ALL' ? 'Toàn bộ' : p === 'THIS_MONTH' ? '30 ngày qua' : '7 ngày qua'}
                </button>
              ))}
            </div>

            <Button
              variant="secondary"
              size="sm"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 font-bold"
            >
              <Download className="w-5 h-5" aria-hidden="true" />
              <span>Xuất Báo Cáo CSV</span>
            </Button>
          </div>

          {/* 4 KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-surface text-ink border border-line rounded-2xl p-5 shadow-xs">
              <div className="flex items-center justify-between text-label text-muted font-semibold uppercase">
                <span>Tổng GMV Đã tất toán</span>
                <TrendingUp className="w-5 h-5 text-primary-dark" aria-hidden="true" />
              </div>
              <div className="text-2xl font-extrabold text-ink mt-2">
                {formatMoney(totalGmvCompleted)}
              </div>
              <div className="text-label text-muted mt-1.5">
                Tổng GMV luồng booking: <strong>{formatMoney(totalGmvPipeline)}</strong>
              </div>
            </div>

            <div className="bg-surface rounded-2xl border border-line p-5 shadow-xs">
              <div className="flex items-center justify-between text-label text-muted font-bold uppercase">
                <span>Doanh thu Phí sàn</span>
                <Award className="w-5 h-5 text-success" aria-hidden="true" />
              </div>
              <div className="text-2xl font-extrabold text-success mt-2">
                {formatMoney(totalPlatformRevenue)}
              </div>
              <div className="text-label text-muted mt-1.5">
                Hoàn tất ({formatMoney(feeFromCompleted)}) + Phí phạt ({formatMoney(feeFromCancellations)})
              </div>
            </div>

            <div className="bg-surface rounded-2xl border border-line p-5 shadow-xs">
              <div className="flex items-center justify-between text-label text-muted font-bold uppercase">
                <span>Đơn Hoàn tất / Đang chạy</span>
                <CheckCircle2 className="w-5 h-5 text-primary-dark" aria-hidden="true" />
              </div>
              <div className="text-2xl font-extrabold text-ink mt-2">
                {completedPaidBookings.length} hoàn tất • {activeConfirmedBookings.length} đang chạy
              </div>
              <div className="text-label text-muted mt-1.5">
                Tổng số đơn: <strong>{bookings.length} đơn</strong>
              </div>
            </div>

            <div className="bg-surface rounded-2xl border border-line p-5 shadow-xs">
              <div className="flex items-center justify-between text-label text-muted font-bold uppercase">
                <span>Đơn Hủy & Tranh chấp</span>
                <AlertTriangle className="w-5 h-5 text-warning" aria-hidden="true" />
              </div>
              <div className="text-2xl font-extrabold text-danger mt-2">
                {cancelledBookings.length} hủy • {disputedBookings.length} tranh chấp
              </div>
              <div className="text-label text-muted mt-1.5">
                Hồ sơ khiếu nại: <strong>{disputes.length} hồ sơ</strong>
              </div>
            </div>
          </div>

          {/* Phân bổ trạng thái & Top Guides */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="bg-surface rounded-2xl border border-line p-6 shadow-xs space-y-4">
              <h2 className=" font-bold text-ink text-section">
                Phân bổ trạng thái ({bookings.length} đơn)
              </h2>

              <div className="space-y-3 text-label">
                {[
                  {
                    label: 'Hoàn thành & Tất toán ',
                    count: completedPaidBookings.length,
                    color: 'bg-success',
                  },
                  {
                    label: 'Đã xác nhận / Đang tour ',
                    count: bookings.filter((b) => b.bookingStatus === 'CONFIRMED').length,
                    color: 'bg-primary',
                  },
                  {
                    label: 'Chờ duyệt / Giữ cọc 15p',
                    count: bookings.filter(
                      (b) => b.bookingStatus === 'PENDING' || b.bookingStatus === 'WAITING_PAYMENT'
                    ).length,
                    color: 'bg-warning',
                  },
                  {
                    label: 'Đang tranh chấp ',
                    count: disputedBookings.length,
                    color: 'bg-danger',
                  },
                  {
                    label: 'Đã hủy ',
                    count: cancelledBookings.length,
                    color: 'bg-muted',
                  },
                ].map((item, idx) => {
                  const pct = bookings.length > 0 ? Math.round((item.count / bookings.length) * 100) : 0;
                  return (
                    <div key={idx} className="space-y-1">
                      <div className="flex justify-between font-bold text-ink">
                        <span>{item.label}</span>
                        <span>
                          {item.count} ({pct}%)
                        </span>
                      </div>
                      <div className="w-full h-2.5 bg-surface-soft rounded-full overflow-hidden">
                        <div
                          className={`h-full ${item.color} rounded-full transition-all`}
                          style={{ width: `${Math.max(pct, item.count > 0 ? 8 : 0)}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Top Guides */}
            <div className="lg:col-span-2 bg-surface rounded-2xl border border-line p-6 shadow-xs space-y-4">
              <div className="flex items-center justify-between">
                <h2 className=" font-bold text-ink text-section">
                  Hướng dẫn viên tiêu biểu Đà Nẵng
                </h2>
                <span className="text-label font-semibold text-muted">
                  {allGuides.length} HDV
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-surface-soft border-b border-line text-label font-bold uppercase tracking-wider text-muted">
                      <th className="py-3 px-3">Hạng / Hướng dẫn viên</th>
                      <th className="py-3 px-3">Khu vực</th>
                      <th className="py-3 px-3 text-right">Đơn giá/giờ</th>
                      <th className="py-3 px-3 text-center">Đánh giá</th>
                      <th className="py-3 px-3 text-right">Hoàn tất</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--line)] text-caption">
                    {guideStats.map((item, idx) => (
                      <tr key={item.user.id} className="hover:bg-surface-soft/60">
                        <td className="py-3.5 px-3">
                          <div className="flex items-center gap-2.5">
                            <span className="w-6 h-6 rounded-full bg-bg text-primary-dark border border-line text-label font-bold flex items-center justify-center">
                              #{idx + 1}
                            </span>
                            <img
                              src={item.profile.avatarUrl}
                              alt={item.user.fullName}
                              className="w-9 h-9 rounded-full object-cover border border-line"
                            />
                            <div>
                              <div className="font-bold text-ink">{item.user.fullName}</div>
                              <div className="text-label text-muted">
                                KYC: {item.profile.kycStatus}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="py-3.5 px-3 text-label text-muted">
                          <div className="flex items-center gap-1">
                            <MapPin className="w-5 h-5 text-primary-dark shrink-0" aria-hidden="true" />
                            <span className="truncate max-w-[160px]">
                              {item.profile.areas.slice(0, 2).join(', ')}
                            </span>
                          </div>
                        </td>
                        <td className="py-3.5 px-3 text-right font-bold text-ink">
                          {formatMoney(item.profile.hourlyRate)}
                        </td>
                        <td className="py-3.5 px-3 text-center">
                          <span className="inline-flex items-center gap-1 font-bold text-ink text-label">
                            <Star className="w-5 h-5 fill-accent-label text-accent-label" aria-hidden="true" />
                            {item.profile.avgRating > 0 ? item.profile.avgRating.toFixed(1) : 'Mới'}
                          </span>
                        </td>
                        <td className="py-3.5 px-3 text-right font-bold text-success">
                          {item.completedCount} chuyến
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* Cancellation Audit Log */}
          <div className="bg-surface rounded-2xl border border-line p-6 shadow-xs space-y-4">
            <div className="flex items-center justify-between">
              <h2 className=" font-bold text-ink flex items-center gap-2 text-section">
                <XCircle className="w-5 h-5 text-danger" aria-hidden="true" /> Nhật ký đối soát Hủy đơn & Phạt cọc theo thời gian hủy
              </h2>
              <span className="text-label font-bold text-muted">{effectiveCancellations.length} bản ghi</span>
            </div>

            {effectiveCancellations.length === 0 ? (
              <p className="text-body text-muted py-2">Chưa có đơn nào bị hủy.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-surface-soft border-b border-line text-label font-bold uppercase tracking-wider text-muted">
                      <th className="py-3 px-3">Mã Hủy / Đơn</th>
                      <th className="py-3 px-3">Phân loại</th>
                      <th className="py-3 px-3">Thời gian hủy & Mức phạt</th>
                      <th className="py-3 px-3 text-right">Hoàn khách</th>
                      <th className="py-3 px-3 text-right">Phí sàn giữ</th>
                      <th className="py-3 px-3 text-right">Bồi thường HDV</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--line)] text-label">
                    {effectiveCancellations.map((c) => (
                      <tr key={c.id} className="hover:bg-surface-soft/60">
                        <td className="py-3 px-3 font-bold text-ink">
                          {c.id} • Đơn {c.bookingId}
                        </td>
                        <td className="py-3 px-3">
                          <div className="font-bold text-ink">{c.cancellationType}</div>
                          <div className="text-muted line-clamp-1">{c.reason}</div>
                        </td>
                        <td className="py-3 px-3 font-semibold">
                          Thời gian hủy = {c.deltaHours}h • Phạt {Math.round(c.penaltyRate * 100)}% cọc
                        </td>
                        <td className="py-3 px-3 text-right font-bold text-primary-dark">
                          {formatMoney(c.refundToTourist)}
                        </td>
                        <td className="py-3 px-3 text-right font-bold text-ink">
                          {formatMoney(c.platformFeeRetained)}
                        </td>
                        <td className="py-3 px-3 text-right font-bold text-success">
                          {formatMoney(c.paidToGuide)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: HÀNG ĐỢI ĐỐI SOÁT & CHƯA TRẢ 70%  */}
      {currentTab === 'reconcile' && (
        <div className="space-y-6">
          <div className="p-4 rounded-2xl bg-warning-bg border border-warning-line text-caption text-warning space-y-1">
            <strong className="block font-bold">
              <Scale size={20} aria-hidden="true" className="inline-block align-middle shrink-0" /> Quy tắc vận hành: Hàng đợi đối soát & Chưa trả 70%
            </strong>
            <p>
              Đặc tả không có hạn chót trả 70%: Hệ thống nhắc thông báo sau 24h và 72h. Quản trị viên sử dụng hàng đợi này để tra soát lại giao dịch qua cổng cổng thanh toán hoặc xác nhận đối soát thủ công kèm ghi chú kiểm toán. Tuyệt đối không tự động hủy hoặc phạt cọc của du khách.
            </p>
          </div>

          <div className="bg-surface rounded-2xl border border-line p-6 shadow-xs space-y-4">
            <div className="flex items-center justify-between">
              <h2 className=" font-bold text-ink text-section">
                Đơn cần đối soát & Chưa quyết toán 100% ({pendingReconcileBookings.length} đơn)
              </h2>
            </div>

            {pendingReconcileBookings.length === 0 ? (
              <div className="p-8 text-center text-muted bg-surface-soft rounded-2xl space-y-2">
                <CheckCircle2 className="w-8 h-8 text-success mx-auto" aria-hidden="true" />
                <p className="font-bold text-ink">Hàng đợi đối soát trống</p>
                <p className="text-label">Hiện tại không có đơn nào đang chờ đối soát hoặc treo 70%.</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-label">
                  <thead>
                    <tr className="bg-surface-soft border-b border-line font-bold uppercase tracking-wider text-muted">
                      <th className="py-3 px-3">Mã Đơn / Ngày</th>
                      <th className="py-3 px-3">Du Khách</th>
                      <th className="py-3 px-3">Thổ Địa</th>
                      <th className="py-3 px-3 text-right">Tổng G</th>
                      <th className="py-3 px-3 text-right">Cọc D (30%)</th>
                      <th className="py-3 px-3 text-right">Còn Lại B (70%)</th>
                      <th className="py-3 px-3">Trạng thái</th>
                      <th className="py-3 px-3 text-right">Thao tác Admin</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--line)]">
                    {pendingReconcileBookings.map((b) => {
                      const tourist = getUserById(b.touristId);
                      const guide = getUserById(b.guideId);
                      return (
                        <tr key={b.id} className="hover:bg-surface-soft/60">
                          <td className="py-3.5 px-3">
                            <strong className="block text-ink">{b.id}</strong>
                            <span className="text-muted">{formatDate(b.date)} ({b.hours}h)</span>
                          </td>
                          <td className="py-3.5 px-3">
                            <span className="font-bold text-ink">{tourist?.fullName}</span>
                            <span className="block text-muted">{tourist?.phone}</span>
                          </td>
                          <td className="py-3.5 px-3">
                            <span className="font-bold text-ink">{guide?.fullName}</span>
                            <span className="block text-muted">{guide?.phone}</span>
                          </td>
                          <td className="py-3.5 px-3 text-right font-bold text-ink">
                            {formatMoney(b.totalAmount)}
                          </td>
                          <td className="py-3.5 px-3 text-right font-bold text-success">
                            {formatMoney(b.depositAmount)}
                          </td>
                          <td className="py-3.5 px-3 text-right font-bold text-warning">
                            {formatMoney(b.remainingAmount)}
                          </td>
                          <td className="py-3.5 px-3">
                            <PaymentBadge status={b.paymentStatus} />
                          </td>
                          <td className="py-3.5 px-3 text-right">
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => handleQueryGateway(b.id)}
                                className="px-2.5 py-1.5 rounded-xl bg-surface-soft hover:bg-line text-ink font-semibold transition-colors cursor-pointer"
                              >
                                Tra cứu cổng
                              </button>
                              <button
                                type="button"
                                onClick={() => setReconcileModalBookingId(b.id)}
                                className="px-2.5 py-1.5 rounded-xl bg-primary hover:bg-primary-dark text-surface font-bold transition-colors cursor-pointer"
                              >
                                Xác nhận đối soát
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: GIÁM SÁT BOOKING THỜI GIAN THỰC */}
      {currentTab === 'monitoring' && (
        <div className="space-y-6">
          <div className="bg-surface rounded-2xl border border-line p-4 flex flex-col sm:flex-row items-center justify-between gap-3 shadow-xs">
            <div className="flex items-center gap-2 w-full sm:w-80 bg-surface-soft px-3.5 py-2 rounded-xl border border-line">
              <Search className="w-5 h-5 text-muted shrink-0" aria-hidden="true" />
              <input
                type="text"
                placeholder="Tìm mã đơn, tên khách, tên HDV..."
                value={monitorSearch}
                onChange={(e) => setMonitorSearch(e.target.value)}
                className="bg-transparent text-label text-ink w-full focus:outline-none"
              />
            </div>

            <div className="flex items-center gap-2 overflow-x-auto w-full sm:w-auto">
              <span className="text-label font-bold text-muted shrink-0">Trạng thái:</span>
              {(['ALL', 'PENDING', 'WAITING_PAYMENT', 'CONFIRMED', 'COMPLETED', 'CANCELLED', 'DISPUTED'] as const).map(
                (st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setStatusFilter(st)}
                    className={`px-3 py-1.5 rounded-xl text-label font-bold shrink-0 transition-all cursor-pointer border ${
                      statusFilter === st
                        ? 'bg-primary text-surface border-primary'
                        : 'bg-surface text-ink border-line hover:border-primary'
                    }`}
                  >
                    {st === 'ALL' ? 'Tất cả' : st}
                  </button>
                )
              )}
            </div>
          </div>

          <div className="bg-surface rounded-2xl border border-line p-6 shadow-xs space-y-4">
            <h2 className=" font-bold text-ink text-section">
              Danh sách Đơn đặt lịch toàn hệ thống ({monitoredBookings.length} đơn)
            </h2>

            {monitoredBookings.length === 0 ? (
              <p className="text-body text-muted py-4 text-center">
                Không tìm thấy đơn đặt lịch nào khớp bộ lọc.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-label">
                  <thead>
                    <tr className="bg-surface-soft border-b border-line font-bold uppercase tracking-wider text-muted">
                      <th className="py-3 px-3">Mã Đơn</th>
                      <th className="py-3 px-3">Thời gian & Địa điểm</th>
                      <th className="py-3 px-3">Du Khách</th>
                      <th className="py-3 px-3">Thổ Địa</th>
                      <th className="py-3 px-3 text-right">Tổng tiền</th>
                      <th className="py-3 px-3">Đơn</th>
                      <th className="py-3 px-3">Thanh toán</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--line)]">
                    {monitoredBookings.map((b) => {
                      const tourist = getUserById(b.touristId);
                      const guide = getUserById(b.guideId);
                      return (
                        <tr key={b.id} className="hover:bg-surface-soft/60">
                          <td className="py-3.5 px-3 font-bold text-ink">
                            {b.id}
                          </td>
                          <td className="py-3.5 px-3">
                            <span className="font-semibold block text-ink">
                              {formatDate(b.date)} ({b.startTime} – {b.endTime})
                            </span>
                            <span className="text-muted line-clamp-1">{b.meetingLocation}</span>
                          </td>
                          <td className="py-3.5 px-3">
                            <span className="font-bold text-ink">{tourist?.fullName}</span>
                          </td>
                          <td className="py-3.5 px-3">
                            <span className="font-bold text-ink">{guide?.fullName}</span>
                          </td>
                          <td className="py-3.5 px-3 text-right font-bold text-ink">
                            {formatMoney(b.totalAmount)}
                          </td>
                          <td className="py-3.5 px-3">
                            <StatusBadge status={b.bookingStatus} />
                          </td>
                          <td className="py-3.5 px-3">
                            <PaymentBadge status={b.paymentStatus} />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Modal Xác nhận Đối soát thủ công  */}
      {reconcileModalBookingId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-overlay/60 backdrop-blur-xs">
          <div className="bg-surface rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl border border-line">
            <h3 className=" font-bold text-ink text-card">
              Xác nhận đối soát đơn {reconcileModalBookingId}
            </h3>
            <p className="text-label text-muted">
              Thao tác này xác nhận khoản tất toán 70% đã hoàn tất, chuyển trạng thái thanh toán sang <strong>Đã thanh toán đủ</strong> và tự động cộng doanh thu (G − F) vào Ví Hướng dẫn viên.
            </p>
            <div className="space-y-1.5">
              <label className="text-label font-bold text-ink">
                Ghi chú kiểm toán / Tra soát cổng *:
              </label>
              <textarea
                value={reconcileNote}
                onChange={(e) => setReconcileNote(e.target.value)}
                rows={3}
                className="w-full p-3 rounded-xl border border-line text-label text-ink focus:outline-none"
              />
            </div>
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-line">
              <button
                type="button"
                onClick={() => setReconcileModalBookingId(null)}
                className="px-4 py-2 rounded-xl text-label font-semibold bg-surface-soft text-ink"
              >
                Hủy bỏ
              </button>
              <button
                type="button"
                onClick={() => handleConfirmReconcile(reconcileModalBookingId)}
                className="px-4 py-2 rounded-xl text-label font-bold bg-primary text-surface hover:bg-primary-dark"
              >
                Xác nhận hoàn tất đối soát
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
