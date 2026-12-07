// components/layout/Header.tsx
// Header chuẩn hệ thống thiết kế mới: var(--primary), var(--ink), var(--line), var(--primary)

import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { clsx } from 'clsx';
import { Bell, Search, Menu, X, House, ClipboardList, UserRound, LogOut } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { UserRole } from '../../types';
import { useBookingContext } from '../../context/BookingContext';
import { useToast } from '../ui/Toast';
import { Logo } from '../common/Logo';
import { LanguagePicker } from './LanguagePicker';
import { isDemoMode, isSupabaseV3Mode } from '../../lib/runtimeMode';
import { getCurrentAccount, signOutV3, type CurrentAccount } from '../../lib/supabaseV3';
import { useV3SessionRevision } from '../../pages/v3/useV3SessionRevision';

export const Header: React.FC<{ role?: UserRole; userName?: string }> = ({ role: propRole }) => {
  const location = useLocation();
  const navigate = useNavigate();
  const { showToast } = useToast();
  const { t } = useTranslation();
  const {
    currentUser,
    notifications,
    logout,
  } = useBookingContext();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [quickQuery, setQuickQuery] = useState('');

  const revision = useV3SessionRevision();
  const [serverSession, setServerSession] = useState<{ revision: number; account: CurrentAccount | null }>();
  useEffect(() => {
    if (!isSupabaseV3Mode) return;
    let active = true;
    void getCurrentAccount().then(account => {
      if (active) setServerSession({ revision, account });
    }).catch(() => {
      if (active) setServerSession({ revision, account: null });
    });
    return () => { active = false; };
  }, [revision]);
  const serverAccount = serverSession?.revision === revision ? serverSession.account : null;
  const activeRole: UserRole = currentUser?.role || propRole || 'tourist';
  const displayUserName = serverAccount?.full_name || currentUser?.fullName;

  const isMatchUser = (n: { userId?: string; type?: string }) => {
    if (!currentUser) return true;
    if (currentUser.role === 'admin') {
      return n.userId === currentUser.id || n.userId === 'u-admin-1' || n.type === 'BOOKING';
    }
    return n.userId === currentUser.id;
  };

  const unreadNotifsCount = notifications.filter(
    (n) => !n.isRead && isMatchUser(n)
  ).length;



  const handleLogout = async () => {
    try {
      if (isSupabaseV3Mode) await signOutV3();
      else logout();
    } catch {
      showToast(t('msg_update_failed'), 'error');
      return;
    }
    setMobileMenuOpen(false);
    showToast('Đã đăng xuất.', 'info');
    navigate(serverAccount?.role === 'ADMIN' ? '/admin/dang-nhap' : '/dang-nhap');
  };


  const handleQuickSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = quickQuery.trim();
    navigate(q ? `/guides?q=${encodeURIComponent(q)}` : '/guides');
    setQuickQuery('');
  };

  return (
    <header className="sticky top-0 z-40 w-full border-b border-line bg-surface font-sans leading-normal text-ink">
      <div className="flex min-h-[var(--header-height)] w-full items-center justify-between gap-3 px-3 py-3 sm:px-5 xl:grid xl:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]">
        <div className="flex min-w-0 items-center gap-3">
          <Link to="/" aria-label="LocalBuddy – Trang chủ" className="flex shrink-0 items-center">
            <Logo size="md" className="max-[399px]:[&>span]:hidden" />
          </Link>

          <form
            onSubmit={handleQuickSearchSubmit}
            className="hidden min-h-12 w-56 min-w-0 items-center gap-2 rounded-full border border-control-line bg-surface px-3.5 shadow-xs transition-colors focus-within:border-primary xl:flex"
          >
            <Search className="size-5 shrink-0 text-muted" aria-hidden="true" />
            <input
              type="text"
              value={quickQuery}
              onChange={(e) => setQuickQuery(e.target.value)}
              placeholder="Sơn Trà, Hội An..."
              aria-label="Tìm nhanh"
              className="w-full min-w-0 bg-transparent text-body-sm text-ink placeholder:text-muted focus:outline-none"
            />
          </form>
        </div>

        {/* Điều hướng chính */}
        <nav aria-label="Điều hướng chính" className="hidden items-center gap-1 whitespace-nowrap text-nav font-semibold xl:flex">
          <Link
            to="/"
            className={clsx(
              'px-3.5 py-1.5 rounded-full transition-colors',
              location.pathname === '/'
                ? 'bg-surface-soft text-heading font-semibold shadow-xs'
                : 'text-muted hover:text-ink hover:bg-bg'
            )}
          >
            {t('nav_home')}
          </Link>
          <Link
            to="/how-it-works"
            className={clsx(
              'px-3.5 py-1.5 rounded-full transition-colors',
              location.pathname.startsWith('/how-it-works')
                ? 'bg-surface-soft text-heading font-semibold shadow-xs'
                : 'text-muted hover:text-ink hover:bg-bg'
            )}
          >
            {t('nav_how_it_works')}
          </Link>
          <Link
            to="/guides"
            className={clsx(
              'px-3.5 py-1.5 rounded-full transition-colors',
              location.pathname.startsWith('/guides')
                ? 'bg-surface-soft text-heading font-semibold shadow-xs'
                : 'text-muted hover:text-ink hover:bg-bg'
            )}
          >
            {t('nav_guides')}
          </Link>
          <Link
            to="/don-cua-toi"
            className={clsx(
              'px-3.5 py-1.5 rounded-full transition-colors',
              location.pathname.startsWith('/don')
                ? 'bg-surface-soft text-heading font-semibold shadow-xs'
                : 'text-muted hover:text-ink hover:bg-bg'
            )}
          >
            {t('nav_my_bookings')}
          </Link>
        </nav>

        {/* Actions: Đổi ngôn ngữ + Vai trò + Thông báo + Tài khoản */}
        <div className="flex shrink-0 items-center gap-2 whitespace-nowrap xl:justify-self-end">
          <LanguagePicker />
          {(isDemoMode || Boolean(serverAccount)) && <Link
            to={
              activeRole === 'guide'
                ? '/guide/thong-bao'
                : activeRole === 'admin'
                  ? '/admin/thong-bao'
                  : '/thong-bao'
            }
            aria-label="Thông báo"
            className="relative p-2 rounded-full bg-surface border border-line hover:border-primary text-ink transition-colors shadow-xs"
          >
            <Bell className="w-5 h-5" aria-hidden="true" />
            {unreadNotifsCount > 0 && (
              <span className="absolute -top-1 -right-1 min-w-5 min-h-5 px-1 rounded-full bg-accent text-surface text-label font-bold flex items-center justify-center">
                {unreadNotifsCount}
              </span>
            )}
          </Link>}

          {displayUserName ? (
            <div className="flex items-center gap-1.5">
              <Link
                to={
                  serverAccount ? '/tai-khoan' : activeRole === 'guide'
                    ? '/guide/don-den'
                    : activeRole === 'admin'
                      ? '/admin/kyc'
                      : '/ho-so-ca-nhan'
                }
                className="flex items-center gap-2 pl-1 pr-2.5 py-1 rounded-full bg-surface border border-line hover:border-primary transition-colors shadow-xs"
              >
                {serverAccount ? <UserRound className="w-5 h-5" aria-hidden="true" /> : <img
                  src={
                    currentUser?.avatarUrl ||
                    'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=200&auto=format&fit=crop&q=80'
                  }
                  alt={displayUserName}
                  className="w-7 h-7 rounded-full object-cover"
                />}
                <span className="hidden xl:block text-label font-semibold text-ink max-w-[96px] truncate">
                  {displayUserName.split(' ').slice(-2).join(' ')}
                </span>
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                className="hidden sm:inline-block px-2 py-1 text-label text-muted hover:text-ink cursor-pointer"
              >
                {t('common_logout')}
              </button>
            </div>
          ) : (
            <div className="hidden sm:flex items-center gap-1.5">
              <Link
                to="/dang-nhap"
                className="px-3.5 py-1.5 rounded-full text-primary-dark text-caption font-bold hover:bg-surface/60 transition-colors"
              >
                {t('common_login')}
              </Link>
              <Link
                to="/dang-ky"
                className="px-4 py-1.5 rounded-full bg-accent text-surface text-caption font-bold hover:bg-accent-hover shadow-xs transition-colors"
              >
                {t('common_register')}
              </Link>
            </div>
          )}

          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            className="xl:hidden p-2 rounded-full bg-surface border border-line text-ink cursor-pointer shadow-xs"
            aria-label="Menu"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" aria-hidden="true" /> : <Menu className="w-5 h-5" aria-hidden="true" />}
          </button>
        </div>
      </div>

      {mobileMenuOpen && (
        <div className="xl:hidden bg-bg border-t border-line px-4 py-3 space-y-2.5">
          <div className="flex flex-col gap-1 pb-2 border-b border-line text-caption">
            <Link
              to="/how-it-works"
              onClick={() => setMobileMenuOpen(false)}
              className="px-3 py-2 rounded-lg font-bold text-ink hover:bg-surface/80 flex items-center justify-between"
            >
              <span> Giới thiệu & Mô hình hoạt động</span>
              <span className="text-label text-primary-dark">Local Buddy</span>
            </Link>
            <Link
              to="/guides"
              onClick={() => setMobileMenuOpen(false)}
              className="px-3 py-2 rounded-lg font-bold text-ink hover:bg-surface/80"
            >
              <Search size={20} aria-hidden="true" className="inline-block align-middle shrink-0" /> Tìm Hướng dẫn viên
            </Link>
            <Link
              to="/don-cua-toi"
              onClick={() => setMobileMenuOpen(false)}
              className="px-3 py-2 rounded-lg font-bold text-ink hover:bg-surface/80"
            >
              <ClipboardList size={20} aria-hidden="true" className="inline-block align-middle shrink-0" /> Lịch đặt của tôi
            </Link>
          </div>

          {displayUserName ? (
            <div className="flex justify-between gap-2">
              <Link to={serverAccount ? '/tai-khoan' : '/ho-so-ca-nhan'} onClick={() => setMobileMenuOpen(false)}>{displayUserName}</Link>
              <button type="button" onClick={() => void handleLogout()}>{t('common_logout')}</button>
            </div>
          ) : (
            <div className="flex items-center gap-2 pt-2 border-t border-line">
              <Link
                to="/dang-nhap"
                onClick={() => setMobileMenuOpen(false)}
                className="flex-1 py-2 text-center rounded-full bg-surface border border-line text-ink text-caption font-bold shadow-xs"
              >
                {t('common_login')}
              </Link>
              <Link
                to="/dang-ky"
                onClick={() => setMobileMenuOpen(false)}
                className="flex-1 py-2 text-center rounded-full bg-accent text-surface text-caption font-bold shadow-xs"
              >
                {t('common_register')}
              </Link>
            </div>
          )}
        </div>
      )}
    </header>
  );
};

// ---------- BottomNav cho Mobile ----------
export const TouristBottomNav: React.FC = () => {
  const location = useLocation();
  const { currentUser } = useBookingContext();

  const links = [
    { to: '/', label: 'Khám phá', icon: <House size={20} aria-hidden="true" className="inline-block align-middle shrink-0" />, match: (p: string) => p === '/' },
    { to: '/guides', label: 'HDV', icon: <Search size={20} aria-hidden="true" className="inline-block align-middle shrink-0" />, match: (p: string) => p.startsWith('/guides') },
    {
      to: '/don-cua-toi',
      label: 'Lịch đặt',
      icon: <ClipboardList size={20} aria-hidden="true" className="inline-block align-middle shrink-0" />,
      match: (p: string) => p.startsWith('/don'),
    },
    {
      to: isSupabaseV3Mode ? '/tai-khoan' : currentUser ? '/ho-so-ca-nhan' : '/dang-nhap',
      label: 'Tài khoản',
      icon: <UserRound size={20} aria-hidden="true" className="inline-block align-middle shrink-0" />,
      match: (p: string) => p === '/ho-so-ca-nhan' || p === '/dang-nhap',
    },
  ];

  return (
    <nav
      aria-label="Điều hướng di động"
      className="lg:hidden fixed bottom-0 left-0 right-0 bg-[var(--lb-surface)]/95 backdrop-blur-md text-[var(--lb-text)] border-t border-[var(--lb-border)] z-40 flex items-center justify-around min-h-[calc(4.25rem+env(safe-area-inset-bottom))] safe-bottom"
    >
      {links.map((l) => {
        const isActive = l.match(location.pathname);
        return (
          <Link
            key={l.to}
            to={l.to}
            className={clsx(
              'relative flex flex-col items-center justify-center flex-1 h-full text-label font-semibold gap-0.5 transition-colors',
              isActive ? 'text-[var(--lb-accent-text)] font-bold' : 'text-[var(--lb-muted)]'
            )}
          >
            <span className="text-base leading-none">{l.icon}</span>
            <span>{l.label}</span>
          </Link>
        );
      })}
    </nav>
  );
};

// ---------- Sidebar 240px cho Guide & Admin ----------
export interface DashboardNavLink {
  to: string;
  label: string;
  icon: React.ReactNode;
  badge?: number;
  sub?: string;
  isActive?: (pathname: string, search: string) => boolean;
}

export const DashboardSidebarContent: React.FC<{
  portalTitle: string;
  links: DashboardNavLink[];
  onCloseDrawer?: () => void;
}> = ({ portalTitle, links, onCloseDrawer }) => {
  const location = useLocation();
  const navigate = useNavigate();
  const { logout } = useBookingContext();

  return (
    <div className="w-[252px] overflow-y-auto bg-[var(--sidebar)] text-[var(--lb-text)] h-full flex flex-col justify-between p-4 border-r border-[var(--lb-border)] select-none">
      <div>
        <div className="flex items-center justify-between px-1 pb-4 border-b border-[var(--lb-border)] mb-4">
          <Link
            to="/"
            onClick={onCloseDrawer}
            className="flex items-center gap-2 min-w-0"
          >
            <Logo size="sm" />
          </Link>
          {onCloseDrawer && (
            <button
              type="button"
              onClick={onCloseDrawer}
              aria-label="Đóng"
              className="xl:hidden p-1.5 rounded-full bg-[var(--lb-surface-2)] text-[var(--lb-text)] cursor-pointer"
            >
              <X className="w-5 h-5" aria-hidden="true" />
            </button>
          )}
        </div>

        <p className="px-3 pb-3 text-label font-bold text-muted">{portalTitle}</p>
        <nav className="space-y-1">
          {links.map((link) => {
            const isActive = link.isActive
              ? link.isActive(location.pathname, location.search)
              : location.pathname === link.to;
            return (
              <Link
                key={link.to}
                to={link.to}
                onClick={onCloseDrawer}
                className={clsx(
                  'flex items-center justify-between px-3 py-3 rounded-full text-nav transition-all',
                  isActive
                    ? 'bg-[var(--lb-accent)] text-[var(--lb-on-accent)] font-semibold'
                    : 'text-[var(--lb-muted)] hover:bg-[var(--lb-surface-2)] hover:text-[var(--lb-text)] font-medium'
                )}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="shrink-0">{link.icon}</span>
                  <span className="truncate">{link.label}</span>
                </div>
                {link.badge !== undefined && link.badge > 0 && (
                  <span
                    className={clsx(
                      'px-1.5 py-0.5 rounded-full text-label font-bold',
                      isActive
                        ? 'bg-[var(--lb-on-accent)] text-[var(--lb-accent-text)]'
                        : 'bg-[var(--lb-accent)] text-[var(--lb-on-accent)]'
                    )}
                  >
                    {link.badge}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="border-t border-[var(--lb-border)] pt-3 space-y-1 text-label">
        <button
          type="button"
          onClick={() => {
            onCloseDrawer?.();
            navigate('/');
          }}
          className="w-full text-left px-3 py-2 rounded-[10px] text-[var(--lb-text)] hover:bg-[var(--lb-surface-2)] font-medium cursor-pointer"
        >
          Về Trang chủ
        </button>
        <button
          type="button"
          onClick={() => {
            onCloseDrawer?.();
            logout();
            navigate('/dang-nhap');
          }}
          className="w-full text-left px-3 py-2 rounded-[10px] text-[var(--lb-error)] hover:bg-[var(--lb-surface-2)] font-medium cursor-pointer"
        >
          <LogOut size={20} aria-hidden="true" className="inline-block align-middle shrink-0" /> Đăng xuất
        </button>
      </div>
    </div>
  );
};
