import { CreditCard, Scale, Wallet, IdCard, Bell, Check } from 'lucide-react';
// pages/tourist/NotificationsPage.tsx (UC.05: Trung tâm thông báo hệ thống)
import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useBookingContext } from '../../context/BookingContext';
import { Button } from '../../components/ui/Button';
import { EmptyState } from '../../components/common/GuideCard';
import { formatDateTime } from '../../utils/time';
import { renderNotificationText } from '../../utils/notificationText';
import { useLocalBuddyText as useNotificationTranslation } from '../../i18n/uiText';

export const NotificationsPage: React.FC = () => {
  const navigate = useNavigate();
  const { text } = useNotificationTranslation();
  const {
    notifications,
    currentUser,
    markNotificationAsRead,
    markAllNotificationsAsRead,
  } = useBookingContext();

  const isMatchUser = (n: { userId?: string; type?: string }) => {
    if (!currentUser) return true;
    if (currentUser.role === 'admin') {
      return n.userId === currentUser.id || n.userId === 'u-admin-1' || n.type === 'BOOKING';
    }
    return n.userId === currentUser.id;
  };

  const userNotifs = notifications.filter(isMatchUser);
  const unreadCount = userNotifs.filter((n) => !n.isRead).length;

  return (
    <div className="max-w-3xl mx-auto py-4 space-y-6">
      <div className="bg-surface border border-line rounded-[20px] p-6 flex items-center justify-between flex-wrap gap-4 shadow-xs">
        <div>
          <span className="text-label font-bold uppercase tracking-wider text-primary-dark">
            Hệ thống thông báo thời gian thực
          </span>
          <h1 className="  font-extrabold text-ink mt-1 text-page">
            Trung tâm thông báo ({userNotifs.length})
          </h1>
          <p className="text-body text-muted mt-1">
            Cập nhật trạng thái đặt lịch, hạn phản hồi 24h, giữ chỗ 15 phút và biến động ví
          </p>
        </div>

        {unreadCount > 0 && (
          <Button
            variant="primary"
            size="sm"
            onClick={() => markAllNotificationsAsRead()}
          >
            <Check size={20} aria-hidden="true" className="inline-block align-middle shrink-0" /> Đánh dấu đã đọc tất cả ({unreadCount})
          </Button>
        )}
      </div>

      {userNotifs.length === 0 ? (
        <EmptyState
          title="Bạn chưa có thông báo mới"
          description="Mọi biến động về đơn đặt lịch, tin nhắn và thanh toán sẽ xuất hiện tại đây."
          actionText="Khám phá Hướng dẫn viên Đà Nẵng"
          onAction={() => navigate('/guides')}
        />
      ) : (
        <div className="space-y-3">
          {userNotifs.map((n) => (
            <button
              key={n.id}
              type="button"
              onClick={() => {
                markNotificationAsRead(n.id);
                if (n.actionUrl) navigate(n.actionUrl);
                else if (n.bookingId) navigate(`/don/${n.bookingId}`);
              }}
              className={`w-full text-start p-5 rounded-[16px] border transition-all cursor-pointer flex items-start justify-between gap-4 focus-visible:outline-2 focus-visible:outline-offset-2 ${
                n.isRead
                  ? 'bg-surface border-line text-muted hover:border-primary/40'
                  : 'bg-surface-soft border-primary/40 text-ink shadow-xs hover:border-primary'
              }`}
            >
              <span className="flex items-start gap-3.5">
                <span className="w-10 h-10 rounded-full bg-bg text-ink flex items-center justify-center text-lg shrink-0">
                  {n.type === 'PAYMENT'
                    ? <CreditCard size={20} aria-hidden="true" className="inline-block align-middle shrink-0" />
                    : n.type === 'DISPUTE'
                    ? <Scale size={20} aria-hidden="true" className="inline-block align-middle shrink-0" />
                    : n.type === 'WALLET'
                    ? <Wallet size={20} aria-hidden="true" className="inline-block align-middle shrink-0" />
                    : n.type === 'KYC'
                    ? <IdCard size={20} aria-hidden="true" className="inline-block align-middle shrink-0" />
                    : <Bell size={20} aria-hidden="true" className="inline-block align-middle shrink-0" />}
                </span>
                <span className="space-y-1">
                  <span className="block font-bold text-ink text-card">
                    {renderNotificationText(n.title, text) || 'Thông báo hệ thống'}
                  </span>
                  <span className="block text-body text-muted leading-relaxed">{renderNotificationText(n.content, text)}</span>
                  <span className="text-label text-muted block pt-1">
                    {formatDateTime(n.createdAt)}
                  </span>
                </span>
              </span>

              {!n.isRead && (
                <span className="px-2.5 py-0.5 rounded-full bg-accent text-surface text-label font-bold shrink-0">
                  Mới
                </span>
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
