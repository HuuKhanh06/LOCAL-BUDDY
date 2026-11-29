import { Upload, TriangleAlert } from 'lucide-react';
// pages/tourist/ProfileSettingsPage.tsx
import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useBookingContext } from '../../context/BookingContext';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { useToast } from '../../components/ui/Toast';
import { supabaseAuthApi } from '../../lib/supabase';

export const ProfileSettingsPage: React.FC = () => {
  const navigate = useNavigate();
  const { currentUser, updateUserProfile, bookings, uploadFile } = useBookingContext();
  const { showToast } = useToast();

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [pwdError, setPwdError] = useState('');
  const [isUpdatingPwd, setIsUpdatingPwd] = useState(false);

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwdError('');
    if (!currentPassword.trim()) {
      setPwdError('Vui lòng nhập mật khẩu hiện tại để xác thực.');
      return;
    }
    if (newPassword.length < 6) {
      setPwdError('Mật khẩu mới phải có tối thiểu 6 ký tự.');
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setPwdError('Mật khẩu mới xác nhận không khớp.');
      return;
    }

    setIsUpdatingPwd(true);
    try {
      const res = await supabaseAuthApi.updatePassword(newPassword);
      if (!res.ok) {
        setPwdError(res.message);
        return;
      }
      setCurrentPassword('');
      setNewPassword('');
      setConfirmNewPassword('');
      showToast(res.message, 'success');
    } finally {
      setIsUpdatingPwd(false);
    }
  };

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const res = await uploadFile('avatars', file);
    if (res.ok) {
      setAvatarUrl(res.url);
      showToast(res.message, 'success');
    } else {
      showToast(res.message, 'error');
    }
  };

  const activeUser = currentUser || {
    id: 'u-tourist-1',
    role: 'tourist' as const,
    fullName: 'Dương Đăng Huân',
    email: 'huan.duong@gmail.com',
    phone: '0905123456',
    avatarUrl:
      'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=300&auto=format&fit=crop&q=80',
    isLocked: false,
    violationCount: 0,
    nationality: 'Việt Nam',
    preferredLanguage: 'Tiếng Việt, Tiếng Anh',
    createdAt: '2026-09-10T08:00:00Z',
  };

  const [fullName, setFullName] = useState(activeUser.fullName);
  const [phone, setPhone] = useState(activeUser.phone);
  const [nationality, setNationality] = useState(activeUser.nationality || 'Việt Nam');
  const [preferredLanguage, setPreferredLanguage] = useState(
    activeUser.preferredLanguage || 'Tiếng Việt'
  );
  const [avatarUrl, setAvatarUrl] = useState(activeUser.avatarUrl);
  const [errorMsg, setErrorMsg] = useState('');

  const myBookingsCount = bookings.filter((b) => b.touristId === activeUser.id).length;

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (!fullName.trim() || !phone.trim()) {
      setErrorMsg('Vui lòng nhập đầy đủ Họ tên và Số điện thoại.');
      return;
    }

    const res = updateUserProfile({
      userId: activeUser.id,
      fullName,
      phone,
      nationality,
      preferredLanguage,
      avatarUrl,
    });

    if (!res.ok) {
      setErrorMsg(res.message);
      return;
    }
    showToast(res.message, 'success');
  };

  return (
    <div className="max-w-3xl mx-auto py-4 space-y-6">
      <div className="warm-panel bg-surface text-surface rounded-[16px] p-6 flex items-center justify-between flex-wrap gap-4">
        <div className="flex items-center gap-4">
          <img
            src={avatarUrl}
            alt={fullName}
            className="w-16 h-16 rounded-full object-cover border-2 border-primary"
          />
          <div>
            <span className="text-label font-bold uppercase tracking-wider text-primary-dark">
              Hồ sơ tài khoản
            </span>
            <h1 className=" font-extrabold text-surface mt-0.5 text-page">
              {activeUser.fullName}
            </h1>
            <p className="text-body text-muted">
              {activeUser.email} • Đã đặt {myBookingsCount} chuyến đi tại Đà Nẵng
            </p>
          </div>
        </div>
        <Button variant="secondary" size="sm" onClick={() => navigate('/don-cua-toi')}>
          Xem đơn đặt lịch ({myBookingsCount})
        </Button>
      </div>

      <form
        onSubmit={handleSave}
        className="bg-surface border border-line rounded-[16px] p-6 sm:p-8 shadow-xs space-y-5"
      >
        <h2 className=" font-extrabold text-ink border-b border-line pb-3 text-section">
          Cập nhật thông tin cá nhân
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Input
            label="Họ và tên *"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
          />
          <Input
            label="Số điện thoại liên hệ *"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Input
            label="Quốc tịch"
            value={nationality}
            onChange={(e) => setNationality(e.target.value)}
          />
          <Input
            label="Ngôn ngữ ưu tiên khi đi tour"
            value={preferredLanguage}
            onChange={(e) => setPreferredLanguage(e.target.value)}
          />
        </div>

        <div className="space-y-1.5">
          <Input
            label="Ảnh đại diện (URL hoặc tải tệp)"
            value={avatarUrl}
            onChange={(e) => setAvatarUrl(e.target.value)}
          />
          <label className="inline-flex items-center gap-1.5 text-label font-bold text-primary-dark hover:text-ink cursor-pointer">
            <span><Upload size={20} aria-hidden="true" className="inline-block align-middle shrink-0" /> Tải ảnh đại diện mới từ thiết bị (Supabase Storage: avatars)</span>
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => void handleAvatarUpload(e)}
            />
          </label>
        </div>

        {errorMsg && (
          <div className="p-3.5 bg-danger-bg border border-danger-line text-danger rounded-[12px] text-caption font-semibold">
            <TriangleAlert size={20} aria-hidden="true" className="inline-block align-middle shrink-0" /> {errorMsg}
          </div>
        )}

        <div className="flex justify-end pt-3 border-t border-line">
          <Button type="submit" variant="primary" size="lg">
            Lưu thay đổi thông tin
          </Button>
        </div>
      </form>

      {/* Khối Đổi mật khẩu bảo mật (Giai đoạn 5) */}
      <form
        onSubmit={(e) => void handlePasswordChange(e)}
        className="bg-surface border border-line rounded-[16px] p-6 sm:p-8 shadow-xs space-y-5"
      >
        <div>
          <h2 className=" font-extrabold text-ink border-b border-line pb-3 text-section">
            Đổi mật khẩu bảo mật
          </h2>
          <p className="text-label text-muted mt-2">
            Thay đổi mật khẩu đăng nhập định kỳ giúp bảo vệ an toàn thông tin chuyến đi và thanh toán của bạn.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Input
            label="Mật khẩu hiện tại *"
            type="password"
            placeholder="••••••••"
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
          />
          <Input
            label="Mật khẩu mới *"
            type="password"
            placeholder="Tối thiểu 6 ký tự"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
          />
          <Input
            label="Xác nhận mật khẩu mới *"
            type="password"
            placeholder="Nhập lại mật khẩu mới"
            value={confirmNewPassword}
            onChange={(e) => setConfirmNewPassword(e.target.value)}
          />
        </div>

        {pwdError && (
          <div className="p-3.5 bg-danger-bg border border-danger-line text-danger rounded-[12px] text-caption font-semibold">
            <TriangleAlert size={20} aria-hidden="true" className="inline-block align-middle shrink-0" /> {pwdError}
          </div>
        )}

        <div className="flex justify-end pt-2 border-t border-line">
          <Button type="submit" variant="secondary" isLoading={isUpdatingPwd}>
            Cập nhật mật khẩu mới
          </Button>
        </div>
      </form>
    </div>
  );
};
