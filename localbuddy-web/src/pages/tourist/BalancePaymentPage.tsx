import { CircleCheck, RefreshCw, X, CreditCard, Banknote, TriangleAlert, Check, Pause } from 'lucide-react';
// pages/tourist/BalancePaymentPage.tsx
// Tích hợp lớp PaymentProvider (SANDBOX) hỗ trợ 2 nhánh chuẩn BR-13 + Khôi phục đóng tab + Chống thanh toán trùng:
// 1. ONLINE (VNPay / MoMo / Thẻ): Thành công -> PaymentStatus = PAID, Ví HDV cộng +(G - F).
// 2. CASH (Tiền mặt trực tiếp): PaymentStatus = WAITING_RECONCILE (Chờ HDV bấm xác nhận đã nhận đủ 70% tiền mặt ở UC.21).

import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useBookingContext } from '../../context/BookingContext';
import { Button } from '../../components/ui/Button';
import { PaymentSummary } from '../../components/common/PaymentSummary';
import { ErrorState } from '../../components/common/GuideCard';
import { useToast } from '../../components/ui/Toast';
import { formatMoney } from '../../utils/money';
import { formatDate, formatTimeRange } from '../../utils/time';
import {
  paymentProvider,
  PaymentGatewayId,
  SandboxOutcome,
} from '../../services/paymentProvider';

export const BalancePaymentPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { currentUser, getBookingById, getGuideById, payFinal } = useBookingContext();
  const { showToast } = useToast();

  const booking = getBookingById(id || '');
  const guideItem = booking ? getGuideById(booking.guideId) : undefined;

  const [method, setMethod] = useState<'ONLINE' | 'CASH'>('ONLINE');
  const [gateway, setGateway] = useState<PaymentGatewayId>(() => {
    if (!booking) return 'VNPAY';
    const interrupted = paymentProvider.getInterruptedSession(booking.id, 'BALANCE_70');
    return interrupted ? interrupted.gateway : 'VNPAY';
  });
  const [recoveredBanner, setRecoveredBanner] = useState<string>(() => {
    if (!booking) return '';
    const interrupted = paymentProvider.getInterruptedSession(booking.id, 'BALANCE_70');
    return interrupted
      ? `Phát hiện phiên thanh toán 70% qua ${interrupted.gateway} trước đó bị gián đoạn (đóng tab hoặc hủy giữa chừng). Hệ thống chưa trừ tiền — bạn có thể hoàn tất thanh toán hoặc chọn trả Tiền mặt cho HDV.`
      : '';
  });
  const [onlineError, setOnlineError] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);

  useEffect(() => {
    if (!booking || booking.paymentStatus === 'PAID') return;

    paymentProvider.startCheckoutSession({
      bookingId: booking.id,
      phase: 'BALANCE_70',
      amount: booking.remainingAmount,
      gateway,
    });

    const handleBeforeUnload = () => {
      paymentProvider.markSessionInterrupted(booking.id, 'BALANCE_70');
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload);
    };
  }, [booking, gateway]);

  if (!booking) {
    return (
      <div className="py-10 max-w-xl mx-auto">
        <ErrorState
          message="Không tìm thấy đơn đặt lịch cần tất toán 70%."
          onRetry={() => navigate('/don-cua-toi')}
        />
      </div>
    );
  }

  const isAuthorized =
    !currentUser ||
    currentUser.role === 'admin' ||
    (currentUser.role === 'tourist' && booking.touristId === currentUser.id);

  if (!isAuthorized) {
    return (
      <div className="py-10 max-w-xl mx-auto">
        <ErrorState
          message="Bạn không có quyền thực hiện tất toán cho đơn đặt lịch của người khác."
          onRetry={() => navigate('/don-cua-toi')}
        />
      </div>
    );
  }

  const handleOnlineSandbox = async (outcome: SandboxOutcome) => {
    if (isProcessing) return;
    setIsProcessing(true);
    setOnlineError('');

    try {
      const gwResult = await paymentProvider.processPayment({
        bookingId: booking.id,
        phase: 'BALANCE_70',
        amount: booking.remainingAmount,
        gateway,
        sandboxOutcome: outcome,
      });

      if (gwResult.status === 'DUPLICATE_BLOCKED') {
        setOnlineError(gwResult.messageVi);
        showToast(gwResult.messageVi, 'warning');
        return;
      }

      if (outcome === 'CANCELLED_MIDWAY') {
        setRecoveredBanner(gwResult.messageVi);
        showToast(gwResult.messageVi, 'info');
        return;
      }

      const res = payFinal(booking.id, 'ONLINE', gwResult.ok, gateway);
      if (res.ok) {
        showToast(`${res.message} (${gwResult.transactionRef})`, 'success');
        navigate(`/don/${booking.id}`);
      } else {
        setOnlineError(gwResult.messageVi || res.message);
        showToast(gwResult.messageVi || res.message, 'error');
      }
    } finally {
      setIsProcessing(false);
    }
  };

  const handleCashConfirm = () => {
    paymentProvider.clearCheckoutSession(booking.id, 'BALANCE_70');
    const res = payFinal(booking.id, 'CASH', true, 'CASH_DIRECT');
    if (res.ok) {
      showToast(res.message, 'info');
      navigate(`/don/${booking.id}`);
    }
  };

  return (
    <div className="max-w-2xl mx-auto py-4 space-y-6">
      <div className="warm-panel bg-surface text-surface rounded-[16px] p-6">
        <span className="text-label font-bold uppercase tracking-wider text-primary-dark">
          Quyết toán chuyến đi đã hoàn thành  • {paymentProvider.mode}
        </span>
        <h1 className=" font-extrabold text-surface mt-1 text-page">
          Tất toán 70% còn lại • Đơn {booking.id}
        </h1>
        <p className="text-body text-muted mt-1">
          Hướng dẫn viên: <strong>{guideItem?.user.fullName || 'Dương Đăng Huân'}</strong> • Ngày{' '}
          {formatDate(booking.date)} ({formatTimeRange(booking.startTime, booking.endTime)})
        </p>
      </div>

      {booking.paymentStatus === 'PAID' ? (
        <div className="bg-success-bg border border-success-line rounded-[16px] p-8 text-center space-y-4">
          <span className="text-4xl block"><CircleCheck size={20} aria-hidden="true" className="inline-block align-middle shrink-0" /></span>
          <h2 className=" font-extrabold text-success text-section">
            Đơn {booking.id} đã tất toán đầy đủ 100%
          </h2>
          <p className="text-body text-ink max-w-md mx-auto">
            Hệ thống đã ghi nhận đầy đủ khoản thanh toán 70% cuối cùng và khóa chống thu tiền trùng lặp.
          </p>
          <Button variant="primary" onClick={() => navigate(`/don/${booking.id}`)}>
            Quay về chi tiết đơn & Đánh giá HDV
          </Button>
        </div>
      ) : (
        <div className="bg-surface border border-line rounded-[16px] p-6 sm:p-8 shadow-xs space-y-6">
          {recoveredBanner && (
            <div className="p-4 rounded-[12px] bg-surface-soft border border-primary text-caption text-ink flex items-start justify-between gap-3">
              <div>
                <strong className="block text-ink mb-0.5">
                  <RefreshCw size={20} aria-hidden="true" className="inline-block align-middle shrink-0" /> Khôi phục phiên tất toán an toàn
                </strong>
                <span>{recoveredBanner}</span>
              </div>
              <button
                type="button"
                aria-label="Đóng thông báo khôi phục"
                onClick={() => setRecoveredBanner('')}
                className="text-muted hover:text-ink font-bold cursor-pointer"
              >
                <X size={20} aria-hidden="true" className="inline-block align-middle shrink-0" />
              </button>
            </div>
          )}

          <PaymentSummary
            hourlyRate={booking.hourlyRateSnapshot}
            hours={booking.hours}
            total={booking.totalAmount}
            deposit={booking.depositAmount}
            remaining={booking.remainingAmount}
            mode="tourist"
          />

          <div className="p-5 bg-bg rounded-[14px] border border-line flex items-center justify-between">
            <div>
              <span className="text-label font-bold uppercase tracking-wider text-ink block">
                Khoản tiền 70% còn lại cần tất toán (B = 70% G)
              </span>
              <span className="text-label text-muted">
                Đã trừ khoản đặt cọc 30% ({formatMoney(booking.depositAmount)})
              </span>
            </div>
            <span className="text-page font-extrabold text-ink tabular-nums">
              {formatMoney(booking.remainingAmount)}
            </span>
          </div>

          {/* Chọn phương thức: ONLINE hoặc CASH */}
          <div className="space-y-3">
            <h3 className=" font-bold text-ink text-card">
              Chọn phương thức thanh toán 70% cuối:
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => {
                  setMethod('ONLINE');
                  setOnlineError('');
                }}
                className={`p-4 rounded-[12px] border text-left transition-all cursor-pointer ${
                  method === 'ONLINE'
                    ? 'bg-primary text-surface border-ink font-bold shadow-xs'
                    : 'bg-surface text-ink border-line hover:border-primary'
                }`}
              >
                <span className="text-body-sm font-extrabold block">
                  <CreditCard size={20} aria-hidden="true" className="inline-block align-middle shrink-0" /> Thanh toán Online qua Cổng
                </span>
                <span className="text-label opacity-85">
                  Đơn chuyển sang Đã thanh toán đủ  ngay lập tức
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setMethod('CASH');
                  setOnlineError('');
                }}
                className={`p-4 rounded-[12px] border text-left transition-all cursor-pointer ${
                  method === 'CASH'
                    ? 'bg-primary text-surface border-ink font-bold shadow-xs'
                    : 'bg-surface text-ink border-line hover:border-primary'
                }`}
              >
                <span className="text-body-sm font-extrabold block">
                  <Banknote size={20} aria-hidden="true" className="inline-block align-middle shrink-0" /> Trả Tiền mặt trực tiếp cho HDV
                </span>
                <span className="text-label opacity-85">
                  HDV sẽ bấm xác nhận đã nhận đủ 70% tiền mặt trên ứng dụng
                </span>
              </button>
            </div>
          </div>

          {method === 'ONLINE' ? (
            <div className="border-2 border-dashed border-line rounded-[14px] p-5 bg-surface-soft space-y-4">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <span className="text-caption font-bold text-ink">
                  Chọn cổng thanh toán Online ({paymentProvider.mode}):
                </span>
                <div className="flex gap-2">
                  {(['VNPAY', 'MOMO', 'BANK_CARD'] as const).map((gw) => (
                    <button
                      key={gw}
                      type="button"
                      onClick={() => setGateway(gw)}
                      className={`px-3 py-1 rounded-full text-label font-bold border cursor-pointer ${
                        gateway === gw
                          ? 'warm-panel bg-surface text-primary-dark border-ink'
                          : 'bg-surface text-ink border-line'
                      }`}
                    >
                      {gw}
                    </button>
                  ))}
                </div>
              </div>

              {onlineError && (
                <div className="p-3.5 bg-danger-bg border border-danger-line text-danger rounded-[12px] text-caption font-semibold">
                  <TriangleAlert size={20} aria-hidden="true" className="inline-block align-middle shrink-0" /> {onlineError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <Button
                  type="button"
                  variant="primary"
                  disabled={isProcessing}
                  onClick={() => handleOnlineSandbox('SUCCESS')}
                  className="w-full"
                >
                  <Check size={20} aria-hidden="true" className="inline-block align-middle shrink-0" /> Tất toán {formatMoney(booking.remainingAmount)}
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  disabled={isProcessing}
                  onClick={() => handleOnlineSandbox('CANCELLED_MIDWAY')}
                  className="w-full"
                >
                  <Pause size={20} aria-hidden="true" className="inline-block align-middle shrink-0" /> Hủy giữa chừng
                </Button>
                <Button
                  type="button"
                  variant="danger"
                  disabled={isProcessing}
                  onClick={() => handleOnlineSandbox('FAILED_RETRYABLE')}
                  className="w-full"
                >
                  <X size={20} aria-hidden="true" className="inline-block align-middle shrink-0" /> Giả lập Lỗi cổng
                </Button>
              </div>
            </div>
          ) : (
            <div className="border border-warning-line rounded-[14px] p-5 bg-warning-bg/50 space-y-4">
              <h4 className="text-body-sm font-bold text-warning">
                <Banknote size={20} aria-hidden="true" className="inline-block align-middle shrink-0" /> Hướng dẫn thanh toán Tiền mặt trực tiếp:
              </h4>
              <p className="text-body text-ink leading-relaxed">
                Bạn sẽ trao trực tiếp số tiền <strong>{formatMoney(booking.remainingAmount)}</strong> cho Hướng dẫn viên{' '}
                <strong>{guideItem?.user.fullName}</strong>. Sau khi bạn bấm nút xác nhận bên dưới, trạng thái thanh toán sẽ chuyển sang{' '}
                <strong>Chờ HDV xác nhận tiền mặt </strong> cho đến khi HDV bấm xác nhận đã nhận đủ tiền.
              </p>
              <Button
                type="button"
                variant="primary"
                size="lg"
                onClick={handleCashConfirm}
                className="w-full"
              >
                Xác nhận trả Tiền mặt {formatMoney(booking.remainingAmount)} cho HDV
              </Button>
            </div>
          )}

          <div className="pt-2">
            <Button variant="ghost" onClick={() => navigate(`/don/${booking.id}`)}>
              Quay lại chi tiết đơn
            </Button>
          </div>
        </div>
      )}
    </div>
  );
};
