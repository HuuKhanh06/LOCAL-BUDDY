// pages/public/ForbiddenPage.tsx (Trang 403 — Không đủ quyền truy cập theo vai trò RBAC)
import React from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ShieldAlert, Home, LogIn } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { useBookingContext } from '../../context/BookingContext';
import { UserRole } from '../../types';

export const ForbiddenPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { currentUser, switchRoleQuickly } = useBookingContext();

  const requiredRole = (searchParams.get('required') as UserRole | null) || 'admin';
  const roleLabel =
    requiredRole === 'admin'
      ? 'Quản trị viên (Admin)'
      : requiredRole === 'guide'
        ? 'Hướng dẫn viên (Hướng dẫn viên)'
        : 'Du khách (Tourist)';

  const handleSwitchAndEnter = () => {
    switchRoleQuickly(requiredRole);
    if (requiredRole === 'admin') navigate('/admin/kyc');
    else if (requiredRole === 'guide') navigate('/guide/don-den');
    else navigate('/');
  };

  return (
    <div className="min-h-[70vh] flex items-center justify-center px-4 py-12">
      <div className="max-w-lg w-full bg-surface border border-line rounded-[24px] p-8 shadow-sm text-center space-y-5">
        <div className="w-16 h-16 rounded-full bg-danger-bg text-danger border border-danger-line flex items-center justify-center mx-auto">
          <ShieldAlert className="w-8 h-8" aria-hidden="true" />
        </div>

        <div className="space-y-2">
          <span className="inline-block px-3.5 py-1 rounded-full bg-bg text-primary-dark border border-line text-label font-bold uppercase tracking-wider">
            Mã lỗi 403 • Từ chối truy cập
          </span>
          <h1 className="  font-extrabold text-ink text-page">
            Bạn không có quyền truy cập trang này
          </h1>
          <p className="text-body text-muted leading-relaxed">
            Khu vực này chỉ dành cho vai trò <strong>{roleLabel}</strong>.
            {currentUser ? (
              <>
                {' '}
                Hiện tại bạn đang đăng nhập dưới tên <strong>{currentUser.fullName}</strong> (Vai
                trò:{' '}
                <strong className="uppercase">
                  {currentUser.role === 'tourist'
                    ? 'Du khách'
                    : currentUser.role === 'guide'
                      ? 'Hướng dẫn viên'
                      : 'Quản trị viên'}
                </strong>
                ).
              </>
            ) : (
              ' Vui lòng đăng nhập đúng tài khoản để tiếp tục.'
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <Button
            variant="primary"
            icon={<LogIn className="w-5 h-5" aria-hidden="true" />}
            onClick={handleSwitchAndEnter}
          >
            Chuyển nhanh sang {roleLabel}
          </Button>
          <Button variant="secondary" icon={<Home className="w-5 h-5" aria-hidden="true" />} onClick={() => navigate('/')}>
            Về trang chủ Đà Nẵng
          </Button>
        </div>
      </div>
    </div>
  );
};
