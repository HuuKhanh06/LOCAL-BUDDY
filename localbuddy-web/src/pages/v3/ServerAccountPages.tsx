import { useEffect, useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Button } from '../../components/ui/Button';
import { Input, Textarea } from '../../components/ui/Input';
import { Modal } from '../../components/ui/Modal';
import { EmptyState, ErrorState, LoadingState } from '../../components/common/GuideCard';
import {
  advanceV3Booking, confirmV3Cancellation, getCurrentAccount, getV3Bookings, previewV3Cancellation,
  respondV3Booking, signInV3, signOutV3, submitV3Review,
  type AccountBooking, type CancellationQuote, type CurrentAccount,
} from '../../lib/supabaseV3';
import { formatMoney } from '../../utils/money';
import { formatDateTime } from '../../utils/time';
import { useV3SessionRevision } from './useV3SessionRevision';
import { ServerComplaintButton, ServerComplaintDetailsButton } from './ServerDisputesPage';

export const ServerSignInPage = ({ adminPortal = false }: { adminPortal?: boolean }) => {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { t } = useTranslation();
  const [submitting, setSubmitting] = useState(false);
  const [failed, setFailed] = useState(false);
  const nextPath = params.get('returnTo');

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;
    const fields = new FormData(event.currentTarget);
    setSubmitting(true);
    setFailed(false);
    try {
      const account = await signInV3(String(fields.get('identifier') ?? ''), String(fields.get('password') ?? ''), adminPortal);
      if (!account) {
        setFailed(true);
        return;
      }
      const bookingPath = nextPath && /^\/guides\/[\w-]+(?:\?[^#\\]*)?$/.test(nextPath) ? nextPath : null;
      navigate(account.role === 'TOURIST' && bookingPath ? bookingPath : '/tai-khoan', { replace: true });
    } catch {
      setFailed(true);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="mx-auto my-8 max-w-md space-y-5 px-4">
      <h1 className="text-page font-bold">{adminPortal ? 'Đăng nhập quản trị viên' : 'Đăng nhập hệ thống'}</h1>
      <form className="space-y-4" onSubmit={event => void submit(event)}>
        <Input name="identifier" label="Email hoặc số điện thoại" autoComplete="username" autoCapitalize="none" spellCheck={false} maxLength={254} required disabled={submitting} />
        <Input type="password" name="password" label="Mật khẩu" autoComplete="current-password" required disabled={submitting} />
        {failed && <p role="alert" className="text-danger">{t('msg_invalid_login')}</p>}
        <Button type="submit" isLoading={submitting}>{t('common_login')}</Button>
      </form>
      {!adminPortal && (
        <div className="flex flex-wrap gap-4">
          <Link to="/dang-ky" className="underline">{t('common_register')}</Link>
          <Link to="/quen-mat-khau" className="underline">Quên mật khẩu?</Link>
        </div>
      )}
    </section>
  );
};

const ServerCancellationButton = ({ id, onComplete }: { id: string; onComplete: () => void }) => {
  const { t } = useTranslation();
  const [quote, setQuote] = useState<CancellationQuote | null>(null);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [changed, setChanged] = useState(false);

  async function openPreview() {
    if (busy) return;
    setFailed(false);
    setChanged(false);
    setReason('');
    setBusy(true);
    try {
      setQuote(await previewV3Cancellation(id));
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  async function cancel(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || !quote || !reason.trim()) return;
    setFailed(false);
    setBusy(true);
    try {
      const confirmed = await confirmV3Cancellation(id, reason.trim(), quote);
      if (confirmed) {
        setQuote(null);
        onComplete();
      } else {
        setChanged(true);
        setQuote(null);
        setQuote(await previewV3Cancellation(id));
      }
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <Button variant="outline" type="button" isLoading={busy && !quote} onClick={() => void openPreview()}>Hủy đơn</Button>
      {!quote && failed && <p role="alert" className="text-danger">{t('msg_update_failed')}</p>}
      {quote && <Modal isOpen onClose={() => { if (!busy) setQuote(null); }} title="Xác nhận hủy">
        <form className="space-y-3" onSubmit={event => void cancel(event)}>
          <p>{`Còn ${quote.hours_left} giờ`}</p>
          <p>Tiền phạt: {formatMoney(quote.penalty_amount)}</p>
          <p>Tiền hoàn: {formatMoney(quote.refund_amount)}</p>
          {quote.violation_warning && <p>Việc hủy đơn này được ghi nhận là một vi phạm.</p>}
          {changed && <p role="status">Số tiền đã thay đổi. Kiểm tra lại trước khi xác nhận.</p>}
          <Input label="Lý do hủy" value={reason} onChange={event => setReason(event.target.value)} maxLength={500} required disabled={busy} />
          {failed && <p role="alert" className="text-danger">{t('msg_update_failed')}</p>}
          <Button variant="danger" type="submit" isLoading={busy}>Xác nhận hủy</Button>
        </form>
      </Modal>}
    </div>
  );
};

const ServerReviewButton = ({ id, onComplete }: { id: string; onComplete: () => void }) => {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const fields = new FormData(event.currentTarget);
    const rating = Number(fields.get('rating'));
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) return;
    setBusy(true);
    setFailed(false);
    try {
      await submitV3Review(id, rating, String(fields.get('comment') ?? ''));
      setOpen(false);
      onComplete();
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <Button variant="outline" type="button" onClick={() => { setFailed(false); setOpen(true); }}>Gửi đánh giá xác thực</Button>
      {open && <Modal isOpen onClose={() => { if (!busy) setOpen(false); }} title="Đánh giá xác thực">
        <form className="space-y-3" onSubmit={event => void submit(event)}>
          <label className="grid gap-1">Chọn từ 1 đến 5 sao
            <select name="rating" defaultValue="" required disabled={busy} className="rounded-xl border border-line bg-surface px-3 py-2">
              <option value="" disabled>Chọn từ 1 đến 5 sao</option>
              {[1, 2, 3, 4, 5].map(rating => <option key={rating} value={rating}>{rating}/5</option>)}
            </select>
          </label>
          <Textarea name="comment" label="Nhận xét (không bắt buộc)" maxLength={1000} disabled={busy} />
          {failed && <p role="alert" className="text-danger">{t('msg_update_failed')}</p>}
          <Button type="submit" isLoading={busy}>Gửi đánh giá xác thực</Button>
        </form>
      </Modal>}
    </div>
  );
};

const BookingRow = ({ item, current, onUpdate }: {
  item: AccountBooking;
  current: CurrentAccount;
  onUpdate: () => void;
}) => {
  const { t } = useTranslation();
  const [busy, setBusy] = useState(false);
  const [rejecting, setRejecting] = useState(false);
  const [failed, setFailed] = useState(false);
  const [cashAction, setCashAction] = useState<'choose_cash' | 'confirm_cash_received' | null>(null);
  const [now, updateNow] = useState(Date.now);
  const endTime = Date.parse(item.end_at);
  const startTime = Date.parse(item.start_at);
  const canRequest = item.status === 'CONFIRMED' && current.role === 'GUIDE' && !item.completion_requested_at;
  const complaintTime = current.role === 'TOURIST' ? endTime + 48 * 3_600_000 : Infinity;
  const isParty = current.role !== 'ADMIN';
  const complaintDeadline = Date.parse(item.tourist_deadline ?? '') || Infinity;
  const canFileComplaint = isParty && item.status === 'CONFIRMED'
    && (item.completion_requested_at ? now < complaintDeadline : now >= complaintTime);

  useEffect(() => {
    if (!isParty) return;
    const next = [startTime, canRequest ? endTime : Infinity, complaintTime, complaintDeadline]
      .filter(time => Number.isFinite(time) && time > now).sort((a, b) => a - b)[0];
    if (next === undefined) return;
    const timeout = window.setTimeout(() => updateNow(Date.now()), Math.min(next - now, 2_147_483_647));
    return () => window.clearTimeout(timeout);
  }, [canRequest, complaintDeadline, complaintTime, endTime, isParty, now, startTime]);

  async function advance(action: Parameters<typeof advanceV3Booking>[1]) {
    if (busy) return;
    setFailed(false);
    setBusy(true);
    try {
      await advanceV3Booking(item.id, action);
      setCashAction(null);
      onUpdate();
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  async function respond(accept: boolean, reason?: string) {
    if (busy) return;
    setFailed(false);
    setBusy(true);
    try {
      await respondV3Booking(item.id, accept, reason);
      setRejecting(false);
      onUpdate();
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <article className="rounded-2xl border border-line bg-surface p-4 space-y-2">
      <h2 className="font-bold">{item.code} · {t(`status_${item.status.toLowerCase()}`)}</h2>
      <p>{formatDateTime(item.start_at)} · {item.hours} giờ</p>
      <p>Điểm hẹn: {item.meeting_point}</p>
      {item.notes && <p>{item.notes}</p>}
      <p>{formatMoney(item.total_g)} · {t('deposit_30')} {formatMoney(item.deposit_d)}</p>
      {item.status === 'PENDING' && <p>Hạn phản hồi: {formatDateTime(item.guide_deadline)}</p>}
      {item.status === 'WAITING_PAYMENT' && (
        <>
          <p>Hạn đặt cọc: {formatDateTime(item.deposit_deadline ?? undefined)}</p>
          <p>Thanh toán trực tuyến chưa khả dụng.</p>
        </>
      )}
      {canRequest && endTime <= now && (
        <Button type="button" variant="outline" isLoading={busy} onClick={() => void advance('request_completion')}>
          Yêu cầu xác nhận hoàn thành
        </Button>
      )}
      {item.status === 'CONFIRMED' && current.role === 'TOURIST' && item.completion_requested_at && now < complaintDeadline && (
        <>
          <p>Hạn xác nhận: {formatDateTime(item.tourist_deadline ?? undefined)}</p>
          <Button type="button" isLoading={busy} onClick={() => void advance('tourist_confirm')}>Xác nhận hoàn thành</Button>
        </>
      )}
      {item.status === 'COMPLETED' && item.payment_status !== 'PAID' && (
        <p>Số tiền còn lại: {formatMoney(item.balance_b)}</p>
      )}
      {item.status === 'COMPLETED' && item.payment_status === 'DEPOSIT_PAID' && current.role === 'TOURIST' && (
        <Button variant="outline" type="button" onClick={() => setCashAction('choose_cash')}>Chọn trả tiền mặt</Button>
      )}
      {item.status === 'COMPLETED' && item.payment_status === 'RECONCILIATION_PENDING' && item.balance_method === 'CASH' && (
        current.role === 'GUIDE'
          ? <Button variant="outline" type="button" onClick={() => setCashAction('confirm_cash_received')}>Xác nhận đã nhận tiền mặt</Button>
          : <p>Đang chờ hướng dẫn viên xác nhận tiền mặt.</p>
      )}
      {item.payment_status === 'PAID' && <p>{t('payment_balance_paid')}</p>}
      {canFileComplaint && !item.has_complaint && <ServerComplaintButton booking={item.id} owner={current.id} onComplete={onUpdate} />}
      {isParty && item.has_complaint && <ServerComplaintDetailsButton booking={item.id} />}
      {current.role === 'TOURIST' && item.status === 'COMPLETED' && item.payment_status === 'PAID' && (
        item.has_review ? <p>Đánh giá của bạn đã được gửi.</p> : <ServerReviewButton id={item.id} onComplete={onUpdate} />
      )}
      {cashAction && <Modal isOpen onClose={() => { if (!busy) setCashAction(null); }} title="Thanh toán tiền mặt">
        <div className="space-y-3">
          <p>{cashAction === 'choose_cash'
            ? 'Xác nhận trả khoản còn lại trực tiếp cho hướng dẫn viên.'
            : 'Chỉ xác nhận sau khi đã nhận đủ số tiền này.'}</p>
          <p className="font-bold">{formatMoney(item.balance_b)}</p>
          {failed && <p role="alert" className="text-danger">{t('msg_update_failed')}</p>}
          <Button type="button" isLoading={busy} onClick={() => void advance(cashAction)}>{t('common_confirm')}</Button>
        </div>
      </Modal>}
      {current.role === 'GUIDE' && item.status === 'PENDING' && (
        <div className="flex flex-wrap gap-2">
          <Button type="button" isLoading={busy} onClick={() => void respond(true)}>Chấp nhận</Button>
          <Button type="button" variant="outline" disabled={busy} onClick={() => setRejecting(!rejecting)}>Từ chối</Button>
        </div>
      )}
      {rejecting && (
        <form className="space-y-2" onSubmit={event => {
          event.preventDefault();
          const reason = String(new FormData(event.currentTarget).get('reason') ?? '').trim();
          if (reason) void respond(false, reason);
        }}>
          <Input name="reason" label="Lý do từ chối" required maxLength={300} disabled={busy} />
          <Button type="submit" variant="danger" isLoading={busy}>Xác nhận từ chối</Button>
        </form>
      )}
      {failed && <p role="alert" className="text-danger">{t('msg_update_failed')}</p>}
      {current.role !== 'ADMIN' && startTime > now && ['PENDING', 'WAITING_PAYMENT', 'CONFIRMED'].includes(item.status) && (
        <ServerCancellationButton id={item.id} onComplete={onUpdate} />
      )}
    </article>
  );
};

export const ServerAccountPage = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { id: bookingId } = useParams();
  const [data, setData] = useState<{ revision: number; bookingId?: string; account: CurrentAccount | null; items: AccountBooking[]; total: number }>();
  const revision = useV3SessionRevision();
  const [page, setPage] = useState(1);
  const [version, setVersion] = useState(0);
  const [failed, setFailed] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const expectedRole = pathname.startsWith('/admin/') ? 'ADMIN' : pathname.startsWith('/guide/')
    ? 'GUIDE' : pathname.startsWith('/don-cua-toi') ? 'TOURIST' : null;

  useEffect(() => {
    let current = true;
    getCurrentAccount().then(async user => {
      if (!current) return;
      const result = user && (!expectedRole || user.role === expectedRole)
        ? await getV3Bookings(user.role, bookingId ? 1 : page, bookingId) : { items: [], total: 0 };
      if (current) setData({ revision, bookingId, account: user, ...result });
    }).catch(() => {
      if (current) setFailed(true);
    });
    return () => { current = false; };
  }, [expectedRole, page, version, revision, bookingId]);

  async function logout() {
    setSigningOut(true);
    try {
      await signOutV3();
      navigate(expectedRole === 'ADMIN' ? '/admin/dang-nhap' : '/dang-nhap', { replace: true });
    } catch {
      setFailed(true);
    } finally {
      setSigningOut(false);
    }
  }

  if (failed) return <ErrorState message={t('msg_update_failed')} onRetry={() => {
    setFailed(false);
    setVersion(value => value + 1);
  }} />;
  if (data?.revision !== revision || data.bookingId !== bookingId) return <LoadingState />;
  const { account, items, total } = data;
  if (!account) return (
    <section className="mx-auto max-w-xl space-y-3 p-6">
      <h1 className="text-page font-bold">{t('common_login')}</h1>
      <Link className="underline" to={expectedRole === 'ADMIN' ? '/admin/dang-nhap' : '/dang-nhap'}>{t('common_login')}</Link>
    </section>
  );
  if (expectedRole && expectedRole !== account.role) return (
    <section className="mx-auto max-w-xl space-y-3 p-6">
      <h1 className="text-page font-bold">Bạn không có quyền truy cập trang này</h1>
      <Link className="underline" to="/tai-khoan">Tài khoản</Link>
    </section>
  );

  return (
    <section className="mx-auto max-w-3xl space-y-4 p-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-page font-bold">{account.full_name}</h1>
          <p>{t(`role_${account.role.toLowerCase()}`)}</p>
        </div>
        <Button variant="outline" type="button" isLoading={signingOut} onClick={() => void logout()}>{t('common_logout')}</Button>
      </div>
      <Link className="underline" to={account.role === 'ADMIN' ? '/admin/thong-bao' : account.role === 'GUIDE' ? '/guide/thong-bao' : '/thong-bao'}>Thông báo</Link>
      {account.role !== 'TOURIST' && (
        <nav className="flex flex-wrap gap-4">
          <Link className="underline" to={account.role === 'ADMIN' ? '/admin/kyc' : '/guide/kyc'}>Hồ sơ KYC</Link>
          <Link className="underline" to={account.role === 'ADMIN' ? '/admin/rut-tien' : '/guide/vi'}>{t('nav_wallet')}</Link>
          {account.role === 'GUIDE' && <>
            <Link className="underline" to="/guide/ho-so">Hồ sơ &amp; giá</Link>
            <Link className="underline" to="/guide/lich-ranh">Lịch rảnh</Link>
          </>}
          {account.role === 'ADMIN' && <>
            <Link className="underline" to="/admin/tranh-chap">Tranh chấp</Link>
            <Link className="underline" to="/admin/tai-khoan">Quản lý tài khoản</Link>
            <Link className="underline" to="/admin/phi-san">Phí sàn</Link>
            <Link className="underline" to="/admin/bao-cao">Báo cáo</Link>
          </>}
        </nav>
      )}
      {items.length === 0
        ? <EmptyState title="Chưa có đơn đặt lịch" />
        : items.map(item => <BookingRow key={`${account.id}:${item.id}`} item={item} current={account} onUpdate={() => setVersion(value => value + 1)} />)}
      {total > 12 && (
        <div className="flex gap-2">
          <Button variant="outline" disabled={page <= 1} onClick={() => setPage(value => value - 1)}>Trang trước</Button>
          <Button variant="outline" disabled={page * 12 >= total} onClick={() => setPage(value => value + 1)}>Trang sau</Button>
        </div>
      )}
    </section>
  );
};
