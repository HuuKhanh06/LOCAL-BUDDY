// layouts/index.tsx – Hệ thống Layout chuẩn 4 phân hệ (Public, Tourist, HDV, Admin)
// Bảng màu chuẩn: var(--primary), var(--ink), var(--line), var(--primary)

import React, { useState } from 'react';
import { Outlet, Link, useNavigate } from 'react-router-dom';
import { Bell, Menu, Search, ClipboardList, Calendar, Wallet, UserRound, IdCard, Megaphone, Scale, Users, ChartNoAxesCombined, Settings } from 'lucide-react';
import {
  Header,
  TouristBottomNav,
  DashboardSidebarContent,
  DashboardNavLink,
} from '../components/layout/Header';
import { useBookingContext } from '../context/BookingContext';
import { formatMoney } from '../utils/money';
import { Logo } from '../components/common/Logo';
import { LanguagePicker } from '../components/layout/LanguagePicker';

const CommercialFooter: React.FC = () => {
  return (
    <footer className="bg-footer-bg text-footer-text border-t border-footer-line mt-16 py-10">
      <div className="lb-container flex flex-col md:flex-row items-center justify-between gap-6">
        <div className="flex items-center gap-3">
          <Logo size="sm" variant="white" />
          <div>
            <span className="text-caption font-bold text-surface block">
              LocalBuddy Đà Nẵng
            </span>
            <span className="text-label text-footer-text">
              Đồng hành cùng Hướng dẫn viên bản địa theo giờ
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-5 text-caption font-semibold text-footer-text">
          <Link to="/how-it-works" className="hover:text-surface transition-colors">
            Giới thiệu
          </Link>
          <Link to="/become-a-guide" className="hover:text-surface transition-colors">
            Trở thành Hướng dẫn viên
          </Link>
          <Link to="/cancellation-policy" className="hover:text-surface transition-colors">
            Chính sách hủy đơn
          </Link>
          <Link to="/safety" className="hover:text-surface transition-colors">
            An toàn & Tin cậy
          </Link>
          <Link to="/faq" className="hover:text-surface transition-colors">
            Câu hỏi thường gặp
          </Link>
        </div>
      </div>
      <div className="lb-container mt-6 pt-4 border-t border-footer-line text-center text-label text-footer-muted">
        © 2026 LocalBuddy Đà Nẵng. Nền tảng kết nối Hướng dẫn viên bản xứ theo giờ tại Đà Nẵng.
      </div>
    </footer>
  );
};

export const PublicLayout: React.FC = () => {
  return (
    <div className="min-h-dvh flex flex-col bg-bg text-ink pb-[calc(4.25rem+env(safe-area-inset-bottom))] lg:pb-0">
      <Header role="tourist" />
      <main className="flex-1 w-full mx-auto">
        <Outlet />
      </main>
      <CommercialFooter />
      <TouristBottomNav />
    </div>
  );
};

export const TouristLayout: React.FC = () => {
  return (
    <div className="min-h-dvh flex flex-col bg-bg text-ink pb-[calc(4.25rem+env(safe-area-inset-bottom))] lg:pb-0">
      <Header role="tourist" />
      <main className="lb-container flex-1 py-8">
        <Outlet />
      </main>
      <CommercialFooter />
      <TouristBottomNav />
    </div>
  );
};

// ---------- Dashboard Shell ----------
const DashboardShell: React.FC<{
  portalTitle: string;
  headerTitle: string;
  roleBadgeText: string;
  notifLink: string;
  searchPlaceholder: string;
  onSearchSubmit: (q: string) => void;
  links: DashboardNavLink[];
  defaultUserName: string;
}> = ({
  portalTitle,
  headerTitle,
  roleBadgeText,
  notifLink,
  searchPlaceholder,
  onSearchSubmit,
  links,
  defaultUserName,
}) => {
  const navigate = useNavigate();
  const { currentUser, notifications } = useBookingContext();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [quickSearch, setQuickSearch] = useState('');

  const isMatchUser = (n: { userId?: string; type?: string }) => {
    if (!currentUser) return true;
    if (currentUser.role === 'admin') {
      return n.userId === currentUser.id || n.userId === 'u-admin-1' || n.type === 'BOOKING';
    }
    return n.userId === currentUser.id;
  };

  const unreadNotifs = notifications.filter(
    (n) => !n.isRead && isMatchUser(n)
  ).length;

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    onSearchSubmit(quickSearch.trim());
    setQuickSearch('');
  };

  const displayName = currentUser?.fullName || defaultUserName;

  return (
    <div className="dashboard-shell flex bg-[var(--lb-bg)] text-[var(--lb-text)]">
      <aside className="hidden lg:block w-[252px] shrink-0 min-h-dvh sticky top-0 h-dvh border-r border-[var(--lb-border)]">
        <DashboardSidebarContent portalTitle={portalTitle} links={links} />
      </aside>

      {drawerOpen && (
        <div
          className="lg:hidden fixed inset-0 z-50 flex bg-overlay/50 backdrop-blur-xs"
          onClick={() => setDrawerOpen(false)}
        >
          <div className="h-full shadow-xl bg-[var(--lb-surface)]" onClick={(e) => e.stopPropagation()}>
            <DashboardSidebarContent
              portalTitle={portalTitle}
              links={links}
              onCloseDrawer={() => setDrawerOpen(false)}
            />
          </div>
        </div>
      )}

      <div className="flex-1 flex flex-col min-w-0 min-h-0">
        <header className="sticky top-0 z-30 min-h-24 bg-[var(--lb-surface)]/95 backdrop-blur-md text-[var(--lb-text)] border-b border-[var(--lb-border)] px-4 sm:px-6 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Menu"
              className="lg:hidden p-2 rounded-full bg-[var(--lb-surface-2)] border border-[var(--lb-border)] text-[var(--lb-text)] cursor-pointer shrink-0"
            >
              <Menu className="w-5 h-5" aria-hidden="true" />
            </button>
            <h2 className=" font-extrabold text-[var(--lb-text)] truncate text-section">
              {headerTitle}
            </h2>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <LanguagePicker />
            <form
              onSubmit={handleSearch}
              className="hidden sm:flex items-center bg-[var(--lb-surface-2)] border border-[var(--lb-border)] rounded-full px-3.5 h-9 w-48 md:w-60"
            >
              <Search className="w-5 h-5 text-[var(--lb-muted)] mr-2 shrink-0" aria-hidden="true" />
              <input
                type="text"
                value={quickSearch}
                onChange={(e) => setQuickSearch(e.target.value)}
                placeholder={searchPlaceholder}
                aria-label={searchPlaceholder}
                className="bg-transparent text-label text-[var(--lb-text)] placeholder:text-[var(--lb-muted)] w-full focus:outline-none"
              />
            </form>

            <button
              type="button"
              onClick={() => navigate(notifLink)}
              aria-label="Thông báo"
              className="relative p-2 rounded-full bg-[var(--lb-surface-2)] border border-[var(--lb-border)] text-[var(--lb-text)] cursor-pointer"
            >
              <Bell className="w-5 h-5" aria-hidden="true" />
              {unreadNotifs > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[16px] h-[16px] px-1 rounded-full bg-[var(--lb-accent)] text-[var(--lb-on-accent)] text-label font-bold flex items-center justify-center">
                  {unreadNotifs}
                </span>
              )}
            </button>

            <div className="flex items-center gap-2 bg-[var(--lb-surface-2)] border border-[var(--lb-border)] pl-1 pr-3 py-1 rounded-full">
              <img
                src={
                  currentUser?.avatarUrl ||
                  'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=200&auto=format&fit=crop&q=80'
                }
                alt={displayName}
                className="w-7 h-7 rounded-full object-cover"
              />
              <div className="hidden md:block text-left">
                <span className="block text-label font-bold text-[var(--lb-text)] leading-tight max-w-[120px] truncate">
                  {displayName}
                </span>
                <span className="block text-label text-[var(--lb-muted)] font-medium">
                  {roleBadgeText}
                </span>
              </div>
            </div>
          </div>
        </header>

        <main className="dashboard-main flex-1">
          <Outlet />
        </main>
      </div>
    </div>
  );
};

export const GuideLayout: React.FC = () => {
  const navigate = useNavigate();
  const { currentUser, bookings, walletBalance, notifications } = useBookingContext();

  const guideId = currentUser?.role === 'guide' ? currentUser.id : 'u-guide-1';
  const pendingCount = bookings.filter(
    (b) => b.guideId === guideId && b.bookingStatus === 'PENDING'
  ).length;
  const unreadGuideNotifs = notifications.filter(
    (n) => !n.isRead && n.userId === guideId
  ).length;

  const guideLinks: DashboardNavLink[] = [
    { to: '/guide/don-den', label: 'Yêu cầu đến', icon: <Bell size={20} aria-hidden="true" className="inline-block align-middle shrink-0" />, badge: pendingCount },
    { to: '/guide/don-va-ca', label: 'Lịch & Ca dẫn', icon: <ClipboardList size={20} aria-hidden="true" className="inline-block align-middle shrink-0" /> },
    { to: '/guide/lich-ranh', label: 'Lịch rảnh', icon: <Calendar size={20} aria-hidden="true" className="inline-block align-middle shrink-0" /> },
    { to: '/guide/vi', label: 'Ví & Rút tiền', icon: <Wallet size={20} aria-hidden="true" className="inline-block align-middle shrink-0" />, sub: formatMoney(walletBalance) },
    { to: '/guide/ho-so', label: 'Hồ sơ & Giá', icon: <UserRound size={20} aria-hidden="true" className="inline-block align-middle shrink-0" /> },
    { to: '/guide/kyc', label: 'Định danh KYC', icon: <IdCard size={20} aria-hidden="true" className="inline-block align-middle shrink-0" /> },
    { to: '/guide/thong-bao', label: 'Thông báo', icon: <Megaphone size={20} aria-hidden="true" className="inline-block align-middle shrink-0" />, badge: unreadGuideNotifs },
  ];

  return (
    <DashboardShell
      portalTitle="Hướng dẫn viên"
      headerTitle="Hướng dẫn viên Đà Nẵng"
      roleBadgeText="Hướng dẫn viên"
      notifLink="/guide/thong-bao"
      searchPlaceholder="Tìm đơn..."
      onSearchSubmit={() => navigate('/guide/don-va-ca')}
      links={guideLinks}
      defaultUserName="Dương Đăng Huân"
    />
  );
};

export const AdminLayout: React.FC = () => {
  const navigate = useNavigate();
  const { currentUser, kycRecords, disputes, withdrawals, bookings, notifications } = useBookingContext();

  const pendingKycCount = kycRecords.filter((k) => k.status === 'PENDING').length;
  const openDisputesCount = disputes.filter((d) => d.status === 'OPEN').length;
  const pendingWithdrawalsCount = withdrawals.filter((w) => w.status === 'PENDING').length;
  const pendingBookingsCount = bookings.filter((b) => b.bookingStatus === 'PENDING').length;

  const adminId = currentUser?.id || 'u-admin-1';
  const unreadAdminNotifs = notifications.filter(
    (n) => !n.isRead && (n.userId === adminId || n.userId === 'u-admin-1' || n.type === 'BOOKING')
  ).length;

  const adminLinks: DashboardNavLink[] = [
    { to: '/admin/thong-bao', label: 'Thông báo', icon: <Bell size={20} aria-hidden="true" className="inline-block align-middle shrink-0" />, badge: unreadAdminNotifs },
    {
      to: '/admin/giam-sat',
      label: 'Giám sát đơn',
      icon: <ClipboardList size={20} aria-hidden="true" className="inline-block align-middle shrink-0" />,
      badge: pendingBookingsCount,
      isActive: (pathname, search) =>
        pathname === '/admin/giam-sat' ||
        (pathname === '/admin/bao-cao' && new URLSearchParams(search).get('tab') === 'monitoring'),
    },
    { to: '/admin/kyc', label: 'Duyệt KYC', icon: <IdCard size={20} aria-hidden="true" className="inline-block align-middle shrink-0" />, badge: pendingKycCount },
    { to: '/admin/tranh-chap', label: 'Tranh chấp', icon: <Scale size={20} aria-hidden="true" className="inline-block align-middle shrink-0" />, badge: openDisputesCount },
    { to: '/admin/rut-tien', label: 'Rút tiền', icon: <Wallet size={20} aria-hidden="true" className="inline-block align-middle shrink-0" />, badge: pendingWithdrawalsCount },
    { to: '/admin/tai-khoan', label: 'Tài khoản', icon: <Users size={20} aria-hidden="true" className="inline-block align-middle shrink-0" /> },
    {
      to: '/admin/bao-cao',
      label: 'Doanh thu',
      icon: <ChartNoAxesCombined size={20} aria-hidden="true" className="inline-block align-middle shrink-0" />,
      isActive: (pathname, search) =>
        (pathname === '/admin/bao-cao' &&
          new URLSearchParams(search).get('tab') !== 'monitoring' &&
          new URLSearchParams(search).get('tab') !== 'reconcile') ||
        pathname === '/admin/doanh-thu',
    },
    { to: '/admin/phi-san', label: 'Phí sàn', icon: <Settings size={20} aria-hidden="true" className="inline-block align-middle shrink-0" /> },
  ];

  return (
    <DashboardShell
      portalTitle="Quản trị"
      headerTitle="Quản trị LocalBuddy"
      roleBadgeText="Quản trị viên"
      notifLink="/admin/thong-bao"
      searchPlaceholder="Tìm kiếm..."
      onSearchSubmit={(q) =>
        navigate(q.toUpperCase().startsWith('BK-') ? '/admin/tranh-chap' : '/admin/tai-khoan')
      }
      links={adminLinks}
      defaultUserName="Lê Văn Hoàng"
    />
  );
};
