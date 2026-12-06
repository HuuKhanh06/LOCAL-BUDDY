// pages/tourist/ForgotPasswordPage.tsx
// Luồng Quên mật khẩu, Đặt lại mật khẩu & Xác minh Email bằng Supabase Auth (Giai đoạn 3.1)
import React, { useState, useSyncExternalStore } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { KeyRound, MailCheck, ArrowLeft, ShieldAlert, Check, TriangleAlert } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { useBookingContext } from '../../context/BookingContext';
import { useToast } from '../../components/ui/Toast';
import { hasRecoverySession, subscribeRecovery, supabase, supabaseAuthApi } from '../../lib/supabase';
import { isDemoMode } from '../../lib/runtimeMode';

export const ForgotPasswordPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { allUsers } = useBookingContext();
  const { showToast } = useToast();

  const recovery = useSyncExternalStore(subscribeRecovery, hasRecoverySession);
  const initialMode = isDemoMode && searchParams.get('mode') === 'reset' ? 'reset' : 'request';
  const [formStep, setStep] = useState<'request' | 'sent' | 'reset'>(initialMode);
  const step = recovery ? 'reset' : formStep;

  const [email, setEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleRequestReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    const trimmed = email.trim().toLowerCase();
    if (!trimmed || !trimmed.includes('@')) {
      setErrorMsg('Vui lòng nhập địa chỉ email hợp lệ đã đăng ký với LocalBuddy.');
      return;
    }

    const matchedUser = isDemoMode ? allUsers.find((u) => u.email.toLowerCase() === trimmed) : undefined;
    if (matchedUser?.isLocked) {
      setErrorMsg(
        `Tài khoản "${matchedUser.fullName}" đang bị tạm khóa do vi phạm chính sách (${matchedUser.violationCount} lần). Vui lòng liên hệ Quản trị viên Đà Nẵng.`
      );
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await supabaseAuthApi.requestPasswordReset(trimmed);
      if (!res.ok) {
        setErrorMsg(res.message);
        return;
      }
      showToast(res.message, 'success');
      setStep('sent');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (newPassword.length < 6) {
      setErrorMsg('Mật khẩu mới phải có tối thiểu 6 ký tự.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setErrorMsg('Mật khẩu xác nhận không trùng khớp. Vui lòng nhập lại.');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await supabaseAuthApi.updatePassword(newPassword);
      if (!res.ok) {
        setErrorMsg(res.message);
        return;
      }
      showToast(res.message, 'success');
      if (!isDemoMode && supabase) await supabase.auth.signOut({ scope: 'local' });
      navigate('/dang-nhap?reset_success=1');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="bg-surface border border-line rounded-[16px] p-6 sm:p-8 shadow-md space-y-6">
        <div className="text-center space-y-2">
          <div className="w-12 h-12 rounded-[12px] bg-accent text-surface flex items-center justify-center mx-auto">
            {step === 'sent' ? <MailCheck className="w-6 h-6" aria-hidden="true" /> : <KeyRound className="w-6 h-6" aria-hidden="true" />}
          </div>
          <h1 className=" font-extrabold text-ink text-page">
            {step === 'reset'
              ? 'Thiết lập mật khẩu mới'
              : step === 'sent'
                ? 'Kiểm tra hộp thư của bạn'
                : 'Khôi phục mật khẩu LocalBuddy'}
          </h1>
          <p className="text-body text-muted">
            {step === 'reset'
              ? 'Nhập mật khẩu mới an toàn cho tài khoản của bạn.'
              : step === 'sent'
                ? 'Vui lòng mở liên kết trong email khôi phục.'
                : 'Nhập email đã đăng ký để nhận liên kết đặt lại mật khẩu qua Supabase Auth.'}
          </p>
        </div>

        {step === 'request' && (
          <form onSubmit={(e) => void handleRequestReset(e)} className="space-y-4">
            {searchParams.get('mode') === 'reset' && !isDemoMode && (
              <p role="status">Nếu liên kết đã hết hạn, hãy yêu cầu một email mới.</p>
            )}
            <Input
              label="Địa chỉ Email đã đăng ký *"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Ví dụ: huan.duong@gmail.com"
              required
            />

            {errorMsg && (
              <div className="p-3.5 bg-danger-bg border border-danger-line text-danger rounded-[12px] text-caption font-semibold flex items-start gap-2">
                <ShieldAlert className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{errorMsg}</span>
              </div>
            )}

            <Button type="submit" variant="primary" size="lg" fullWidth isLoading={isSubmitting}>
              Gửi liên kết đặt lại mật khẩu
            </Button>
          </form>
        )}

        {step === 'sent' && (
          <div className="space-y-4">
            <div className="p-4 rounded-[12px] bg-success-bg border border-success-line text-label text-success leading-relaxed">
              <Check size={20} aria-hidden="true" className="inline-block align-middle shrink-0" /> Nếu chưa thấy email, hãy kiểm tra thư mục thư rác.
            </div>
            {isDemoMode && <Button variant="primary" fullWidth onClick={() => setStep('reset')}>
              Mở biểu mẫu Đặt lại mật khẩu mới
            </Button>}
            <Button variant="secondary" fullWidth onClick={() => setStep('request')}>
              Gửi lại bằng địa chỉ email khác
            </Button>
          </div>
        )}

        {step === 'reset' && (
          <form onSubmit={(e) => void handleResetPassword(e)} className="space-y-4">
            <Input
              label="Mật khẩu mới * (Tối thiểu 6 ký tự)"
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Nhập mật khẩu mới..."
              required
            />
            <Input
              label="Nhập lại mật khẩu mới *"
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Xác nhận mật khẩu mới..."
              required
            />

            {errorMsg && (
              <div className="p-3.5 bg-danger-bg border border-danger-line text-danger rounded-[12px] text-caption font-semibold">
                <TriangleAlert size={20} aria-hidden="true" className="inline-block align-middle shrink-0" /> {errorMsg}
              </div>
            )}

            <Button type="submit" variant="primary" size="lg" fullWidth isLoading={isSubmitting}>
              Lưu mật khẩu mới & Đăng nhập
            </Button>
          </form>
        )}

        <div className="pt-4 border-t border-line text-center">
          <Link
            to="/dang-nhap"
            className="inline-flex items-center gap-1.5 text-caption font-bold text-ink hover:text-primary-dark"
          >
            <ArrowLeft className="w-5 h-5" aria-hidden="true" /> Quay lại trang Đăng nhập
          </Link>
        </div>
      </div>
    </div>
  );
};
