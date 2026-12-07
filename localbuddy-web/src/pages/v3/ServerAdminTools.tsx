import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { ErrorState, LoadingState } from '../../components/common/GuideCard';
import {
  getCurrentAccount, getDailyReport, getManagedAccounts, getPlatformFee, setManagedAccountStatus, setPlatformFee,
  type CurrentAccount, type DailyReport, type ManagedAccount,
} from '../../lib/supabaseV3';
import { formatMoney } from '../../utils/money';
import { useV3SessionRevision } from './useV3SessionRevision';

function Accounts() {
  const { t } = useTranslation();
  const [page,setPage] = useState(1);
  const [reload,setReload] = useState(0);
  const [rows,setRows] = useState<Awaited<ReturnType<typeof getManagedAccounts>>>();
  const [edit,setEdit] = useState<ManagedAccount>();
  const [failed,setFailed] = useState(false);
  const [saving,setSaving] = useState(false);
  useEffect(() => {
    let current = true;
    getManagedAccounts(page).then(result => { if (current) setRows(result); }).catch(() => { if (current) setFailed(true); });
    return () => { current = false; };
  }, [page,reload]);
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!edit || saving) return;
    const reason = String(new FormData(event.currentTarget).get('reason') ?? '').trim();
    if (!reason) return;
    setSaving(true);
    try {
      await setManagedAccountStatus(edit.id, edit.status !== 'ACTIVE', reason);
      setEdit(undefined);
      setRows(undefined);
      setReload(value => value + 1);
    } catch { setFailed(true); } finally { setSaving(false); }
  }
  if (failed) return <ErrorState message={t('msg_update_failed')} onRetry={() => { setFailed(false); setReload(value => value + 1); }} />;
  if (!rows) return <LoadingState />;
  return <div className="space-y-3">
    {rows.accounts.map(account => <article className="space-y-2 rounded-xl border border-line p-4" key={account.id}>
      <strong>{account.full_name}</strong>
      <p>{t('role_' + account.role.toLowerCase())} · {account.status === 'ACTIVE' ? 'Đang hoạt động' : account.status === 'LOCKED' ? 'Đã khóa' : 'Ngừng hoạt động'}</p>
      {account.role !== 'ADMIN' && (edit?.id === account.id ? <form onSubmit={save} className="space-y-2">
        <Input label="Lý do thay đổi" name="reason" required maxLength={300} disabled={saving} />
        <Button type="submit" isLoading={saving}>{t('common_confirm')}</Button>{' '}
        <Button type="button" variant="outline" disabled={saving} onClick={() => setEdit(undefined)}>{t('common_cancel')}</Button>
      </form> : <Button variant="outline" disabled={saving} onClick={() => setEdit(account)}>{account.status === 'ACTIVE' ? 'Khóa tài khoản' : 'Kích hoạt tài khoản'}</Button>)}
    </article>)}
    {rows.count > 20 && <div className="flex gap-2">
      <Button variant="outline" disabled={saving || page === 1} onClick={() => { setEdit(undefined); setRows(undefined); setPage(page-1); }}>Trang trước</Button>
      <Button variant="outline" disabled={saving || page*20 >= rows.count} onClick={() => { setEdit(undefined); setRows(undefined); setPage(page+1); }}>Trang sau</Button>
    </div>}
  </div>;
}

function Fees() {
  const { t } = useTranslation();
  const [current,setCurrent] = useState<number>();
  const [reload,setReload] = useState(0);
  const [failed,setFailed] = useState(false);
  const [saving,setSaving] = useState(false);
  useEffect(() => {
    let active = true;
    getPlatformFee().then(rate => {if (active) setCurrent(Math.round(rate * 10000) / 100);}).catch(() => {if (active) setFailed(true);});
    return () => { active = false; };
  },[reload]);
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const percent = Number(new FormData(event.currentTarget).get('percent'));
    if (saving || !Number.isFinite(percent) || percent < 10 || percent > 15 || percent === current) return;
    setSaving(true);
    try { await setPlatformFee(percent); setCurrent(percent); } catch { setFailed(true); } finally { setSaving(false); }
  }
  if (failed) return <ErrorState message={t('msg_update_failed')} onRetry={() => {setFailed(false);setReload(v=>v+1);}} />;
  if (current === undefined) return <LoadingState />;
  return <form className="max-w-md space-y-3" onSubmit={save}>
    <p>Phí hiện hành: <strong>{current}%</strong></p>
    <Input key={current} label="Phí cho đơn mới (%)" name="percent" type="number" min={10} max={15} step={0.01} required disabled={saving} defaultValue={current} />
    <Button type="submit" isLoading={saving}>{t('common_save')}</Button>
  </form>;
}

function Reports() {
  const { t } = useTranslation();
  const [report,setReport] = useState<DailyReport[]>();
  const [reload,setReload] = useState(0);
  const [failed,setFailed] = useState(false);
  useEffect(() => {
    let active = true;
    const end=new Date(), start=new Date(end.getTime()-30*86400000);
    getDailyReport(start.toISOString(),end.toISOString()).then(rows=>{if(active)setReport(rows);}).catch(()=>{if(active)setFailed(true);});
    return () => { active = false; };
  },[reload]);
  if(failed) return <ErrorState message={t('msg_update_failed')} onRetry={()=>{setFailed(false);setReload(v=>v+1);}} />;
  if(!report) return <LoadingState />;
  function total(field: Exclude<keyof DailyReport,'bucket_start'>) { return report!.reduce((sum,row)=>sum+Number(row[field]),0); }
  return <div className="space-y-3"><h2 className="font-semibold">30 ngày gần nhất</h2>
    <dl className="grid grid-cols-2 gap-3 rounded-xl border border-line p-4">
      <dt>Đơn đã tạo</dt><dd>{total('bookings_created')}</dd>
      <dt>Đơn hoàn tất</dt><dd>{total('bookings_completed')}</dd>
      <dt>Đơn đã hủy</dt><dd>{total('bookings_cancelled')}</dd>
      <dt>Giá trị đơn đã thanh toán</dt><dd>{formatMoney(total('gmv_paid'))}</dd>
      <dt>Phí sàn</dt><dd>{formatMoney(total('platform_fee'))}</dd>
    </dl>
  </div>;
}

export function ServerAdminTools({ section }: { section: 'accounts' | 'fees' | 'reports' }) {
  const { t } = useTranslation();
  const revision=useV3SessionRevision();
  const [state,setState]=useState<{revision:number;account:CurrentAccount|null}>();
  const [failed,setFailed]=useState(false);
  const [retry,setRetry]=useState(0);
  useEffect(()=>{
    let active=true;
    getCurrentAccount().then(account=>{if(active)setState({revision,account});}).catch(()=>{if(active)setFailed(true);});
    return ()=>{active=false;};
  },[revision,retry]);
  if(failed) return <ErrorState message={t('msg_update_failed')} onRetry={()=>{setFailed(false);setRetry(v=>v+1);}} />;
  if(state?.revision!==revision) return <LoadingState />;
  if(!state.account) return <Link className="block p-5 underline" to="/admin/dang-nhap">{t('common_login')}</Link>;
  if(state.account.role!=='ADMIN') return <p className="p-5">Bạn không có quyền truy cập trang này</p>;
  return <section key={state.account.id} className="mx-auto max-w-3xl space-y-4 p-5">
    <h1 className="text-page font-bold">{section==='accounts'?'Quản lý tài khoản':section==='fees'?'Phí sàn':'Báo cáo'}</h1>
    <Link className="underline" to="/tai-khoan">Tài khoản</Link>
    {section==='accounts'?<Accounts/>:section==='fees'?<Fees/>:<Reports/>}
  </section>;
}
