import { Wallet, Hourglass, Banknote, Calendar, Clock, Users, MapPin, FileText, MessageCircle, TriangleAlert, X, Check, Star } from 'lucide-react';
// pages/guide/MyBookingsAndShiftsPage.tsx
// Quản lý toàn bộ Đơn & Ca dẫn khách của Hướng dẫn viên:
// - Bấm "Yêu cầu xác nhận hoàn thành"  -> mở cửa sổ 24 giờ cho khách xác nhận  hoặc khiếu nại
// - Trong cửa sổ 24 giờ, HDV cũng có quyền gửi khiếu nại nếu khách vi phạm
// - Bấm "Xác nhận đã thu đủ 70% tiền mặt"  khi đơn ở COMPLETED + WAITING_RECONCILE -> cộng  vào ví
// - Bấm "Hủy nhận dẫn khách"  -> hoàn 100% cọc cho khách và cộng +1 vào soLanViPham của HDV

import React, { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useBookingContext } from '../../context/BookingContext';
import { StatusBadge, PaymentBadge } from '../../components/common/StatusBadge';
import { PaymentSummary } from '../../components/common/PaymentSummary';
import { Tabs } from '../../components/ui/Tabs';
import { Button } from '../../components/ui/Button';
import { Modal } from '../../components/ui/Modal';
import { Textarea } from '../../components/ui/Input';
import { EmptyState, Countdown } from '../../components/common/GuideCard';
import { useToast } from '../../components/ui/Toast';
import {
  formatDate,
  formatTimeRange,
  getSecondsUntil,
} from '../../utils/time';
import { formatMoney } from '../../utils/money';

export const MyBookingsAndShiftsPage: React.FC = () => {
  const navigate = useNavigate();
  const {
    bookings,
    currentUser,
    getUserById,
    getReviewByBookingId,
    requestCompletion,
    autoConfirmCompletionTimeout,
    confirmCashPayment,
    guideCancelBooking,
    submitDispute,
    replyToReview,
  } = useBookingContext();
  const { showToast } = useToast();

  const [activeTab, setActiveTab] = useState<string>('all');
  const [cancelBookingId, setCancelBookingId] = useState<string | null>(null);
  const [cancelReason, setCancelReason] = useState<string>(
    'Hướng dẫn viên gặp sự cố sức khỏe đột xuất không thể dẫn đoàn.'
  );

  // Modal khiếu nại / No-show từ phía HDV
  const [disputeBookingId, setDisputeBookingId] = useState<string | null>(null);
  const [disputeReason, setDisputeReason] = useState<string>(
    'Du khách tự ý hủy ngang giữa chừng và có hành vi không đúng mực trong chuyến đi.'
  );

  // Modal Đánh giá hai chiều từ HDV -> Du khách
  const [replyBookingId, setReplyBookingId] = useState<string | null>(null);
  const [touristStars, setTouristStars] = useState<number>(5);
  const [replyComment, setReplyComment] = useState<string>(
    'Cảm ơn bạn đã đồng hành tại Đà Nẵng! Du khách rất thân thiện, đúng giờ và tôn trọng văn hóa bản địa.'
  );

  const activeGuideId =
    currentUser?.role === 'guide' ? currentUser.id : 'u-guide-1';

  const guideBookings = bookings.filter((b) => b.guideId === activeGuideId);

  const tabs = [
    { id: 'all', label: 'Tất cả đơn & ca', badge: guideBookings.length },
    {
      id: 'CONFIRMED',
      label: 'Đã xác nhận / Đang đi',
      badge:
        guideBookings.filter((b) => b.bookingStatus === 'CONFIRMED').length ||
        undefined,
    },
    {
      id: 'WAITING_RECONCILE',
      label: 'Chờ xác nhận tiền mặt 70%',
      badge:
        guideBookings.filter((b) => b.paymentStatus === 'WAITING_RECONCILE')
          .length || undefined,
    },
    {
      id: 'COMPLETED',
      label: 'Đã hoàn thành',
      badge:
        guideBookings.filter((b) => b.bookingStatus === 'COMPLETED').length ||
        undefined,
    },
    {
      id: 'PENDING_WAITING',
      label: 'Chờ duyệt / Chờ cọc',
      badge:
        guideBookings.filter(
          (b) =>
            b.bookingStatus === 'PENDING' ||
            b.bookingStatus === 'WAITING_PAYMENT'
        ).length || undefined,
    },
    {
      id: 'CANCELLED_DISPUTED',
      label: 'Đã hủy / Tranh chấp',
      badge:
        guideBookings.filter(
          (b) =>
            b.bookingStatus === 'CANCELLED' || b.bookingStatus === 'DISPUTED'
        ).length || undefined,
    },
  ];

  const filtered = useMemo(() => {
    if (activeTab === 'all') return guideBookings;
    if (activeTab === 'WAITING_RECONCILE') {
      return guideBookings.filter((b) => b.paymentStatus === 'WAITING_RECONCILE');
    }
    if (activeTab === 'PENDING_WAITING') {
      return guideBookings.filter(
        (b) =>
          b.bookingStatus === 'PENDING' || b.bookingStatus === 'WAITING_PAYMENT'
      );
    }
    if (activeTab === 'CANCELLED_DISPUTED') {
      return guideBookings.filter(
        (b) =>
          b.bookingStatus === 'CANCELLED' || b.bookingStatus === 'DISPUTED'
      );
    }
    return guideBookings.filter((b) => b.bookingStatus === activeTab);
  }, [guideBookings, activeTab]);

  const handleRequestComplete = (bookingId: string) => {
    const res = requestCompletion(bookingId);
    showToast(res.message, 'success');
  };

  const handleConfirmCash = (bookingId: string) => {
    const res = confirmCashPayment(bookingId);
    showToast(res.message, 'success');
  };

  const handleConfirmGuideCancel = () => {
    if (!cancelBookingId) return;
    if (!cancelReason.trim()) {
      showToast('Vui lòng nhập lý do hủy đơn.', 'error');
      return;
    }
    const res = guideCancelBooking(cancelBookingId, cancelReason);
    showToast(res.message, 'error');
    setCancelBookingId(null);
  };

  const handleConfirmGuideDispute = () => {
    if (!disputeBookingId) return;
    const res = submitDispute(
      disputeBookingId,
      'Khiếu nại / No-show từ phía Hướng dẫn viên',
      disputeReason
    );
    showToast(res.message, 'warning');
    setDisputeBookingId(null);
  };

  const handleConfirmReplyReview = () => {
    if (!replyBookingId) return;
    const res = replyToReview(replyBookingId, touristStars, replyComment);
    if (res.ok) {
      showToast(res.message, 'success');
      setReplyBookingId(null);
    } else {
      showToast(res.message, 'error');
    }
  };

  return (
    <div className="space-y-6 py-2">
      <div className="warm-panel bg-surface text-surface rounded-[16px] p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <span className="text-label font-bold uppercase tracking-wider text-primary-dark">
            Quản lý ca dẫn khách & Đối soát
          </span>
          <h1 className="  font-extrabold text-surface mt-1 text-page">
            Đơn & Ca dẫn khách của tôi
          </h1>
          <p className="text-body text-muted mt-1">
            Gửi yêu cầu xác nhận hoàn thành tour , xác nhận thu 70% tiền mặt  và đối soát doanh thu
          </p>
        </div>

        <Button variant="primary" size="sm" onClick={() => navigate('/guide/vi')}>
          <Wallet size={20} aria-hidden="true" className="inline-block align-middle shrink-0" /> Xem Ví & Lịch sử đối soát
        </Button>
      </div>

      <Tabs tabs={tabs} activeTab={activeTab} onChange={setActiveTab} />

      {filtered.length === 0 ? (
        <EmptyState
          title="Chưa có đơn đặt lịch nào trong phân mục này"
          description="Bạn có thể chuyển sang tab khác hoặc kiểm tra mục Yêu cầu đặt lịch đến."
          actionText="Xem tất cả đơn của tôi"
          onAction={() => setActiveTab('all')}
        />
      ) : (
        <div className="space-y-6">
          {filtered.map((b) => {
            const tourist = getUserById(b.touristId);
            const platformFee = Math.round(b.totalAmount * b.feeRate);
            const guideReceives = b.totalAmount - platformFee;
            const cashReconcileDelta = b.depositAmount - platformFee;

            return (
              <div
                key={b.id}
                className="bg-surface border border-line rounded-[16px] p-6 sm:p-8 shadow-sm space-y-5"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-line pb-4">
                  <div className="flex items-center gap-3.5">
                    {tourist?.avatarUrl && (
                      <img
                        src={tourist.avatarUrl}
                        alt={tourist.fullName}
                        className="w-12 h-12 rounded-full object-cover border-2 border-primary"
                      />
                    )}
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="px-2.5 py-0.5 rounded warm-panel bg-surface text-ink text-label font-extrabold">
                          {b.id}
                        </span>
                        <StatusBadge status={b.bookingStatus} />
                        <PaymentBadge status={b.paymentStatus} />
                      </div>
                      <h3 className=" font-extrabold text-ink mt-1 text-card">
                        Du khách: {tourist?.fullName || 'Dương Đăng Huân'} ({tourist?.phone || '0905123456'})
                      </h3>
                    </div>
                  </div>

                  <div className="sm:text-right">
                    <span className="text-label text-muted block">
                      Thu nhập thực nhận của bạn:
                    </span>
                    <span className="text-card font-extrabold text-success tabular-nums">
                      {formatMoney(guideReceives)}
                    </span>
                  </div>
                </div>

                {/* Banner trạng thái cửa sổ 24h chờ khách xác nhận hoàn thành  */}
                {b.bookingStatus === 'CONFIRMED' && b.guideRequestedCompletion && (
                  <div className="p-4 rounded-[12px] bg-surface-soft border border-primary flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="text-caption text-ink">
                      <strong className="block text-caption text-ink">
                        <Hourglass size={20} aria-hidden="true" className="inline-block align-middle shrink-0" /> Đã gửi yêu cầu xác nhận hoàn thành  — Đang chờ khách xác nhận trong 24 giờ
                      </strong>
                      <span>
                        Nếu sau 24 giờ khách không phản hồi và không có khiếu nại, hệ thống sẽ tự động chuyển đơn sang Đã hoàn thành .
                      </span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <Countdown
                        seconds={getSecondsUntil(b.completionAutoConfirmAt, 79200)}
                        onExpire={() => autoConfirmCompletionTimeout(b.id)}
                        label="Cửa sổ 24h"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          autoConfirmCompletionTimeout(b.id);
                          showToast(
                            `Đã giả lập hết 24h -> Đơn ${b.id} tự động chuyển sang COMPLETED + WAITING_FINAL!`,
                            'success'
                          );
                        }}
                        className="px-2.5 py-1.5 rounded-[8px] warm-panel bg-surface text-primary-dark text-label font-bold cursor-pointer"
                      >
                         Tua hết 24h
                      </button>
                    </div>
                  </div>
                )}

                {/* Banner đối soát tiền mặt 70% */}
                {b.bookingStatus === 'COMPLETED' &&
                  b.paymentStatus === 'WAITING_RECONCILE' && (
                    <div className="p-4 rounded-[12px] bg-warning-bg border-2 border-warning-line space-y-2 text-caption text-warning">
                      <strong className="text-caption block">
                        <Banknote size={20} aria-hidden="true" className="inline-block align-middle shrink-0" /> Khách đã chọn trả Tiền mặt 70% ({formatMoney(b.remainingAmount)}) trực tiếp cho bạn
                      </strong>
                      <p className="text-ink">
                        Sau khi nhận đủ <strong>{formatMoney(b.remainingAmount)}</strong> tiền mặt từ khách, hãy bấm nút <strong>“Xác nhận đã thu đủ 70% tiền mặt”</strong> bên dưới. Hệ thống sẽ khấu trừ phí sàn ({formatMoney(platformFee)}) vào khoản cọc 30% ({formatMoney(b.depositAmount)}) đang giữ và cộng thêm phần dư <strong>+{formatMoney(cashReconcileDelta)}</strong> vào ví khả dụng của bạn .
                      </p>
                    </div>
                  )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 bg-surface-soft p-4 rounded-[12px] border border-line text-caption">
                  <div className="space-y-1.5">
                    <div>
                      <span className="text-muted"><Calendar size={20} aria-hidden="true" className="inline-block align-middle shrink-0" /> Ngày dẫn khách: </span>
                      <strong className="text-ink">{formatDate(b.date)}</strong>
                    </div>
                    <div>
                      <span className="text-muted"><Clock size={20} aria-hidden="true" className="inline-block align-middle shrink-0" /> Khung giờ: </span>
                      <strong className="text-ink">
                        {formatTimeRange(b.startTime, b.endTime)} ({b.hours} giờ)
                      </strong>
                    </div>
                    <div>
                      <span className="text-muted"><Users size={20} aria-hidden="true" className="inline-block align-middle shrink-0" /> Số lượng khách: </span>
                      <strong className="text-ink">{b.guestCount} khách</strong>
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <div>
                      <span className="text-muted"><MapPin size={20} aria-hidden="true" className="inline-block align-middle shrink-0" /> Điểm đón tại Đà Nẵng: </span>
                      <strong className="text-ink">{b.meetingLocation}</strong>
                    </div>
                    <div>
                      <span className="text-muted"><FileText size={20} aria-hidden="true" className="inline-block align-middle shrink-0" /> Ghi chú lịch trình: </span>
                      <p className="text-ink italic mt-0.5">“{b.specialRequests}”</p>
                    </div>
                  </div>
                </div>

                <PaymentSummary
                  hourlyRate={b.hourlyRateSnapshot}
                  hours={b.hours}
                  total={b.totalAmount}
                  deposit={b.depositAmount}
                  remaining={b.remainingAmount}
                  feeRate={b.feeRate}
                  platformFee={platformFee}
                  guideReceives={guideReceives}
                  paymentMethod={b.paymentMethod}
                  mode="guide"
                />

                {/* Thanh hành động của HDV */}
                <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-line">
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() =>
                      navigate(`/guide/tin-nhan?partner=${b.touristId}&bookingId=${b.id}`)
                    }
                  >
                    <MessageCircle size={20} aria-hidden="true" className="inline-block align-middle shrink-0" /> Nhắn tin với khách
                  </Button>

                  <div className="flex flex-wrap items-center gap-3">
                    {b.bookingStatus === 'PENDING' && (
                      <Button
                        variant="primary"
                        size="sm"
                        onClick={() => navigate('/guide/don-den')}
                      >
                        Đi tới duyệt yêu cầu
                      </Button>
                    )}

                    {b.bookingStatus === 'CONFIRMED' && !b.guideRequestedCompletion && (
                      <>
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => {
                            setDisputeReason(
                              'Du khách vắng mặt tại điểm hẹn quá 30 phút không liên lạc được (No-show).'
                            );
                            setDisputeBookingId(b.id);
                          }}
                        >
                          <TriangleAlert size={20} aria-hidden="true" className="inline-block align-middle shrink-0" /> Báo khách vắng mặt (No-show)
                        </Button>
                        <Button
                          variant="danger"
                          size="sm"
                          onClick={() => setCancelBookingId(b.id)}
                        >
                          <X size={20} aria-hidden="true" className="inline-block align-middle shrink-0" /> Hủy nhận dẫn khách
                        </Button>
                        <Button
                          variant="primary"
                          onClick={() => handleRequestComplete(b.id)}
                        >
                          <Check size={20} aria-hidden="true" className="inline-block align-middle shrink-0" /> Yêu cầu xác nhận hoàn thành tour
                        </Button>
                      </>
                    )}

                    {b.bookingStatus === 'CONFIRMED' && b.guideRequestedCompletion && (
                      <Button
                        variant="danger"
                        size="sm"
                        onClick={() => setDisputeBookingId(b.id)}
                      >
                        <TriangleAlert size={20} aria-hidden="true" className="inline-block align-middle shrink-0" /> Gửi khiếu nại sự cố
                      </Button>
                    )}

                    {b.bookingStatus === 'COMPLETED' &&
                      b.paymentStatus === 'WAITING_RECONCILE' && (
                        <Button
                          variant="primary"
                          size="lg"
                          onClick={() => handleConfirmCash(b.id)}
                        >
                          <Banknote size={20} aria-hidden="true" className="inline-block align-middle shrink-0" /> Xác nhận đã thu đủ {formatMoney(b.remainingAmount)} tiền mặt
                        </Button>
                      )}

                    {b.bookingStatus === 'COMPLETED' && b.paymentStatus === 'PAID' && (
                      <>
                        {(() => {
                          const rev = getReviewByBookingId(b.id);
                          if (rev && !rev.guideReply) {
                            return (
                              <Button
                                variant="secondary"
                                size="sm"
                                onClick={() => setReplyBookingId(b.id)}
                              >
                                <Star size={20} aria-hidden="true" className="inline-block align-middle shrink-0 text-accent-label" fill="currentColor" /> Đánh giá hai chiều & Phản hồi khách
                              </Button>
                            );
                          }
                          if (rev?.guideReply) {
                            return (
                              <span className="px-3 py-1 rounded-full bg-surface-soft text-ink border border-primary text-label font-bold">
                                <Star size={20} aria-hidden="true" className="inline-block align-middle shrink-0 text-accent-label" fill="currentColor" /> Đã đánh giá hai chiều ({rev.touristRating}<Star size={20} aria-hidden="true" className="inline-block align-middle shrink-0 text-accent-label" fill="currentColor" />)
                              </span>
                            );
                          }
                          return null;
                        })()}
                        <span className="px-3.5 py-1.5 rounded-full bg-success-bg text-success border border-success-line text-caption font-extrabold">
                          <Check size={20} aria-hidden="true" className="inline-block align-middle shrink-0" /><Check size={20} aria-hidden="true" className="inline-block align-middle shrink-0" /> Đã hoàn thành & Quyết toán vào Ví
                        </span>
                      </>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal HDV hủy đơn đã CONFIRMED  */}
      <Modal
        isOpen={Boolean(cancelBookingId)}
        onClose={() => setCancelBookingId(null)}
        title={`Cảnh báo Hủy đơn đã xác nhận ${cancelBookingId} `}
        footer={
          <>
            <Button variant="ghost" onClick={() => setCancelBookingId(null)}>
              Giữ lại lịch dẫn khách
            </Button>
            <Button variant="danger" onClick={handleConfirmGuideCancel}>
              Xác nhận hủy & Chấp nhận +1 vi phạm
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="p-4 bg-danger-bg border border-danger-line rounded-[12px] text-caption text-danger space-y-1.5">
            <strong className="block text-caption">
              <TriangleAlert size={20} aria-hidden="true" className="inline-block align-middle shrink-0" /> Quy tắc chế tài khi HDV hủy đơn đã xác nhận :
            </strong>
            <ul className="list-disc pl-5 space-y-1">
              <li>
                Du khách được <strong>hoàn trả 100% tiền đặt cọc (30%)</strong> ngay lập tức.
              </li>
              <li>
                Hướng dẫn viên nhận <strong>0 ₫</strong> và bị hệ thống tự động cộng <strong>+1 lần vi phạm (soLanViPham)</strong>.
              </li>
              <li>
                Lịch sử vi phạm sẽ hiển thị cảnh báo đỏ trên trang Quản lý người dùng của Admin .
              </li>
            </ul>
          </div>

          <Textarea
            label="Lý do hủy đơn bắt buộc (CANCELLATION_RECORD.lyDo NOT NULL) *"
            value={cancelReason}
            onChange={(e) => setCancelReason(e.target.value)}
            rows={3}
          />
        </div>
      </Modal>

      {/* Modal HDV gửi khiếu nại trong cửa sổ 24h  */}
      <Modal
        isOpen={Boolean(disputeBookingId)}
        onClose={() => setDisputeBookingId(null)}
        title={`Gửi khiếu nại từ phía HDV cho đơn ${disputeBookingId} `}
        footer={
          <>
            <Button variant="ghost" onClick={() => setDisputeBookingId(null)}>
              Đóng
            </Button>
            <Button variant="danger" onClick={handleConfirmGuideDispute}>
              Gửi khiếu nại tới Admin
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <p className="text-body text-muted">
            Trong cửa sổ 24 giờ sau khi yêu cầu hoàn thành, nếu Du khách vi phạm thỏa thuận, bạn có thể gửi khiếu nại để Admin thẩm định và bảo vệ quyền lợi cho bạn.
          </p>
          <Textarea
            label="Nội dung sự cố / khiếu nại *"
            value={disputeReason}
            onChange={(e) => setDisputeReason(e.target.value)}
            rows={4}
          />
        </div>
      </Modal>

      {/* Modal Đánh giá hai chiều từ HDV -> Du khách */}
      <Modal
        isOpen={Boolean(replyBookingId)}
        onClose={() => setReplyBookingId(null)}
        title={`Đánh giá hai chiều & Phản hồi đơn ${replyBookingId}`}
        footer={
          <>
            <Button variant="ghost" onClick={() => setReplyBookingId(null)}>
              Đóng
            </Button>
            <Button variant="primary" onClick={handleConfirmReplyReview}>
              Gửi đánh giá & Phản hồi
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <div>
            <label className="text-caption font-bold text-ink block mb-2">
              Chấm điểm hợp tác của Du khách (1 – 5 sao):
            </label>
            <div className="flex items-center gap-2">
              {[1, 2, 3, 4, 5].map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setTouristStars(s)}
                  className={`w-10 h-10 rounded-[10px] text-lg font-bold border cursor-pointer ${
                    s <= touristStars
                      ? 'bg-primary text-surface border-ink'
                      : 'bg-surface-soft text-muted border-line'
                  }`}
                >
                  <Star size={20} aria-hidden="true" className="inline-block align-middle shrink-0 text-accent-label" fill="currentColor" />
                </button>
              ))}
              <span className="text-caption font-bold text-ink ml-1">
                {touristStars} / 5 sao
              </span>
            </div>
          </div>

          <Textarea
            label="Lời cảm ơn & Phản hồi công khai trên hồ sơ của bạn *"
            value={replyComment}
            onChange={(e) => setReplyComment(e.target.value)}
            rows={3}
          />
        </div>
      </Modal>
    </div>
  );
};
