import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { EmptyState, ErrorState, LoadingState } from '../../components/common/GuideCard';
import { getCurrentAccount, getV3KycLink, getV3KycSubmissions, isValidV3Document, reviewV3Kyc, submitV3Kyc, uploadV3KycFile,
  type CurrentAccount, type V3KycSubmission } from '../../lib/supabaseV3';
import { formatDateTime } from '../../utils/time';
import { useV3SessionRevision } from './useV3SessionRevision';

const KycFileLink = ({ id }: { id: number }) => {
  const { t } = useTranslation();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [url, setUrl] = useState('');

  useEffect(() => {
    if (!url) return;
    const timeout = window.setTimeout(() => setUrl(''), 55_000);
    return () => window.clearTimeout(timeout);
  }, [url]);

  async function prepare() {
    setBusy(true);
    setFailed(false);
    try {
      setUrl(await getV3KycLink(id));
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      {url ? <a href={url} target="_blank" rel="noreferrer" className="underline">Mở tệp gốc</a>
        : <Button variant="outline" type="button" isLoading={busy} onClick={() => void prepare()}>Lấy liên kết xem tệp</Button>}
      {failed && <p role="alert" className="text-danger">{t('msg_update_failed')}</p>}
    </div>
  );
};

const KycUpload = ({ account, refresh }: { account: CurrentAccount; refresh: () => void }) => {
  const { t } = useTranslation();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const uploaded = useRef<string[]>([]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = event.currentTarget;
    const fields = new FormData(form);
    const files = fields.getAll('documents').filter((item): item is File => item instanceof File);
    const type = fields.get('type') === 'STUDENT_CARD' ? 'STUDENT_CARD' : 'CCCD';
    if (files.length < 1 || !files.every(isValidV3Document)) {
      setFailed(true);
      return;
    }
    setBusy(true);
    setFailed(false);
    try {
      for (const file of files.slice(uploaded.current.length)) {
        uploaded.current.push(await uploadV3KycFile(account, file));
      }
      await submitV3Kyc(type, uploaded.current);
      uploaded.current = [];
      form.reset();
      refresh();
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="space-y-3 rounded-2xl border border-line bg-surface p-4" onSubmit={event => void submit(event)}>
      <label className="grid gap-1">Loại giấy tờ
        <select name="type" className="rounded-xl border border-line bg-surface px-3" disabled={busy}>
          <option value="CCCD">CCCD</option>
          <option value="STUDENT_CARD">Thẻ sinh viên</option>
        </select>
      </label>
      <Input type="file" name="documents" label="Tệp giấy tờ" accept="image/jpeg,image/png,image/webp,application/pdf"
        multiple required disabled={busy} onChange={() => { uploaded.current = []; }} />
      {failed && <p role="alert" className="text-danger">{t('msg_upload_doc_failed')}</p>}
      <Button type="submit" isLoading={busy}>Gửi hồ sơ</Button>
    </form>
  );
};

const KycReview = ({ item, refresh }: { item: V3KycSubmission; refresh: () => void }) => {
  const { t } = useTranslation();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [note, setNote] = useState('');

  async function review(approve: boolean) {
    if (busy) return;
    if (!approve && !note.trim()) {
      setFailed(true);
      return;
    }
    setBusy(true);
    setFailed(false);
    try {
      await reviewV3Kyc(item.id, approve, note);
      refresh();
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-2">
      <Input label="Ghi chú thẩm định" hint="Nhập lý do nếu từ chối hồ sơ." maxLength={500}
        value={note} onChange={event => setNote(event.target.value)} disabled={busy} />
      {failed && <p role="alert" className="text-danger">{t('msg_update_failed')}</p>}
      <div className="flex flex-wrap gap-2">
        <Button type="button" disabled={busy} onClick={() => void review(true)}>Phê duyệt</Button>
        <Button type="button" variant="danger" disabled={busy} onClick={() => void review(false)}>Từ chối</Button>
      </div>
    </div>
  );
};

export const ServerKycPage = () => {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const role = pathname.startsWith('/admin/') ? 'ADMIN' : 'GUIDE';
  const [data, setData] = useState<{ revision: number; account: CurrentAccount | null; items: V3KycSubmission[]; total: number }>();
  const revision = useV3SessionRevision();
  const [page, setPage] = useState(1);
  const [version, setVersion] = useState(0);
  const [failed, setFailed] = useState(false);
  const refresh = () => setVersion(value => value + 1);

  useEffect(() => {
    let current = true;
    getCurrentAccount().then(async account => {
      if (!current) return;
      const result = account?.role === role ? await getV3KycSubmissions(page) : { items: [], total: 0 };
      if (current) setData({ revision, account, ...result });
    }).catch(() => { if (current) setFailed(true); });
    return () => { current = false; };
  }, [role, page, version, revision]);

  if (failed) return <ErrorState message={t('msg_update_failed')} onRetry={() => { setFailed(false); refresh(); }} />;
  if (data?.revision !== revision) return <LoadingState />;
  if (!data.account) return <Link className="block p-6 underline" to={role === 'ADMIN' ? '/admin/dang-nhap' : '/dang-nhap'}>{t('common_login')}</Link>;
  if (data.account.role !== role) return <p className="p-6">Bạn không có quyền truy cập trang này</p>;

  return (
    <section className="mx-auto max-w-3xl space-y-4 p-5">
      <h1 className="text-page font-bold">Hồ sơ KYC</h1>
      <Link className="underline" to="/tai-khoan">Tài khoản</Link>
      {role === 'GUIDE' && <KycUpload account={data.account} refresh={refresh} />}
      {!data.items.length && <EmptyState title="Chưa có hồ sơ KYC" />}
      {data.items.map(item => (
        <article key={item.id} className="space-y-3 rounded-2xl border border-line bg-surface p-4">
          <h2 className="font-bold">{item.doc_type === 'CCCD' ? 'CCCD' : 'Thẻ sinh viên'} · #{item.id}</h2>
          <p>{item.status === 'PENDING' ? 'Chờ duyệt' : item.status === 'VERIFIED' ? 'Đã duyệt' : 'Từ chối'}</p>
          <p>{formatDateTime(item.created_at)}</p>
          {item.review_note && <p>{item.review_note}</p>}
          <div className="flex flex-wrap gap-2">
            {item.kyc_file.map(file => <KycFileLink key={file.id} id={file.id} />)}
          </div>
          {role === 'ADMIN' && item.status === 'PENDING' && <KycReview item={item} refresh={refresh} />}
        </article>
      ))}
      {data.total > 12 && <div className="flex gap-2">
        <Button variant="outline" disabled={page <= 1} onClick={() => setPage(value => value - 1)}>Trang trước</Button>
        <Button variant="outline" disabled={page * 12 >= data.total} onClick={() => setPage(value => value + 1)}>Trang sau</Button>
      </div>}
    </section>
  );
};
