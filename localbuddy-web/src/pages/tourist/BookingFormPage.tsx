import { Calendar, Clock, MapPin, TriangleAlert } from 'lucide-react';
// pages/tourist/BookingFormPage.tsx
// Thiết kế theo Mục [9] THAM KHẢO UI:
// Gửi yêu cầu: chọn ngày lưới giờ rảnh số giờ địa điểm hẹn số khách ghi chú tóm tắt tiền
// "Gửi yêu cầu đặt lịch (chưa tính phí cho đến khi HDV chấp nhận)"
// Tuân thủ:
// - Bắt buộc nhập cả Địa điểm hẹn và Ghi chú yêu cầu + chip gợi ý điểm đón Đà Nẵng
// - Khung giờ VẪN GIỮ LÀ AVAILABLE khi PENDING, chỉ HOLD 15 phút khi HDV Chấp nhận
// - Tourist mode: Tuyệt đối không bao giờ hiển thị phí sàn

import React, { useState } from 'react';
import { useParams, useSearchParams, useNavigate } from 'react-router-dom';
import { useBookingContext } from '../../context/BookingContext';
import { Button } from '../../components/ui/Button';
import { Input, Textarea } from '../../components/ui/Input';
import { PaymentSummary } from '../../components/common/PaymentSummary';
import { ErrorState } from '../../components/common/GuideCard';
import { useToast } from '../../components/ui/Toast';
import { formatDate } from '../../utils/time';
import { DANANG_MEETING_SPOTS } from '../../data/mockData';

export const BookingFormPage: React.FC = () => {
  const { guideId } = useParams<{ guideId: string }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { currentUser, getGuideById, createBooking, slots } = useBookingContext();
  const { showToast } = useToast();

  const guideItem = getGuideById(guideId || '');
  const date = searchParams.get('date') || '2026-11-12';
  const startTime = searchParams.get('start') || '08:00';
  const endTime = searchParams.get('end') || '11:00';
  const slotId = searchParams.get('slotId') || '';

  const startHour = parseInt(startTime.split(':')[0], 10) || 8;
  const endHour = parseInt(endTime.split(':')[0], 10) || 11;
  const defaultHours = Math.max(1, endHour - startHour);

  const [hours, setHours] = useState<number>(defaultHours);
  const [guestCount, setGuestCount] = useState<number>(2);
  const [meetingLocation, setMeetingLocation] = useState<string>(
    DANANG_MEETING_SPOTS[0]
  );
  const [specialRequests, setSpecialRequests] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string>('');

  if (!guideItem) {
    return (
      <div className="py-10 max-w-xl mx-auto">
        <ErrorState
          message="Không tìm thấy thông tin Hướng dẫn viên để đặt lịch."
          onRetry={() => navigate('/guides')}
        />
      </div>
    );
  }

  const { user, profile } = guideItem;
  const totalAmount = profile.hourlyRate * hours;
  const depositAmount = Math.round(totalAmount * 0.3);
  const remainingAmount = totalAmount - depositAmount;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (!currentUser) {
      showToast('Vui lòng đăng ký hoặc đăng nhập tài khoản để đặt lịch!', 'info');
      navigate(
        `/dang-nhap?returnTo=${encodeURIComponent(
          window.location.pathname + window.location.search
        )}`
      );
      return;
    }

    if (!guestCount || guestCount < 1 || guestCount > 20) {
      setErrorMsg('Số lượng khách tham gia phải từ 1 đến 20 người.');
      return;
    }

    if (!meetingLocation.trim()) {
      setErrorMsg(
        'Vui lòng nhập hoặc chọn Địa điểm hẹn đón khách tại Đà Nẵng.'
      );
      return;
    }

    if (!specialRequests.trim()) {
      setErrorMsg(
        'Vui lòng nhập Ghi chú yêu cầu / Lịch trình mong muốn để Hướng dẫn viên chuẩn bị.'
      );
      return;
    }

    // Kiểm tra xem khung giờ có đang bị HOLD hoặc BUSY không
    const matchedSlot = slots.find(
      (s) =>
        s.guideId === user.id &&
        s.date === date &&
        s.startTime === startTime
    );

    if (matchedSlot && matchedSlot.status !== 'AVAILABLE') {
      setErrorMsg(
        `Khung giờ ${startTime} – ${endTime} ngày ${formatDate(
          date
        )} hiện đang ở trạng thái ${matchedSlot.status}, vui lòng chọn khung giờ khác.`
      );
      return;
    }

    const newBooking = createBooking({
      guideId: user.id,
      date,
      startTime,
      endTime,
      hours,
      guestCount,
      meetingLocation,
      specialRequests,
      slotIds: slotId ? [slotId] : undefined,
    });

    showToast(
      `Đã tạo yêu cầu đặt lịch ${newBooking.id}! Hướng dẫn viên có 24 giờ để phản hồi .`,
      'success'
    );
    navigate(`/don/${newBooking.id}`);
  };

  return (
    <div className="max-w-3xl mx-auto py-6 space-y-6">
      {/* Tiêu đề trang */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <span className="text-label font-bold uppercase tracking-wider text-primary-dark bg-warning-bg border border-warning-line px-3 py-1 rounded-full">
            Bước xác nhận chuyến đi
          </span>
          <h1 className="  font-extrabold text-ink mt-2 text-page">
            Gửi yêu cầu đặt Hướng dẫn viên Đà Nẵng
          </h1>
        </div>
        <Button variant="ghost" onClick={() => navigate(`/guides/${user.id}`)}>
          Đổi khung giờ khác
        </Button>
      </div>

      {/* Thẻ tóm tắt HDV & Ca đã chọn */}
      <div className="bg-surface text-ink rounded-[22px] p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border border-line shadow-xs">
        <div className="flex items-center gap-4">
          <img
            src={profile.avatarUrl}
            alt={user.fullName}
            className="w-16 h-16 rounded-full object-cover border-2 border-line shadow-xs shrink-0"
          />
          <div>
            <span className="text-label font-bold text-primary-dark uppercase tracking-wider">
              Hướng dẫn viên đồng hành
            </span>
            <h3 className=" font-extrabold text-ink text-card">{user.fullName}</h3>
            <p className="text-body text-muted mt-0.5">
              <Calendar size={20} aria-hidden="true" className="inline-block align-middle shrink-0" /> Ngày {formatDate(date)} • <Clock size={20} aria-hidden="true" className="inline-block align-middle shrink-0" /> Khung {startTime} – {endTime} ({hours} giờ)
            </p>
          </div>
        </div>
        <div className="sm:text-right bg-bg px-4 py-2.5 rounded-2xl border border-line">
          <span className="text-label text-muted block">Đơn giá niêm yết</span>
          <span className="text-body font-extrabold text-primary-dark tabular-nums">
            {profile.hourlyRate.toLocaleString('vi-VN')} ₫ / giờ
          </span>
        </div>
      </div>

      {/* Form quy trình gửi yêu cầu theo Mục [9] */}
      <form
        onSubmit={handleSubmit}
        className="bg-surface border border-line rounded-[24px] p-6 sm:p-8 shadow-xs space-y-6"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Input
            label="Số giờ thuê trong ca *"
            type="number"
            min={1}
            max={10}
            value={hours}
            onChange={(e) => setHours(Math.max(1, Math.min(10, Number(e.target.value))))}
            hint={`Khung giờ gốc: ${startTime} – ${endTime}`}
          />

          <Input
            label="Số lượng khách tham gia * (1 – 20 người)"
            type="number"
            min={1}
            max={20}
            value={guestCount}
            onChange={(e) => setGuestCount(Number(e.target.value))}
            hint="Đơn giá tính theo giờ, không phụ thu theo đầu người"
          />
        </div>

        {/* Địa điểm hẹn bắt buộc + Chip gợi ý điểm đón Đà Nẵng */}
        <div className="space-y-2">
          <Input
            label="Địa điểm hẹn đón khách tại Đà Nẵng * (Bắt buộc)"
            placeholder="Nhập địa chỉ khách sạn hoặc điểm hẹn tại Đà Nẵng..."
            value={meetingLocation}
            onChange={(e) => setMeetingLocation(e.target.value)}
          />
          <div>
            <span className="text-label font-semibold text-muted block mb-1.5">
              <MapPin size={20} aria-hidden="true" className="inline-block align-middle shrink-0" /> Gợi ý điểm hẹn phổ biến tại Đà Nẵng:
            </span>
            <div className="flex flex-wrap gap-1.5">
              {DANANG_MEETING_SPOTS.map((spot) => (
                <button
                  key={spot}
                  type="button"
                  onClick={() => setMeetingLocation(spot)}
                  className={`px-3 py-1 rounded-full text-label font-medium border transition-colors cursor-pointer ${
                    meetingLocation === spot
                      ? 'bg-primary text-surface border-primary'
                      : 'bg-surface text-ink border-line hover:border-primary'
                  }`}
                >
                  {spot}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Ghi chú yêu cầu bắt buộc */}
        <Textarea
          label="Ghi chú yêu cầu & Lịch trình mong muốn * (Bắt buộc)"
          placeholder="Ví dụ: Cả đoàn muốn đi Chùa Linh Ứng Sơn Trà, ăn hải sản Bé Mặn và nhờ Hướng dẫn viên chụp ảnh gia đình..."
          value={specialRequests}
          onChange={(e) => setSpecialRequests(e.target.value)}
          rows={3}
          hint="Thông tin này giúp Hướng dẫn viên chuẩn bị lộ trình tốt nhất cho bạn"
        />

        {/* Tóm tắt thanh toán minh bạch (Mode tourist: Tuyệt đối ẩn phí sàn) */}
        <PaymentSummary
          hourlyRate={profile.hourlyRate}
          hours={hours}
          total={totalAmount}
          deposit={depositAmount}
          remaining={remainingAmount}
          mode="tourist"
        />

        {/* Hộp thông tin cam kết giữ lịch */}
        <div className="p-4 rounded-2xl bg-warning-bg border border-warning-line text-caption text-warning space-y-1">
          <p className="font-bold">
             Cam kết an tâm từ LocalBuddy:
          </p>
          <p>
            1. Khi gửi yêu cầu, đơn ở trạng thái <strong>Chờ Hướng dẫn viên phản hồi </strong>. <strong>Bạn hoàn toàn chưa bị tính phí.</strong>
          </p>
          <p>
            2. Hướng dẫn viên <strong>{user.fullName}</strong> có 24 giờ để chấp nhận. Khi chấp nhận, khung giờ được khóa giữ chỗ  trong 15 phút để bạn tiến hành đặt cọc 30%.
          </p>
        </div>

        {errorMsg && (
          <div className="p-3.5 bg-danger-bg border border-danger-line text-danger rounded-2xl text-caption font-semibold">
            <TriangleAlert size={20} aria-hidden="true" className="inline-block align-middle shrink-0" /> {errorMsg}
          </div>
        )}

        <div className="flex flex-col sm:flex-row items-center justify-between pt-4 border-t border-line gap-4">
          <Button
            type="button"
            variant="secondary"
            onClick={() => navigate(`/guides/${user.id}`)}
          >
            Quay lại hồ sơ Hướng dẫn viên
          </Button>

          {/* Nút hành động chính theo Mục [9]: "Gửi yêu cầu đặt lịch (chưa tính phí cho đến khi HDV chấp nhận)" */}
          <button
            type="submit"
            className="w-full sm:w-auto px-6 py-3.5 rounded-2xl bg-primary hover:bg-primary-dark text-surface font-bold text-caption shadow-md transition-colors cursor-pointer text-center"
          >
            Gửi yêu cầu đặt lịch (chưa tính phí cho đến khi HDV chấp nhận)
          </button>
        </div>
      </form>
    </div>
  );
};
