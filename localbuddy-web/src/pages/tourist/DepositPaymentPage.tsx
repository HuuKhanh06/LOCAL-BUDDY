import { ShieldCheck, Clock, RefreshCw, X, TriangleAlert, CreditCard, Check, Pause } from 'lucide-react';
// pages/tourist/DepositPaymentPage.tsx
// Tích hợp lớp PaymentProvider (Chế độ SANDBOX có thể thay thế bằng VNPay / MoMo thật):
// - Thành công -> CONFIRMED + DEPOSITED, Slot HOLD -> BUSY
// - Lỗi mạng tạm thời / Hủy giữa chừng / Đóng tab giữa lúc thanh toán -> Khôi phục phiên & cho thử lại trong 15 phút
// - Chống thanh toán trùng (Idempotency Key)
// - Từ chối giao dịch / Hết hạn 15 phút -> Hủy đơn & nhả lịch về AVAILABLE

import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useBookingContext } from '../../context/BookingContext';
import { Countdown, ErrorState } from '../../components/common/GuideCard';
import { Button } from '../../components/ui/Button';
import { PaymentSummary } from '../../components/common/PaymentSummary';
import { useToast } from '../../components/ui/Toast';
import { formatMoney } from '../../utils/money';
import { formatDate, formatTimeRange, getSecondsUntil } from '../../utils/time';
import {
  paymentProvider,
  PaymentGatewayId,
  SandboxOutcome,
} from '../../services/paymentProvider';

export const DepositPaymentPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { currentUser, getBookingById, getGuideById, payDeposit, expireDeposit } =
    useBookingContext();
  const { showToast } = useToast();

  const booking = getBookingById(id || '');
  const guideItem = booking ? getGuideById(booking.guideId) : undefined;

  const [gateway, setGateway] = useState<PaymentGatewayId>(() => {
    if (!booking) return 'VNPAY';
    const interrupted = paymentProvider.getInterruptedSession(booking.id, 'DEPOSIT_30');
    return interrupted ? interrupted.gateway : 'VNPAY';
  });
  const [recoveredBanner, setRecoveredBanner] = useState<string>(() => {
    if (!booking) return '';
    const interrupted = paymentProvider.getInterruptedSession(booking.id, 'DEPOSIT_30');
    return interrupted
      ? `Phát hiện phiên thanh toán qua ${interrupted.gateway} trước đó bị gián đoạn (đóng tab hoặc hủy giữa chừng). Chưa có khoản tiền nào bị trừ — khung giờ của bạn vẫn đang được bảo lưu để hoàn tất đặt cọc 30%.`
      : '';
  });
  const [tempRetryError, setTempRetryError] = useState<string>('');
  const [isProcessing, setIsProcessing] = useState(false);

  // Khởi tạo phiên và bắt sự kiện đóng tab
  useEffect(() => {
    if (!booking || booking.bookingStatus !== 'WAITING_PAYMENT') return;

    paymentProvider.startCheckoutSession({
      bookingId: booking.id,
      phase: 'DEPOSIT_30',
      amount: booking.depositAmount,
      gateway,
    });

    const handleBeforeUnload = () => {
      paymentProvider.markSessionInterrupted(booking.id, 'DEPOSIT_30');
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
          message="Không tìm thấy đơn đặt lịch cần thanh toán cọc."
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
          message="Bạn không có quyền thực hiện thanh toán cọc cho đơn đặt lịch của người khác."
          onRetry={() => navigate('/don-cua-toi')}
        />
      </div>
    );
  }

  // Ngách thanh toán trùng: Đơn đã đặt cọc 30% rồi nhưng người dùng mở lại link thanh toán
  const isAlreadyDeposited =
    booking.paymentStatus === 'DEPOSITED' ||
    booking.paymentStatus === 'PAID' ||
    booking.bookingStatus === 'CONFIRMED' ||
    booking.bookingStatus === 'COMPLETED';

  const secondsLeft = getSecondsUntil(booking.holdExpiresAt, 840);

  const handleExpire = async () => {
    await paymentProvider.processPayment({
      bookingId: booking.id,
      phase: 'DEPOSIT_30',
      amount: booking.depositAmount,
      gateway,
      sandboxOutcome: 'EXPIRED',
    });
    expireDeposit(booking.id);
    showToast(
      `Đã hết thời hạn 15 phút giữ chỗ ! Đơn ${booking.id} đã tự động hủy và nhả lịch về AVAILABLE.`,
      'error'
    );
  };

  const handleSandboxCheckout = async (outcome: SandboxOutcome) => {
    if (isProcessing) return;
    setIsProcessing(true);
    setTempRetryError('');

    try {
      const gwResult = await paymentProvider.processPayment({
        bookingId: booking.id,
        phase: 'DEPOSIT_30',
        amount: booking.depositAmount,
        gateway,
        sandboxOutcome: outcome,
      });

      if (gwResult.status === 'DUPLICATE_BLOCKED') {
        setTempRetryError(gwResult.messageVi);
        showToast(gwResult.messageVi, 'warning');
        return;
      }

      if (outcome === 'EXPIRED') {
        expireDeposit(booking.id);
        showToast(gwResult.messageVi, 'error');
        return;
      }

      if (outcome === 'CANCELLED_MIDWAY') {
        setRecoveredBanner(gwResult.messageVi);
        showToast(gwResult.messageVi, 'info');
        return;
      }

      const isSuccess = gwResult.ok;
      const cancelImmediately = outcome === 'REJECTED_RELEASE_SLOT';

      const res = payDeposit(booking.id, isSuccess, gateway, cancelImmediately);

      if (res.ok) {
        showToast(`${res.message} (${gwResult.transactionRef})`, 'success');
        navigate(`/don/${booking.id}`);
      } else if (cancelImmediately) {
        showToast(res.message, 'error');
        navigate(`/don/${booking.id}`);
      } else {
        setTempRetryError(gwResult.messageVi || res.message);
        showToast(gwResult.messageVi || res.message, 'warning');
      }
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto py-4 space-y-6">
      <div className="warm-panel bg-surface text-surface rounded-[16px] p-6 flex items-center justify-between flex-wrap gap-4">
        <div>
          <span className="text-label font-bold uppercase tracking-wider text-primary-dark">
            Khóa lịch nguyên tử HOLD 15 phút  • {paymentProvider.mode}
          </span>
          <h1 className=" font-extrabold text-surface mt-1 text-page">
            Thanh toán đặt cọc 30% • Đơn {booking.id}
          </h1>
        </div>

        {booking.bookingStatus === 'WAITING_PAYMENT' && (
          <div className="flex flex-col items-end gap-1.5">
            <Countdown
              seconds={secondsLeft}
              onExpire={handleExpire}
              label="Thời gian giữ chỗ"
            />
            <button
              type="button"
              onClick={handleExpire}
              className="text-label text-muted hover:text-primary-dark underline cursor-pointer"
            >
               Mô phỏng hết 15 phút giữ chỗ ngay
            </button>
          </div>
        )}
      </div>

      {isAlreadyDeposited ? (
        <div className="bg-success-bg border border-success-line rounded-[16px] p-8 text-center space-y-4">
          <span className="text-4xl block"><ShieldCheck size={20} aria-hidden="true" className="inline-block align-middle shrink-0" /></span>
          <h2 className=" font-extrabold text-success text-section">
            Đơn {booking.id} đã được đặt cọc 30% thành công
          </h2>
          <p className="text-body text-ink max-w-md mx-auto">
            Hệ thống chống thanh toán trùng lặp (Idempotency Protection) đã khóa giao dịch đặt cọc của đơn này để đảm bảo bạn không bao giờ bị trừ tiền 2 lần.
          </p>
          <div className="flex justify-center gap-3 pt-2">
            <Button variant="primary" onClick={() => navigate(`/don/${booking.id}`)}>
              Xem chi tiết đơn đã xác nhận
            </Button>
          </div>
        </div>
      ) : booking.bookingStatus === 'CANCELLED' ? (
        <div className="bg-danger-bg border border-danger-line rounded-[16px] p-8 text-center space-y-4">
          <span className="text-4xl block"><Clock size={20} aria-hidden="true" className="inline-block align-middle shrink-0" /></span>
          <h2 className=" font-extrabold text-danger text-section">
            Đơn đặt lịch {booking.id} đã bị hủy
          </h2>
          <p className="text-body text-ink max-w-md mx-auto">
            {booking.cancelReason ||
              'Đã quá hạn 15 phút giữ chỗ hoặc giao dịch bị từ chối. Khung giờ của Hướng dẫn viên đã được giải phóng về trạng thái Đang trống .'}
          </p>
          <div className="flex justify-center gap-3 pt-2">
            <Button variant="secondary" onClick={() => navigate(`/don/${booking.id}`)}>
              Xem chi tiết đơn
            </Button>
            <Button variant="primary" onClick={() => navigate(`/guides/${booking.guideId}`)}>
              Đặt lại khung giờ khác
            </Button>
          </div>
        </div>
      ) : (
        <div className="bg-surface border border-line rounded-[16px] p-6 sm:p-8 shadow-xs space-y-6">
          {recoveredBanner && (
            <div className="p-4 rounded-[12px] bg-surface-soft border border-primary text-caption text-ink flex items-start justify-between gap-3">
              <div>
                <strong className="block text-ink mb-0.5">
                  <RefreshCw size={20} aria-hidden="true" className="inline-block align-middle shrink-0" /> Khôi phục phiên thanh toán an toàn
                </strong>
                <span>{recoveredBanner}</span>
              </div>
              <button
                type="button"
                aria-label="Đóng thông báo khôi phục phiên"
                onClick={() => setRecoveredBanner('')}
                className="text-muted hover:text-ink font-bold cursor-pointer"
              >
                <X size={20} aria-hidden="true" className="inline-block align-middle shrink-0" />
              </button>
            </div>
          )}

          {/* Thông tin tóm tắt chuyến đi */}
          <div className="bg-surface-soft border border-line rounded-[12px] p-4 grid grid-cols-1 sm:grid-cols-2 gap-3 text-caption">
            <div>
              <span className="text-muted block text-label">Hướng dẫn viên bản địa:</span>
              <strong className="text-ink">
                {guideItem?.user.fullName || 'Dương Đăng Huân'}
              </strong>
            </div>
            <div>
              <span className="text-muted block text-label">Ngày & Khung giờ giữ chỗ:</span>
              <strong className="text-ink">
                {formatDate(booking.date)} ({formatTimeRange(booking.startTime, booking.endTime)})
              </strong>
            </div>
            <div className="sm:col-span-2">
              <span className="text-muted block text-label">Địa điểm đón tại Đà Nẵng:</span>
              <strong className="text-ink">{booking.meetingLocation}</strong>
            </div>
          </div>

          <PaymentSummary
            hourlyRate={booking.hourlyRateSnapshot}
            hours={booking.hours}
            total={booking.totalAmount}
            deposit={booking.depositAmount}
            remaining={booking.remainingAmount}
            mode="tourist"
          />

          {/* Chọn cổng thanh toán */}
          <div className="space-y-3">
            <label className="text-caption font-bold text-ink block">
              Chọn cổng thanh toán trực tuyến:
            </label>
            <div className="grid grid-cols-3 gap-3">
              {(
                [
                  { id: 'VNPAY', label: 'VNPay QR', sub: 'Ngân hàng nội địa' },
                  { id: 'MOMO', label: 'Ví MoMo', sub: 'Siêu ứng dụng' },
                  { id: 'BANK_CARD', label: 'Thẻ ATM / Visa', sub: 'Napas 247' },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setGateway(item.id)}
                  className={`p-3.5 rounded-[12px] border text-left transition-all cursor-pointer ${
                    gateway === item.id
                      ? 'bg-primary text-surface border-ink font-bold shadow-xs'
                      : 'bg-surface text-ink border-line hover:border-primary'
                  }`}
                >
                  <span className="block text-caption font-extrabold">{item.label}</span>
                  <span className="block text-label opacity-80">{item.sub}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Số tiền cọc 30% cần thanh toán */}
          <div className="p-5 rounded-[14px] bg-bg border border-line flex items-center justify-between">
            <div>
              <span className="text-label font-bold uppercase tracking-wider text-ink block">
                Số tiền đặt cọc 30% cần thanh toán ngay
              </span>
              <span className="text-label text-muted">
                Cổng đã chọn: <strong>{gateway}</strong> • Giữ lịch nguyên tử 15 phút
              </span>
            </div>
            <span className="text-page font-extrabold text-ink tabular-nums">
              {formatMoney(booking.depositAmount)}
            </span>
          </div>

          {tempRetryError && (
            <div className="p-4 bg-warning-bg border border-warning-line rounded-[12px] text-caption text-warning font-semibold">
              <TriangleAlert size={20} aria-hidden="true" className="inline-block align-middle shrink-0" /> {tempRetryError}
            </div>
          )}

          {/* Cổng thanh toán chế độ SANDBOX (PaymentProvider) */}
          <div className="border-2 border-dashed border-line rounded-[14px] p-5 bg-surface-soft space-y-3">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <span className="text-caption font-extrabold text-ink">
                <CreditCard size={20} aria-hidden="true" className="inline-block align-middle shrink-0" /> Cổng thanh toán {paymentProvider.mode} ({gateway})
              </span>
              <span className="text-label warm-panel bg-surface text-primary-dark px-2.5 py-0.5 rounded-full font-bold">
                Chống thu trùng • Hỗ trợ khôi phục đóng tab
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <Button
                type="button"
                variant="primary"
                disabled={isProcessing}
                onClick={() => handleSandboxCheckout('SUCCESS')}
                className="w-full sm:col-span-2"
              >
                <Check size={20} aria-hidden="true" className="inline-block align-middle shrink-0" /> Xác nhận thanh toán cọc {formatMoney(booking.depositAmount)} ({gateway})
              </Button>

              <Button
                type="button"
                variant="secondary"
                disabled={isProcessing}
                onClick={() => handleSandboxCheckout('FAILED_RETRYABLE')}
                className="w-full"
              >
                <RefreshCw size={20} aria-hidden="true" className="inline-block align-middle shrink-0" /> Giả lập Lỗi mạng (Thử lại trong 15p)
              </Button>

              <Button
                type="button"
                variant="secondary"
                disabled={isProcessing}
                onClick={() => handleSandboxCheckout('CANCELLED_MIDWAY')}
                className="w-full"
              >
                <Pause size={20} aria-hidden="true" className="inline-block align-middle shrink-0" /> Giả lập Hủy giữa chừng / Đóng tab
              </Button>

              <Button
                type="button"
                variant="danger"
                disabled={isProcessing}
                onClick={() => handleSandboxCheckout('REJECTED_RELEASE_SLOT')}
                className="w-full sm:col-span-2"
              >
                <X size={20} aria-hidden="true" className="inline-block align-middle shrink-0" /> Giả lập Ngân hàng từ chối GD (Hủy đơn & Giải phóng lịch)
              </Button>
            </div>
          </div>

          <div className="flex justify-between items-center pt-2">
            <Button variant="ghost" onClick={() => navigate(`/don/${booking.id}`)}>
              Quay lại chi tiết đơn
            </Button>
          </div>
        </div>
      )}
    </div>
  );
};
