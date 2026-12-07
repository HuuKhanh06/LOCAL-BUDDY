import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Button } from '../../components/ui/Button';
import { Input, Textarea } from '../../components/ui/Input';
import { ErrorState, LoadingState } from '../../components/common/GuideCard';
import {
  getCurrentAccount, getV3Availability, getV3GuideSettings, saveV3Availability, saveV3GuideSettings,
  getGuideCatalogs, type GuideCatalogs, type CurrentAccount, type V3AvailabilitySlot, type V3GuideSettings,
} from '../../lib/supabaseV3';
import { useV3SessionRevision } from './useV3SessionRevision';

const hourMs = 3_600_000;
const hours = Array.from({ length: 16 }, (_, index) => index + 6);
const hourLabel = (hour: number) => `${String(hour).padStart(2, '0')}:00`;
const vietnamDate = () => new Date(Date.now() + 7 * hourMs).toISOString().slice(0, 10);
const cardClass = 'space-y-4 rounded-2xl border border-line bg-surface p-4';

const ProfileForm = ({ initial, catalogs }: { initial: V3GuideSettings; catalogs: GuideCatalogs }) => {
  const { t, i18n } = useTranslation();
  const [headline, setHeadline] = useState(initial.headline ?? '');
  const [bio, setBio] = useState(initial.bio ?? '');
  const [price, setPrice] = useState(initial.hourly_rate?.toString() ?? '');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<'saved' | 'failed' | 'invalid'>();

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const rate = Number(price);
    if (!Number.isInteger(rate) || rate < 80_000 || rate > 500_000) {
      setFeedback('invalid');
      return;
    }
    setBusy(true);
    setFeedback(undefined);
    try {
      const fields = new FormData(event.currentTarget);
      await saveV3GuideSettings({
        ...initial, headline: headline.trim() || null, bio: bio.trim() || null, hourly_rate: rate,
        guide_khu_vuc: fields.getAll('areas').map(id => ({ khu_vuc_id: Number(id) })),
        guide_ngon_ngu: fields.getAll('languages').map(id => ({ ngon_ngu_id: Number(id) })),
        guide_chuyen_mon: fields.getAll('skills').map(id => ({ chuyen_mon_id: Number(id) })),
      });
      setFeedback('saved');
    } catch {
      setFeedback('failed');
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className={cardClass} onSubmit={submit}>
      <Input label="Tiêu đề hồ sơ" value={headline} maxLength={120} disabled={busy} onChange={event => { setHeadline(event.target.value); setFeedback(undefined); }} />
      <Textarea label="Giới thiệu" value={bio} rows={5} maxLength={2000} disabled={busy} onChange={event => { setBio(event.target.value); setFeedback(undefined); }} />
      <Input label={t('hourly_rate')} hint="VNĐ/giờ" type="number" min={80000} max={500000} step={1} required
        value={price} disabled={busy} onChange={event => { setPrice(event.target.value); setFeedback(undefined); }} />
      {([
        { key: 'areas', label: t('ui:Khu vực', { defaultValue: 'Khu vực' }), selected: initial.guide_khu_vuc.map(row => row.khu_vuc_id) },
        { key: 'languages', label: t('ui:Ngôn ngữ', { defaultValue: 'Ngôn ngữ' }), selected: initial.guide_ngon_ngu.map(row => row.ngon_ngu_id) },
        { key: 'skills', label: t('ui:Chuyên môn', { defaultValue: 'Chuyên môn' }), selected: initial.guide_chuyen_mon.map(row => row.chuyen_mon_id) },
      ] as const).map(group => <fieldset disabled={busy} key={group.key}>
        <legend className="font-semibold">{group.label}</legend>
        <div className="flex flex-wrap gap-x-4 gap-y-2">
          {catalogs[group.key].map(item => <label key={item.id} className="flex items-center gap-2">
            <input type="checkbox" name={group.key} value={item.id} defaultChecked={group.selected.includes(item.id)} onChange={() => setFeedback(undefined)} />
            {i18n.language === 'vi' ? item.name_vi : item.name_en}
          </label>)}
        </div>
      </fieldset>)}
      {!initial.is_verified && <p>Hồ sơ chỉ hiển thị công khai sau khi KYC được duyệt.</p>}
      {feedback === 'saved' && <p role="status">Đã lưu thay đổi.</p>}
      {feedback === 'invalid' && <p role="alert" className="text-danger">{t('msg_invalid_hourly_rate')}</p>}
      {feedback === 'failed' && <p role="alert" className="text-danger">{t('msg_update_failed')}</p>}
      <Button type="submit" isLoading={busy}>{t('common_save')}</Button>
    </form>
  );
};

const GuideProfileSettings = ({ guideId }: { guideId: string }) => {
  const { t } = useTranslation();
  const [profile, setProfile] = useState<{ settings: V3GuideSettings; catalogs: GuideCatalogs }>();
  const [retry, setRetry] = useState(0);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let current = true;
    Promise.all([getV3GuideSettings(guideId), getGuideCatalogs()]).then(([settings, catalogs]) => { if (current) setProfile({settings, catalogs}); })
      .catch(() => { if (current) setFailed(true); });
    return () => { current = false; };
  }, [guideId, retry]);

  if (failed) return <ErrorState message={t('msg_update_failed')} onRetry={() => { setFailed(false); setRetry(value => value + 1); }} />;
  return profile ? <ProfileForm initial={profile.settings} catalogs={profile.catalogs} /> : <LoadingState />;
};

const SlotForm = ({ guideId, day, initial }: { guideId: string; day: string; initial: V3AvailabilitySlot[] }) => {
  const { t } = useTranslation();
  const [slots, setSlots] = useState(initial);
  const [changes, setChanges] = useState<number[]>([]);
  const [busy, setBusy] = useState(false);
  const [now, setNow] = useState(Date.now);
  const [feedback, setFeedback] = useState<'saved' | 'failed'>();
  const start = new Date(`${day}T00:00:00+07:00`).getTime();
  const slotsByTime = new Map(slots.map(slot => [Date.parse(slot.start_at), slot]));
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || !changes.length) return;
    const add: string[] = [];
    const remove: number[] = [];
    for (const hour of changes) {
      const time = start + hour * hourMs;
      const slot = slotsByTime.get(time);
      if (!slot) add.push(new Date(time).toISOString());
      else if (slot.state === 'AVAILABLE') remove.push(slot.id);
    }
    setBusy(true);
    setFeedback(undefined);
    try {
      await saveV3Availability(add, remove);
      setSlots(await getV3Availability(guideId, new Date(start).toISOString(), new Date(start + 24 * hourMs).toISOString()));
      setChanges([]);
      setFeedback('saved');
    } catch {
      setFeedback('failed');
      try {
        setSlots(await getV3Availability(guideId, new Date(start).toISOString(), new Date(start + 24 * hourMs).toISOString()));
        setChanges([]);
      } catch {
        // Keep the previous view so the user can retry or reload the day.
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className={cardClass} onSubmit={submit}>
      <fieldset disabled={busy} className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <legend className="mb-2 font-bold">Khung giờ</legend>
        {hours.map(hour => {
          const time = start + hour * hourMs;
          const slot = slotsByTime.get(time);
          const locked = slot?.state === 'HOLD' || slot?.state === 'BUSY';
          const selected = Boolean(slot) !== changes.includes(hour);
          return (
            <label key={hour} className="flex min-h-12 items-center gap-2 rounded-xl border border-line p-2">
              <input type="checkbox" checked={selected} disabled={locked || time <= now} onChange={() => {
                setChanges(values => values.includes(hour) ? values.filter(value => value !== hour) : [...values, hour]);
                setFeedback(undefined);
              }} />
              <span>{hourLabel(hour)}–{hourLabel(hour + 1)}
                {locked && <span className="block text-caption text-muted">{slot.state === 'HOLD' ? 'Đang giữ chỗ' : 'Đã đặt'}</span>}
              </span>
            </label>
          );
        })}
      </fieldset>
      {feedback === 'saved' && <p role="status">Đã lưu thay đổi.</p>}
      {feedback === 'failed' && <p role="alert" className="text-danger">{t('msg_update_failed')}</p>}
      <Button type="submit" disabled={!changes.length} isLoading={busy}>{t('common_save')}</Button>
    </form>
  );
};

const GuideAvailability = ({ guideId }: { guideId: string }) => {
  const { t } = useTranslation();
  const [today] = useState(vietnamDate);
  const [day, setDay] = useState(today);
  const [data, setData] = useState<{ day: string; slots: V3AvailabilitySlot[] }>();
  const [failed, setFailed] = useState<string>();
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    if (!day) return;
    let current = true;
    const start = Date.parse(`${day}T00:00:00+07:00`);
    getV3Availability(guideId, new Date(start).toISOString(), new Date(start + 24 * hourMs).toISOString())
      .then(slots => { if (current) setData({ day, slots }); })
      .catch(() => { if (current) setFailed(day); });
    return () => { current = false; };
  }, [guideId, day, retry]);

  return <div className="space-y-4">
    <Input label="Ngày" type="date" value={day} min={today} onChange={event => {
      setDay(event.target.value); setData(undefined); setFailed(undefined);
    }} />
    <p className="text-muted">Chọn các ca muốn mở theo giờ Việt Nam (UTC+7).</p>
    {day && (failed === day ? <ErrorState message={t('msg_update_failed')} onRetry={() => { setFailed(undefined); setRetry(value => value + 1); }} />
      : data?.day === day ? <SlotForm key={day} guideId={guideId} day={day} initial={data.slots} /> : <LoadingState />)}
  </div>;
};

export const ServerGuideSettingsPage = ({ section }: { section: 'profile' | 'availability' }) => {
  const { t } = useTranslation();
  const revision = useV3SessionRevision();
  const [state, setState] = useState<{ revision: number; account: CurrentAccount | null }>();
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    let current = true;
    getCurrentAccount().then(account => { if (current) setState({ revision, account }); })
      .catch(() => { if (current) setFailed(true); });
    return () => { current = false; };
  }, [revision, retry]);

  if (failed) return <ErrorState message={t('msg_update_failed')} onRetry={() => { setFailed(false); setRetry(value => value + 1); }} />;
  if (state?.revision !== revision) return <LoadingState />;
  if (!state.account) return <Link className="block p-6 underline" to="/dang-nhap">{t('common_login')}</Link>;
  if (state.account.role !== 'GUIDE') return <p className="p-6">Bạn không có quyền truy cập trang này</p>;

  return <section className="mx-auto max-w-3xl space-y-4 p-5">
    <h1 className="text-page font-bold">{section === 'profile' ? 'Hồ sơ & giá' : 'Lịch rảnh'}</h1>
    <nav className="flex flex-wrap gap-4">
      <Link className="underline" to="/tai-khoan">Tài khoản</Link>
      {section === 'profile' ? <Link className="underline" to="/guide/lich-ranh">Lịch rảnh</Link>
        : <Link className="underline" to="/guide/ho-so">Hồ sơ &amp; giá</Link>}
    </nav>
    {section === 'profile' ? <GuideProfileSettings key={state.account.id} guideId={state.account.id} />
      : <GuideAvailability key={state.account.id} guideId={state.account.id} />}
  </section>;
};
