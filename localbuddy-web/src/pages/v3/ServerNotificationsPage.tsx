import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { EmptyState, ErrorState, LoadingState } from '../../components/common/GuideCard';
import { Button } from '../../components/ui/Button';
import { getCurrentAccount, getNotices, readNotice, type AccountRole, type CurrentAccount, type ServerNotice } from '../../lib/supabaseV3';
import { formatDateTime } from '../../utils/time';
import { useV3SessionRevision } from './useV3SessionRevision';

const events: Record<string, { label: string }> = {
  BOOKING_NEW: { label: 'Có yêu cầu đặt lịch mới' },
  BOOKING_ACCEPTED: { label: 'Hướng dẫn viên đã nhận đơn' },
  BOOKING_CANCELLED: { label: 'Đơn đã hủy' },
  BOOKING_CONFIRMED: { label: 'Đã xác nhận đặt lịch' },
  BOOKING_COMPLETED: { label: 'Đơn hoàn tất' },
  COMPLETION_REQUESTED: { label: 'Hướng dẫn viên đề nghị xác nhận hoàn thành' },
  BALANCE_REMINDER: { label: 'Nhắc thanh toán số tiền còn lại' },
  BALANCE_CASH_CHOSEN: { label: 'Du khách chọn thanh toán tiền mặt' },
  BALANCE_PAID: { label: 'Đã thanh toán số tiền còn lại' },
  BALANCE_FAILED: { label: 'Thanh toán chưa thành công' },
  REFUND_DONE: { label: 'Đã hoàn tiền' },
  REFUND_FAILED: { label: 'Hoàn tiền cần đối soát' },
  LATE_DEPOSIT_REFUND: { label: 'Tiền cọc đến sau hạn' },
  PAYMENT_FLAGGED: { label: 'Giao dịch cần đối soát' },
  COMPLAINT_FILED: { label: 'Đã tiếp nhận khiếu nại' },
  DISPUTE_RESOLVED: { label: 'Đã xử lý tranh chấp' },
  GUIDE_VIOLATION_FLAG: { label: 'Hướng dẫn viên cần được rà soát' },
  PAYOUT_REQUESTED: { label: 'Có yêu cầu rút tiền' },
  PAYOUT_APPROVED: { label: 'Đã duyệt yêu cầu rút tiền' },
  PAYOUT_REJECTED: { label: 'Đã từ chối yêu cầu rút tiền' },
  PAYOUT_TRANSFERRED: { label: 'Đã chuyển tiền rút' },
  KYC_SUBMITTED: { label: 'Có hồ sơ xác minh mới' },
  KYC_RESULT: { label: 'Có kết quả xét duyệt hồ sơ' },
  KYC_REVOKED: { label: 'Đã thu hồi xác minh' },
  ACCOUNT_STATUS: { label: 'Trạng thái tài khoản đã thay đổi' },
};

function destination(item: ServerNotice, role: AccountRole) {
  if (item.booking_id) return '/don/' + item.booking_id;
  if (item.type.startsWith('KYC_')) return role === 'ADMIN' ? '/admin/kyc' : '/guide/kyc';
  if (item.type.startsWith('PAYOUT_')) return role === 'ADMIN' ? '/admin/rut-tien' : '/guide/vi';
  return '/tai-khoan';
}

export function ServerNotificationsPage({ role }: { role: AccountRole }) {
  const { t } = useTranslation();
  const revision = useV3SessionRevision();
  const [page, setPage] = useState(1);
  const [version, setVersion] = useState(0);
  const [failed, setFailed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [data, setData] = useState<{
    revision: number; role: AccountRole; page: number; account: CurrentAccount | null; items: ServerNotice[]; total: number;
  }>();
  useEffect(() => {
    let active = true;
    getCurrentAccount().then(async account => {
      const result = account?.role === role ? await getNotices(account.id, page) : { items: [], total: 0 };
      if (active) setData({ revision, role, page, account, ...result });
    }).catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, [role, page, revision, version]);

  async function markRead(id: number) {
    if (saving) return;
    setSaving(true);
    try {
      await readNotice(id);
      setVersion(value => value + 1);
    } catch { setFailed(true); } finally { setSaving(false); }
  }
  if (failed) return <ErrorState message={t('msg_update_failed')} onRetry={() => { setFailed(false); setVersion(v => v + 1); }} />;
  if (data?.revision !== revision || data.role !== role || data.page !== page) return <LoadingState />;
  if (!data.account) return <Link className="block p-5 underline" to={role === 'ADMIN' ? '/admin/dang-nhap' : '/dang-nhap'}>{t('common_login')}</Link>;
  if (data.account.role !== role) return <p className="p-5">Bạn không có quyền truy cập trang này</p>;
  return <section className="mx-auto max-w-3xl space-y-3 p-5">
    <h1 className="text-page font-bold">Thông báo</h1>
    <Link className="underline" to="/tai-khoan">Tài khoản</Link>
    {!data.items.length && <EmptyState title="Chưa có thông báo" />}
    {data.items.map(item => {
      const label = events[item.type]?.label ?? t('ui:Thông báo', { defaultValue: 'Thông báo' });
      return <article key={item.id} className="space-y-2 rounded-xl border border-line p-4">
        <Link className={item.read_at ? 'underline' : 'font-bold underline'} to={destination(item, role)}>
          {t(label, { ns: 'ui', defaultValue: label })}
        </Link>
        <p><time dateTime={item.created_at}>{formatDateTime(item.created_at)}</time></p>
        {!item.read_at && <Button variant="outline" disabled={saving} onClick={() => void markRead(item.id)}>Đánh dấu đã đọc</Button>}
      </article>;
    })}
    {data.total > 20 && <div className="flex gap-2">
      <Button disabled={page === 1} variant="outline" onClick={() => setPage(page - 1)}>Trang trước</Button>
      <Button disabled={page * 20 >= data.total} variant="outline" onClick={() => setPage(page + 1)}>Trang sau</Button>
    </div>}
  </section>;
}
