import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { EmptyState, ErrorState, LoadingState } from '../../components/common/GuideCard';
import { Button } from '../../components/ui/Button';
import { Input, Textarea } from '../../components/ui/Input';
import { Modal } from '../../components/ui/Modal';
import {
  fileV3Complaint, getCurrentAccount, getV3Complaint, getV3ComplaintQueue, getV3DisputeContext,
  getV3DisputeFileLink, isValidV3Document, resolveV3Dispute, uploadV3DisputeFile, type V3Complaint,
} from '../../lib/supabaseV3';
import { formatMoney } from '../../utils/money';
import { formatDateTime } from '../../utils/time';
import { useV3SessionRevision } from './useV3SessionRevision';

export const ServerComplaintButton = ({ booking, owner, onComplete }: {
  booking: string; owner: string; onComplete: () => void;
}) => {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [invalidFiles, setInvalidFiles] = useState(false);
  const uploads = useRef<{ file: File; path?: string }[]>([]);

  function close() {
    if (busy) return;
    uploads.current = [];
    setFailed(false);
    setInvalidFiles(false);
    setOpen(false);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || invalidFiles) return;
    const fields = new FormData(event.currentTarget);
    const reason = String(fields.get('reason') ?? '').trim();
    const description = String(fields.get('description') ?? '').trim();
    if (!reason || !description) return;
    setBusy(true);
    setFailed(false);
    try {
      const existing = await getV3Complaint(booking);
      if (!existing) {
        const paths: string[] = [];
        for (const upload of uploads.current) {
          upload.path ??= await uploadV3DisputeFile(owner, booking, upload.file);
          paths.push(upload.path);
        }
        await fileV3Complaint(booking, reason, description, paths);
      }
      uploads.current = [];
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
      <Button variant="outline" type="button" onClick={() => setOpen(true)}>Gửi khiếu nại</Button>
      {open && <Modal isOpen title="Gửi khiếu nại" onClose={close}>
        <form className="space-y-3" onSubmit={event => void submit(event)}>
          <Input name="reason" label="Lý do khiếu nại" required maxLength={200} disabled={busy} />
          <Textarea name="description" label="Mô tả" required maxLength={2000} disabled={busy} />
          <Input type="file" label="Bằng chứng" multiple accept="image/jpeg,image/png,image/webp,application/pdf" disabled={busy}
            onChange={event => {
              const files = Array.from(event.target.files ?? []);
              const invalid = files.length > 5 || files.some(file => !isValidV3Document(file));
              uploads.current = invalid ? [] : files.map(file => ({ file }));
              setInvalidFiles(invalid);
            }} />
          <p>Tối đa 5 tệp ảnh hoặc PDF, mỗi tệp tối đa 5 MB.</p>
          {invalidFiles && <p role="alert" className="text-danger">{t('msg_upload_doc_failed')}</p>}
          {failed && <p role="alert" className="text-danger">{t('msg_update_failed')}</p>}
          <Button type="submit" isLoading={busy} disabled={invalidFiles}>Gửi khiếu nại</Button>
        </form>
      </Modal>}
    </div>
  );
};

const EvidenceLink = ({ file, index }: { file: V3Complaint['complaint_file'][number]; index: number }) => {
  const { t } = useTranslation();
  const [link, setLink] = useState('');
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!link) return;
    const expiry = window.setTimeout(() => setLink(''), 55_000);
    return () => window.clearTimeout(expiry);
  }, [link]);

  async function requestLink() {
    setBusy(true);
    setFailed(false);
    try {
      setLink(await getV3DisputeFileLink(file.storage_path));
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <li>
      {link ? <a href={link} target="_blank" rel="noopener noreferrer" className="underline">Mở tệp {index + 1}</a> : (
        <Button type="button" variant="outline" isLoading={busy} onClick={() => void requestLink()}>Lấy liên kết xem tệp {index + 1}</Button>
      )}
      {failed && <p role="alert" className="text-danger">{t('msg_update_failed')}</p>}
    </li>
  );
};

const ComplaintDetails = ({ item }: { item: V3Complaint }) => (
  <div className="space-y-2">
    <p className="font-semibold">{item.reason}</p>
    <p className="whitespace-pre-wrap break-words">{item.description}</p>
    {item.complaint_file.length > 0 && <ul className="flex flex-wrap gap-2">
      {item.complaint_file.map((file, index) => <EvidenceLink key={file.id} file={file} index={index} />)}
    </ul>}
    {item.status === 'RESOLVED' && <div>
      <p>{item.fault === 'GUIDE' ? 'Lỗi của hướng dẫn viên' : 'Lỗi của du khách'}</p>
      <p>Tiền cọc bị giữ: {formatMoney(item.forfeit_x ?? 0)}</p>
      {item.admin_note && <p className="whitespace-pre-wrap break-words">{item.admin_note}</p>}
    </div>}
  </div>
);

export const ServerComplaintDetailsButton = ({ booking }: { booking: string }) => {
  const { t } = useTranslation();
  const [item, setItem] = useState<V3Complaint | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  async function open() {
    setBusy(true);
    setFailed(false);
    try {
      const details = await getV3Complaint(booking);
      if (!details) throw new Error('COMPLAINT_NOT_FOUND');
      setItem(details);
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <Button type="button" variant="outline" isLoading={busy} onClick={() => void open()}>Xem khiếu nại</Button>
      {failed && <p role="alert" className="text-danger">{t('msg_update_failed')}</p>}
      {item && <Modal isOpen onClose={() => setItem(null)} title="Chi tiết khiếu nại"><ComplaintDetails item={item} /></Modal>}
    </div>
  );
};

const DisputeReview = ({ item, onComplete }: { item: V3Complaint; onComplete: () => void }) => {
  const { t } = useTranslation();
  const [context, setContext] = useState<Awaited<ReturnType<typeof getV3DisputeContext>> | null>(null);
  const [fault, setFault] = useState<'GUIDE' | 'TOURIST'>('GUIDE');
  const [decision, setDecision] = useState<{ forfeit: number; note: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  async function load() {
    setBusy(true);
    setFailed(false);
    try {
      setContext(await getV3DisputeContext(item.booking_id));
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  async function resolve() {
    if (!decision || busy) return;
    setBusy(true);
    setFailed(false);
    try {
      await resolveV3Dispute(item.id, fault, decision.forfeit, decision.note);
      setDecision(null);
      onComplete();
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <article className="space-y-3 rounded-2xl border border-line bg-surface p-4">
      <ComplaintDetails item={item} />
      {!context ? <Button variant="outline" type="button" isLoading={busy} onClick={() => void load()}>Xem hồ sơ đặt lịch</Button> : (
        <div className="space-y-3">
          <p className="font-bold">{context.summary.code}</p>
          <p>Tiền đặt cọc: {formatMoney(context.summary.deposit_d)}</p>
          {context.agreement && <details>
            <summary>Thỏa thuận dịch vụ</summary>
            <div className="break-words">
              <p>{formatDateTime(context.agreement.start_at)} – {formatDateTime(context.agreement.end_at)}</p>
              <p>Điểm hẹn: {context.agreement.meeting_point}</p>
              <p>{context.agreement.notes}</p>
              <p>{t('role_tourist')} · {context.agreement.tourist.name} · {context.agreement.tourist.email} {context.agreement.tourist.phone}</p>
              <p>{t('role_guide')} · {context.agreement.guide.name} · {context.agreement.guide.email} {context.agreement.guide.phone}</p>
              <p>{formatMoney(context.agreement.total)} · {t('deposit_30')} {formatMoney(context.agreement.deposit)}</p>
              <p>Số tiền còn lại: {formatMoney(context.agreement.balance)}</p>
            </div>
          </details>}
          <details><summary>Nhật ký</summary><ul>{context.log.map(entry => <li key={entry.id}>{formatDateTime(entry.created_at)} · {entry.action}</li>)}</ul></details>
          <details><summary>Giao dịch</summary><ul>{context.payments.map(entry => (
            <li key={entry.id}>{formatDateTime(entry.created_at)} · {entry.kind} · {entry.status} · {formatMoney(entry.amount)}</li>
          ))}</ul></details>
          {item.status === 'OPEN' && <form className="space-y-3" onSubmit={event => {
            event.preventDefault();
            const fields = new FormData(event.currentTarget);
            const forfeit = fault === 'GUIDE' ? 0 : Number(fields.get('forfeit'));
            const note = String(fields.get('note') ?? '').trim();
            if (note && Number.isSafeInteger(forfeit) && forfeit >= 0 && forfeit <= context.summary.deposit_d) setDecision({ forfeit, note });
          }}>
            <label className="grid gap-1">Bên chịu trách nhiệm
              <select className="rounded-xl border border-line bg-surface px-3 py-2" value={fault}
                onChange={event => setFault(event.target.value === 'TOURIST' ? 'TOURIST' : 'GUIDE')}>
                <option value="GUIDE">Lỗi của hướng dẫn viên</option>
                <option value="TOURIST">Lỗi của du khách</option>
              </select>
            </label>
            {fault === 'TOURIST' && <Input type="number" name="forfeit" label="Tiền cọc bị giữ" min={0}
              max={context.summary.deposit_d} step={1} defaultValue={0} required />}
            <Textarea name="note" label="Ghi chú xử lý" required maxLength={2000} />
            <Button type="submit">Xác nhận phán quyết</Button>
          </form>}
          {decision && <Modal isOpen title="Xác nhận phán quyết" onClose={() => { if (!busy) setDecision(null); }}>
            <div className="space-y-3">
              <p>{fault === 'GUIDE' ? 'Lỗi của hướng dẫn viên' : 'Lỗi của du khách'}</p>
              <p>Tiền cọc bị giữ: {formatMoney(decision.forfeit)}</p>
              <p>Tiền hoàn: {formatMoney(context.summary.deposit_d - decision.forfeit)}</p>
              <Button type="button" isLoading={busy} onClick={() => void resolve()}>{t('common_confirm')}</Button>
              {failed && <p role="alert" className="text-danger">{t('msg_update_failed')}</p>}
            </div>
          </Modal>}
        </div>
      )}
      {failed && !decision && <p role="alert" className="text-danger">{t('msg_update_failed')}</p>}
    </article>
  );
};

export const ServerDisputesPage = () => {
  const { t } = useTranslation();
  const revision = useV3SessionRevision();
  const [page, setPage] = useState(1);
  const [retry, setRetry] = useState(0);
  const [data, setData] = useState<{ revision: number; items: V3Complaint[]; total: number } | null>();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let current = true;
    getCurrentAccount().then(async account => {
      const next = account?.role === 'ADMIN' ? await getV3ComplaintQueue(page) : null;
      if (current) setData(next && { revision, ...next });
    }).catch(() => { if (current) setFailed(true); });
    return () => { current = false; };
  }, [page, revision, retry]);

  if (failed) return <ErrorState message={t('msg_update_failed')} onRetry={() => { setFailed(false); setRetry(value => value + 1); }} />;
  if (data === null) return <Link className="m-5 inline-block underline" to="/admin/dang-nhap">{t('common_login')}</Link>;
  if (data?.revision !== revision) return <LoadingState />;

  return (
    <section className="mx-auto max-w-3xl space-y-4 p-5">
      <Link className="underline" to="/tai-khoan">Tài khoản</Link>
      <h1 className="text-page font-bold">Tranh chấp</h1>
      {data.items.length === 0 ? <EmptyState title="Chưa có khiếu nại" /> : data.items.map(item => (
        <DisputeReview key={`${item.id}:${item.status}`} item={item} onComplete={() => setRetry(value => value + 1)} />
      ))}
      {data.total > 12 && <div className="flex gap-2">
        <Button type="button" disabled={page <= 1} onClick={() => setPage(value => value - 1)}>Trang trước</Button>
        <Button type="button" disabled={page * 12 >= data.total} onClick={() => setPage(value => value + 1)}>Trang sau</Button>
      </div>}
    </section>
  );
};
