import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Modal } from '../../components/ui/Modal';
import { EmptyState, ErrorState, LoadingState } from '../../components/common/GuideCard';
import { getCurrentAccount, getV3Payouts, requestV3Payout, reviewV3Payout, type CurrentAccount, type V3Payout } from '../../lib/supabaseV3';
import { formatMoney } from '../../utils/money';
import { useV3SessionRevision } from './useV3SessionRevision';

const PayoutForm = ({ available, refresh }: { available: number; refresh: () => void }) => {
  const { t } = useTranslation();
  const retry = useRef<{ signature: string; key: string } | undefined>(undefined);
  const [working, setWorking] = useState(false);
  const [failed, setFailed] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (working) return;
    const form = event.currentTarget;
    const fields = new FormData(form);
    const amount = Number(fields.get('amount'));
    const bank = String(fields.get('bank')).trim();
    const account = String(fields.get('account')).trim();
    const holder = String(fields.get('holder')).trim();
    if (!Number.isSafeInteger(amount) || amount < 200_000 || amount > available || !bank || !account || !holder) {
      setFailed(true);
      return;
    }
    const signature = JSON.stringify([amount, bank, account, holder]);
    const receipt = retry.current?.signature === signature ? retry.current : { signature, key: crypto.randomUUID() };
    retry.current = receipt;
    setWorking(true);
    setFailed(false);
    try {
      await requestV3Payout({ requestId: receipt.key, amount, bank, account, holder });
      retry.current = undefined;
      form.reset();
      refresh();
    } catch {
      setFailed(true);
    } finally {
      setWorking(false);
    }
  }

  return (
    <form className="space-y-3 rounded-2xl border border-line bg-surface p-4" onSubmit={event => void submit(event)}>
      <p>Số dư khả dụng: {formatMoney(available)}</p>
      <Input label="Số tiền rút" name="amount" type="number" min={200000} max={available} step={1} required disabled={working} />
      <Input label="Ngân hàng" name="bank" required disabled={working} />
      <Input label="Số tài khoản" name="account" required disabled={working} />
      <Input label="Chủ tài khoản" name="holder" required disabled={working} />
      {failed && <p role="alert" className="text-danger">{t('msg_update_failed')}</p>}
      <Button type="submit" isLoading={working} disabled={available < 200_000}>Gửi yêu cầu rút tiền</Button>
    </form>
  );
};

const PayoutDecision = ({ item, refresh }: { item: V3Payout; refresh: () => void }) => {
  const { t } = useTranslation();
  const [action, setAction] = useState<'approve' | 'reject' | 'complete' | null>(null);
  const [reason, setReason] = useState('');
  const [working, setWorking] = useState(false);
  const [failed, setFailed] = useState(false);

  async function confirm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!action || working || (action === 'reject' && !reason.trim())) return;
    setWorking(true);
    setFailed(false);
    try {
      await reviewV3Payout(item.id, action, reason.trim());
      setAction(null);
      refresh();
    } catch {
      setFailed(true);
    } finally {
      setWorking(false);
    }
  }

  function open(next: NonNullable<typeof action>) {
    setReason('');
    setFailed(false);
    setAction(next);
  }

  return (
    <div className="flex flex-wrap gap-2">
      {item.status === 'PENDING' && <Button type="button" onClick={() => open('approve')}>Phê duyệt</Button>}
      {item.status === 'APPROVED' && <Button type="button" onClick={() => open('complete')}>Đánh dấu đã chuyển khoản</Button>}
      {['PENDING', 'APPROVED'].includes(item.status) && <Button type="button" variant="outline" onClick={() => open('reject')}>Từ chối</Button>}
      {action && <Modal isOpen title={action === 'complete' ? 'Xác nhận đã chuyển khoản'
        : action === 'reject' ? 'Xác nhận từ chối' : 'Phê duyệt yêu cầu rút tiền'} onClose={() => { if (!working) setAction(null); }}>
        <form className="space-y-3" onSubmit={event => void confirm(event)}>
          <p>{formatMoney(item.amount)} · {item.bank_name}</p>
          <p>{item.account_holder} · {item.bank_account}</p>
          {action === 'complete' && <p>Chỉ xác nhận sau khi đã chuyển khoản thực tế.</p>}
          {action === 'reject' && <Input label="Lý do từ chối" value={reason} onChange={event => setReason(event.target.value)} required disabled={working} />}
          {failed && <p role="alert" className="text-danger">{t('msg_update_failed')}</p>}
          <Button type="submit" variant={action === 'reject' ? 'danger' : 'primary'} isLoading={working}>{t('common_confirm')}</Button>
        </form>
      </Modal>}
    </div>
  );
};

export const ServerPayoutPage = () => {
  const location = useLocation();
  const { t } = useTranslation();
  const role = location.pathname.startsWith('/admin/') ? 'ADMIN' : 'GUIDE';
  const revision = useV3SessionRevision();
  const [version, setVersion] = useState(0);
  const [page, setPage] = useState(1);
  const [failed, setFailed] = useState(false);
  const [data, setData] = useState<{ revision: number; user: CurrentAccount | null; items: V3Payout[]; total: number; available: number }>();
  const refresh = () => setVersion(value => value + 1);

  useEffect(() => {
    let current = true;
    getCurrentAccount().then(async user => {
      if (!current) return;
      const result = user?.role === role ? await getV3Payouts(user, page) : { items: [], total: 0, available: 0 };
      if (current) setData({ revision, user, ...result });
    }).catch(() => { if (current) setFailed(true); });
    return () => { current = false; };
  }, [role, revision, version, page]);

  if (failed) return <ErrorState message={t('msg_update_failed')} onRetry={() => { setFailed(false); refresh(); }} />;
  if (data?.revision !== revision) return <LoadingState />;
  if (!data.user) return <Link className="block p-6 underline" to={role === 'ADMIN' ? '/admin/dang-nhap' : '/dang-nhap'}>{t('common_login')}</Link>;
  if (data.user.role !== role) return <p className="p-6">Bạn không có quyền truy cập trang này</p>;

  return (
    <section className="mx-auto max-w-3xl space-y-4 p-5">
      <h1 className="text-page font-bold">{t('nav_wallet')}</h1>
      <Link className="underline" to="/tai-khoan">Tài khoản</Link>
      {role === 'GUIDE' && <PayoutForm available={data.available} refresh={refresh} />}
      {!data.items.length && <EmptyState title="Chưa có yêu cầu rút tiền" />}
      {data.items.map(item => (
        <article key={item.id} className="space-y-2 rounded-2xl border border-line bg-surface p-4">
          <h2 className="font-bold">#{item.id} · {formatMoney(item.amount)}</h2>
          <p>{item.status === 'PENDING' ? 'Chờ duyệt' : item.status === 'APPROVED' ? 'Đã duyệt' : item.status === 'TRANSFERRED' ? 'Đã chuyển khoản' : 'Từ chối'}</p>
          <p>{item.bank_name} · {item.account_holder} · {item.bank_account}</p>
          {item.reject_reason && <p>{item.reject_reason}</p>}
          {role === 'ADMIN' && <PayoutDecision item={item} refresh={refresh} />}
        </article>
      ))}
      {data.total > 12 && <div className="flex gap-2">
        <Button variant="outline" disabled={page <= 1} onClick={() => setPage(value => value - 1)}>Trang trước</Button>
        <Button variant="outline" disabled={page * 12 >= data.total} onClick={() => setPage(value => value + 1)}>Trang sau</Button>
      </div>}
    </section>
  );
};
